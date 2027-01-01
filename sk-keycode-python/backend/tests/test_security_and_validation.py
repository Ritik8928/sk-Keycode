"""Security, bcrypt parity, production seed guard, editor safety, and validation tests."""

import os
import sys

import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from app.blueprints.auth_bp import should_seed_demo_accounts, seed_default_accounts_if_empty
from app.config import MysqlConfig, Settings
from app.utils.auth_middleware import hash_password, verify_password


def _make_settings(is_prod: bool) -> Settings:
    return Settings(
        is_prod=is_prod,
        frontend_url="https://skclasses.in",
        cors_origins=["https://skclasses.in"],
        session_secret="test-session-secret-for-unit-tests-only-32chars",
        disable_demo_seed=is_prod,
        mysql=MysqlConfig(
            host="127.0.0.1",
            port=3306,
            database="sk_keycode_prod" if is_prod else "sk_keycode_dev",
            user="test_user",
            password="",
            unix_socket=None,
            ssl_enabled=False,
            ssl_reject_unauthorized=True,
            ssl_ca_path=None,
            is_prod=is_prod,
        ),
    )


def test_production_requires_session_secret():
    s = _make_settings(is_prod=True)
    s.session_secret = ""
    with pytest.raises(RuntimeError):
        create_app(s)


def test_bcrypt_round_trip_and_nodejs_2a_prefix_compatibility():
    pw = "Student@123"
    hashed = hash_password(pw)
    assert hashed.startswith("$2b$12$")
    assert verify_password(pw, hashed) is True
    assert verify_password("WrongPass!", hashed) is False
    # Verify Node bcryptjs $2a$ hash compatibility
    node_2a_hash = "$2a$" + hashed[4:]
    assert verify_password(pw, node_2a_hash) is True


def test_production_never_seeds_demo_accounts(monkeypatch):
    app = create_app(_make_settings(is_prod=True))
    called = {"create_user": False}

    monkeypatch.setattr("app.blueprints.auth_bp.ensure_default_courses", lambda: None)
    monkeypatch.setattr("app.blueprints.auth_bp.ensure_dedicated_admin_account", lambda: None)
    monkeypatch.setattr("app.blueprints.auth_bp.user_repo.count_students", lambda: 0)

    def _forbid(*_a, **_kw):
        called["create_user"] = True
        raise AssertionError("create_user must never be called for demo seeding in production")

    monkeypatch.setattr("app.blueprints.auth_bp.user_repo.create_user", _forbid)

    with app.app_context():
        assert should_seed_demo_accounts() is False
        res = seed_default_accounts_if_empty()
        assert res["seededDemoAccounts"] is False
        assert res["reason"] == "production_mode"
        assert called["create_user"] is False


def test_protected_endpoints_fail_closed_when_unauthenticated():
    app = create_app(_make_settings(is_prod=False))
    client = app.test_client()
    for method, path in (
        ("GET", "/api/auth/me"),
        ("GET", "/api/students/directory"),
        ("GET", "/api/notifications"),
        ("GET", "/api/progress/me"),
        ("POST", "/api/editor/run"),
        ("POST", "/api/practice/submit"),
        ("POST", "/api/admission/apply"),
    ):
        resp = client.open(path, method=method, json={})
        assert resp.status_code == 401


def test_editor_run_blocks_server_side_execution_and_reports_java_honestly(monkeypatch):
    app = create_app(_make_settings(is_prod=False))
    client = app.test_client()

    monkeypatch.setattr(
        "app.utils.auth_middleware.verify_request_session",
        lambda: {"userId": "u1", "id": "u1", "studentId": "S001", "role": "STUDENT", "status": "ACTIVE"},
    )

    res_java = client.post("/api/editor/run", json={"language": "java", "code": "class Main {}"})
    assert res_java.status_code == 200
    body_java = res_java.get_json()
    assert body_java["executed"] is False
    assert body_java["executionTarget"] == "unsupported"
    assert "JDK" in body_java["stderr"]

    res_py = client.post("/api/editor/run", json={"language": "python", "code": "print(1+1)"})
    assert res_py.status_code == 200
    body_py = res_py.get_json()
    assert body_py["executed"] is False
    assert body_py["executionTarget"] == "browser-worker"
    assert body_py["clientEngine"] == "pyodide-skulpt"


def test_csrf_origin_guard_rejects_foreign_cookie_post():
    app = create_app(_make_settings(is_prod=True))
    client = app.test_client()
    client.set_cookie("sk_session", "dummy.jwt.value")
    resp = client.post(
        "/api/contact",
        headers={"Origin": "https://evil.example"},
        json={"name": "Test"},
    )
    assert resp.status_code == 403


def test_admin_notification_visibility_excludes_student_broadcasts():
    from app.repositories.notification_repo import build_visibility_where_sql, normalize_visibility_user

    admin_scope = normalize_visibility_user(
        {"userId": "admin-id", "email": "admin@skclasses.com", "role": "ADMIN"}
    )
    sql, params = build_visibility_where_sql(admin_scope)
    assert admin_scope["role"] == "ADMIN"
    assert "ALL_STUDENTS" not in sql
    assert "recipient_email" not in sql
    assert sql == "(n.audience = 'USER' AND n.recipient_user_id = %s)"
    assert params == ["admin-id"]


def test_student_notification_visibility_prevents_email_cross_account_leak():
    from app.repositories.notification_repo import build_visibility_where_sql, normalize_visibility_user

    stu_scope = normalize_visibility_user(
        {"userId": "stu-1", "email": "Student@Example.com", "role": "STUDENT", "isOfficialStudent": True}
    )
    sql, params = build_visibility_where_sql(stu_scope)
    assert "GLOBAL" in sql and "LOCAL_STUDENTS" in sql and "ALL_STUDENTS" in sql
    assert "n.recipient_user_id IS NULL AND LOWER(n.recipient_email) = %s" in sql
    assert params == ["stu-1", "student@example.com"]

    general_scope = normalize_visibility_user(
        {"userId": "gen-1", "email": "General@Example.com", "role": "STUDENT", "isOfficialStudent": False}
    )
    gen_sql, gen_params = build_visibility_where_sql(general_scope)
    assert "LOCAL_STUDENTS" not in gen_sql
    assert "ALL_STUDENTS" not in gen_sql
    assert "n.audience = 'GLOBAL'" in gen_sql
    assert gen_params == ["gen-1", "general@example.com"]

