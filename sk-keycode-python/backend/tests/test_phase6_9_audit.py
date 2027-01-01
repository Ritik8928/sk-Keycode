"""Phase 5-9 regression tests: static asset integrity, assignment persistence, dashboard metrics, student ID safety, and admin validation."""

from datetime import date, timedelta
import os
import re
import sys

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PY_ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
PUBLIC_HTML_DIR = os.path.join(PY_ROOT_DIR, "public_html")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("FLASK_ENV", "development")
os.environ.setdefault("SESSION_SECRET", "phase6-9-test-secret-minimum-32-chars")

from app import create_app
from app.repositories import activity_repo, curriculum_repo, session_repo, submission_repo, user_repo
from app.utils.auth_middleware import create_session_for_user
from app.utils.ids import utc_now_naive
from app.utils.notification_helpers import _resolve_target_user


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("FLASK_ENV", "development")
    monkeypatch.setenv("SESSION_SECRET", "phase6-9-test-secret-minimum-32-chars")
    monkeypatch.setenv("CORS_ORIGIN", "http://127.0.0.1:5000")
    monkeypatch.setenv("FRONTEND_URL", "http://127.0.0.1:5000")
    flask_app = create_app()
    flask_app.config["TESTING"] = True
    return flask_app.test_client(), flask_app


def _auth_header(monkeypatch, flask_app, user_doc):
    jti = "audit-jti-" + user_doc["id"]
    sess = {
        "id": "sess-" + user_doc["id"],
        "jti": jti,
        "userId": user_doc["id"],
        "revokedAt": None,
        "expiresAt": utc_now_naive() + timedelta(days=1),
    }
    monkeypatch.setattr(session_repo, "create_session", lambda **kw: sess)
    monkeypatch.setattr(session_repo, "find_session_by_jti", lambda val, conn=None: sess if val == jti else None)
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: user_doc if uid == user_doc["id"] else None)
    with flask_app.test_request_context():
        import uuid
        monkeypatch.setattr(uuid, "uuid4", lambda: type("U", (), {"hex": jti})())
        token = create_session_for_user(user_doc)
    return {"Authorization": f"Bearer {token}"}


def test_all_local_html_assets_and_links_resolve_cleanly(client):
    tc, _ = client
    html_files = []
    for root, _, files in os.walk(PUBLIC_HTML_DIR):
        for fn in files:
            if fn.endswith(".html"):
                html_files.append(os.path.join(root, fn))

    assert len(html_files) >= 15
    asset_re = re.compile(r'(?:src|href)=["\'](/[^"\'?#]+)["\']')

    for fpath in html_files:
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()
        for url_path in asset_re.findall(content):
            if url_path.startswith("/api/"):
                continue
            r = tc.get(url_path)
            assert r.status_code == 200, f"Broken local target {url_path} referenced in {fpath}"
            if url_path.endswith((".css", ".js", ".html")):
                assert "no-cache" in r.headers.get("Cache-Control", ""), f"Dev no-cache missing on {url_path}"

    # Verify footer & global button CSS fixes exist in served CSS
    base_css = tc.get("/assets/css/base.css").get_data(as_text=True)
    home_css = tc.get("/assets/css/home.css").get_data(as_text=True)
    shell_css = tc.get("/assets/css/shell.css").get_data(as_text=True)
    assert ".adm-btn-secondary" in base_css
    assert "z-index: 1" in home_css
    assert "z-index: 2" in shell_css


def test_invalid_student_id_never_treated_as_admin(client, monkeypatch):
    tc, _ = client
    monkeypatch.setattr(user_repo, "find_by_login_identifier", lambda raw_id, login_type=None, conn=None: None)

    r_stu = tc.post("/api/auth/login", json={"identifier": "INVALID-STU-999", "password": "SomePassword123", "loginType": "STUDENT"})
    assert r_stu.status_code == 401
    assert "Invalid credentials" in r_stu.get_json()["error"]
    assert "Admin" not in r_stu.get_json()["error"]

    r_adm = tc.post("/api/auth/login", json={"identifier": "INVALID-STU-999", "password": "SomePassword123", "loginType": "ADMIN"})
    assert r_adm.status_code == 401
    assert "Invalid Admin User ID" in r_adm.get_json()["error"]


