"""API route registration, WSGI submount/service-alias parity, and blueprint unit tests."""

from datetime import datetime
import os
import sys

import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from app.config import MysqlConfig, Settings


def _test_settings(is_prod: bool = False) -> Settings:
    return Settings(
        is_prod=is_prod,
        frontend_url="https://skclasses.in" if is_prod else "http://localhost:3000",
        cors_origins=["https://skclasses.in"],
        session_secret="test-session-secret-for-unit-tests-only-32chars",
        disable_demo_seed=is_prod,
        mysql=MysqlConfig(
            host="127.0.0.1",
            port=3306,
            database="sk_keycode_dev",
            user="test_user",
            password="",
            unix_socket=None,
            ssl_enabled=False,
            ssl_reject_unauthorized=True,
            ssl_ca_path=None,
            is_prod=is_prod,
        ),
    )


def test_all_eight_service_blueprints_and_routes_registered():
    app = create_app(_test_settings(False))
    rules = {r.rule for r in app.url_map.iter_rules()}
    expected_routes = {
        "/livez",
        "/readyz",
        "/health",
        "/api/health",
        "/api/auth/health",
        "/api/auth/register/send-otp",
        "/api/auth/register/verify-otp",
        "/api/auth/login",
        "/api/auth/logout",
        "/api/auth/session",
        "/api/auth/me",
        "/api/auth/forgot-password",
        "/api/auth/verify-otp",
        "/api/auth/reset-password",
        "/api/auth/admin/change-password",
        "/api/auth/admin/forgot-password",
        "/api/auth/admin/reset-password",
        "/api/auth/google/url",
        "/api/auth/google/callback",
        "/api/auth/google",
        "/api/auth/set-password",
        "/api/auth/profile",
        "/api/portfolio/me",
        "/api/portfolio/<student_id>",
        "/api/students/directory",
        "/api/notifications",
        "/api/notifications/<notification_id>/read",
        "/api/notifications/read-all",
        "/api/auth/admin/dashboard",
        "/api/auth/admin/students",
        "/api/notes/health",
        "/api/notes/courses",
        "/api/notes/subjects",
        "/api/notes/subjects/<subject_slug>/<topic_slug>",
        "/api/notes/assignments",
        "/api/editor/health",
        "/api/editor/run",
        "/api/editor/snippets",
        "/api/progress/health",
        "/api/progress/me",
        "/api/progress/certificate/claim",
        "/api/practice/health",
        "/api/practice/problems",
        "/api/practice/submit",
        "/api/contact/health",
        "/api/contact",
        "/api/enquiry",
        "/api/chatbot/health",
        "/api/chatbot/history/<session_id>",
        "/api/chatbot/message",
        "/api/chatbot/stream",
        "/api/admission/health",
        "/api/admission/apply",
        "/api/admission/admin/list",
        "/api/admission/<application_id>",
    }
    missing = expected_routes - rules
    assert not missing, f"Missing routes: {missing}"


def test_livez_and_legacy_svc_health_rewrite():
    app = create_app(_test_settings(False))
    client = app.test_client()

    res_live = client.get("/livez")
    assert res_live.status_code == 200
    assert res_live.get_json()["status"] == "ok"

    for svc in ("auth", "notes", "editor", "progress", "practice", "contact", "chatbot", "admission"):
        r1 = client.get(f"/api/{svc}/health")
        r2 = client.get(f"/svc/{svc}/health")
        assert r1.status_code == 200
        assert r2.status_code == 200


def test_iso_json_serializer_formats_utc_z():
    app = create_app(_test_settings(False))
    with app.app_context():
        encoded = app.json.dumps({"ts": datetime(2026, 12, 30, 10, 15, 30, 123000)})
    assert "2026-12-30T10:15:30.123Z" in encoded


def test_passenger_submount_script_name_adapter():
    app = create_app(_test_settings(False))
    client = app.test_client()

    resp = client.get("/auth/health", base_url="http://localhost/api")
    assert resp.status_code == 200
    assert resp.get_json()["service"] == "auth-service"

    resp_xfp = client.get("/auth/health", headers={"X-Forwarded-Prefix": "/api"})
    assert resp_xfp.status_code == 200
    assert resp_xfp.get_json()["service"] == "auth-service"


def test_practice_client_evaluation_tamper_resistance():
    from app.blueprints.practice_bp import _validate_client_evaluation

    tcs = [
        {"args": [2, 3], "expected": 5},
        {"args": [-1, 1], "expected": 0},
    ]
    # Exact match passes all cases
    res_ok = _validate_client_evaluation(
        {"results": [{"actual": "5"}, {"actual": "0"}], "runtimeMs": 12},
        tcs,
    )
    assert res_ok is not None
    assert res_ok["status"] == "ACCEPTED"
    assert res_ok["passedCount"] == 2

    # Claimed passedCount cannot override mismatched actual output
    res_wrong = _validate_client_evaluation(
        {"passedCount": 2, "results": [{"actual": "5"}, {"actual": "99"}], "runtimeMs": 8},
        tcs,
    )
    assert res_wrong is not None
    assert res_wrong["status"] == "WRONG_ANSWER"
    assert res_wrong["passedCount"] == 1

    # Wrong test count rejected
    assert _validate_client_evaluation({"results": [{"actual": "5"}]}, tcs) is None


def test_validation_guards_across_blueprints():
    app = create_app(_test_settings(False))
    client = app.test_client()

    # Registration rejects without OTP
    r_reg = client.post("/api/auth/register", json={"name": "A", "email": "a@b.com"})
    assert r_reg.status_code == 400

    # Admission validates PIN and mobile
    r_adm = client.post("/api/admission/apply", json={"fullName": "A", "fatherName": "B"})
    assert r_adm.status_code == 400

    # Contact/enquiry validates minimum length
    r_enq = client.post("/api/enquiry", json={"name": "Al", "email": "a@example.com", "phone": "123"})
    assert r_enq.status_code == 400

    # Chatbot requires message
    r_chat = client.post("/api/chatbot/message", json={"sessionId": "s1", "message": "   "})
    assert r_chat.status_code == 400