def test_assignments_persist_my_submission_per_user(client, monkeypatch):
    tc, flask_app = client
    stu = {"id": "stu_asg_1", "studentId": "SKS-0001-2026", "email": "s1@example.com", "name": "Stu One", "role": "STUDENT", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, stu)

    monkeypatch.setattr(curriculum_repo, "list_assignments", lambda include_all=False: [
        {"id": "asg1", "slug": "lab-1", "title": "Lab 1", "description": "Do Lab 1"},
        {"id": "asg2", "slug": "lab-2", "title": "Lab 2", "description": "Do Lab 2"},
    ])
    monkeypatch.setattr(
        submission_repo,
        "find_latest_submissions_by_user_grouped",
        lambda uid, conn=None: {"asg1": {"id": "sub1", "assignmentId": "asg1", "status": "SUBMITTED"}} if uid == "stu_asg_1" else {},
    )

    resp = tc.get("/api/notes/assignments", headers=headers)
    assert resp.status_code == 200
    items = resp.get_json()["assignments"]
    assert items[0]["mySubmission"]["id"] == "sub1"
    assert items[1]["mySubmission"] is None


def test_admission_notification_targets_submitter_user_id(monkeypatch):
    stu_submitter = {"id": "uid_submitter", "email": "submitter@example.com"}
    stu_other = {"id": "uid_other", "email": "other@example.com"}

    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: stu_submitter if uid == "uid_submitter" else None)
    monkeypatch.setattr(user_repo, "find_by_email", lambda em, conn=None: stu_other if em == "other@example.com" else None)

    resolved = _resolve_target_user("uid_submitter", "other@example.com")
    assert resolved["id"] == "uid_submitter"

    fallback = _resolve_target_user(None, "other@example.com")
    assert fallback["id"] == "uid_other"


def test_admin_create_student_validates_phone_and_duplicates(client, monkeypatch):
    tc, flask_app = client
    adm = {"id": "adm_val_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)
    monkeypatch.setattr(user_repo, "find_by_email", lambda em, conn=None: None)

    r_bad_phone = tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Bad Phone Student",
        "email": "badphone@example.com",
        "phone": "12345",
        "password": "Password123",
    })
    assert r_bad_phone.status_code == 400

    monkeypatch.setattr(user_repo, "exists_phone", lambda ph, exclude_user_id=None, conn=None: ph == "9876543210")
    r_dup_phone = tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Dup Phone Student",
        "email": "dupphone@example.com",
        "phone": "9876543210",
        "password": "Password123",
    })
    assert r_dup_phone.status_code == 409


def test_admin_student_patch_skips_false_dob_activity_log(client, monkeypatch):
    tc, flask_app = client
    adm = {"id": "adm_p_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    stu = {"id": "6b313fb84e064a12de8d4744", "studentId": "SKS-0001-2026", "email": "aarav@skclasses.com", "name": "Aarav Sharma", "role": "STUDENT", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    logged = []
    monkeypatch.setattr("app.blueprints.portal_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: adm if uid == adm["id"] else stu)
    monkeypatch.setattr("app.blueprints.portal_bp.ensure_companion_docs", lambda u: None)
    monkeypatch.setattr(user_repo, "find_profile_by_user_id", lambda uid, conn=None: {"dob": date(2004, 5, 14)})
    monkeypatch.setattr(user_repo, "get_portfolio_by_user_id", lambda uid, conn=None: {"contactInfo": {}})
    monkeypatch.setattr(user_repo, "update_user_by_id", lambda uid, upd, conn=None: stu)
    monkeypatch.setattr("app.blueprints.portal_bp.portfolio_repo.update_portfolio_and_profile_tx", lambda *a, **kw: None)
    monkeypatch.setattr("app.blueprints.portal_bp.load_full_user_by_id", lambda uid: stu)
    monkeypatch.setattr(activity_repo, "create_activity", lambda **kw: logged.append(kw))

    resp = tc.patch(f"/api/auth/admin/students/{stu['id']}", headers=headers, json={"dob": "2004-05-14"})
    assert resp.status_code == 200
    assert logged == []
