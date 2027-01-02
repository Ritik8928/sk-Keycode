"""Phase 5 regression tests: Role separation, Admin Email OTP workflow, Brevo strictness, OAuth state HMAC, Groq AI Tutor, and root WSGI entry."""

import importlib.util
import json
import os
import sys
import time
from datetime import timedelta

import pytest
import requests

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PY_ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("FLASK_ENV", "development")
os.environ.setdefault("SESSION_SECRET", "phase5-test-secret-key-minimum-32-chars")

from app import create_app
from app.repositories import activity_repo, chat_repo, session_repo, user_repo
from app.utils.auth_middleware import create_session_for_user, hash_password, hash_reset_token
from app.utils.ids import utc_now_naive


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("FLASK_ENV", "development")
    monkeypatch.setenv("SESSION_SECRET", "phase5-test-secret-key-minimum-32-chars")
    monkeypatch.setenv("CORS_ORIGIN", "http://127.0.0.1:5000")
    monkeypatch.setenv("FRONTEND_URL", "http://127.0.0.1:5000")
    monkeypatch.setenv("DISABLE_DEMO_SEED", "true")
    flask_app = create_app()
    flask_app.config["TESTING"] = True
    return flask_app.test_client(), flask_app


def _make_user(
    uid="u_stu_01",
    student_id="SKS-0001-2026",
    admin_user_id=None,
    role="STUDENT",
    email="student@example.com",
    password="Password123!",
    status="ACTIVE",
):
    return {
        "id": uid,
        "_id": uid,
        "studentId": student_id,
        "registrationId": student_id,
        "officialStudentId": student_id if student_id.startswith("SKS-") else None,
        "adminUserId": admin_user_id,
        "name": "Test User",
        "email": email,
        "passwordHash": hash_password(password),
        "authProvider": "local",
        "hasPassword": True,
        "role": role,
        "status": status,
        "createdAt": utc_now_naive(),
        "updatedAt": utc_now_naive(),
    }


def _mock_auth_session(monkeypatch, flask_app, user_doc):
    jti = "test-jti-" + user_doc["id"]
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
    return {"Authorization": f"Bearer {token}"}, jti


def test_root_wsgi_entrypoint_and_clean_config():
    spec = importlib.util.spec_from_file_location("sk_root_app", os.path.join(PY_ROOT_DIR, "app.py"))
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.application is not None
    assert mod.app is mod.application
    settings = mod.application.config["SETTINGS"]
    assert ":3000" not in settings.frontend_url


def test_login_role_separation_and_admin_email_lookup(client, monkeypatch):
    tc, flask_app = client
    admin = _make_user(
        uid="adm_primary",
        student_id="AdminSK4679",
        admin_user_id="AdminSK4679",
        role="ADMIN",
        email="skclassess1@gmail.com",
        password="AdminPass123!",
    )
    student = _make_user(
        uid="stu_aarav",
        student_id="SKS-0001-2026",
        role="STUDENT",
        email="aarav.sharma@example.com",
        password="StudentPass123!",
    )

    def fake_find_login(raw_id, login_type=None, conn=None):
        clean = (raw_id or "").strip().lower()
        if login_type == "ADMIN":
            if clean in ("adminsk4679", "skclassess1@gmail.com"):
                return admin
            return None
        if clean in ("sks-0001-2026", "aarav.sharma@example.com"):
            return student
        if clean in ("adminsk4679", "skclassess1@gmail.com"):
            return admin
        return None

    monkeypatch.setattr(user_repo, "find_by_login_identifier", fake_find_login)
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: admin if uid == admin["id"] else student)
    monkeypatch.setattr(user_repo, "update_user_by_id", lambda uid, upd, conn=None: admin if uid == admin["id"] else student)
    monkeypatch.setattr(session_repo, "create_session", lambda **kw: {"jti": kw["jti"]})
    monkeypatch.setattr("app.blueprints.auth_bp.ensure_companion_docs", lambda u: None)
    monkeypatch.setattr("app.blueprints.auth_bp.load_full_user_by_id", lambda uid: {"id": uid, "studentId": admin["studentId"] if uid == admin["id"] else student["studentId"], "role": "ADMIN" if uid == admin["id"] else "STUDENT", "name": "Test"})

    # Student login accepts STUDENT
    r1 = tc.post("/api/auth/login", json={"identifier": "SKS-0001-2026", "password": "StudentPass123!", "loginType": "STUDENT"})
    assert r1.status_code == 200
    assert r1.get_json()["user"]["role"] == "STUDENT"

    # Student login rejects ADMIN cleanly
    r2 = tc.post("/api/auth/login", json={"identifier": "AdminSK4679", "password": "AdminPass123!", "loginType": "STUDENT"})
    assert r2.status_code == 403
    assert "Admin Login" in r2.get_json()["error"]

    # Admin login accepts ADMIN by email too
    r3 = tc.post("/api/auth/login", json={"identifier": "skclassess1@gmail.com", "password": "AdminPass123!", "loginType": "ADMIN"})
    assert r3.status_code == 200
    assert r3.get_json()["user"]["role"] == "ADMIN"

    # Admin login rejects STUDENT
    r4 = tc.post("/api/auth/login", json={"identifier": "SKS-0001-2026", "password": "StudentPass123!", "loginType": "ADMIN"})
    assert r4.status_code == 401


def test_direct_patch_role_bypass_blocked_and_role_otp_workflow(client, monkeypatch):
    tc, flask_app = client
    primary_admin = _make_user(
        uid="6b313fb74e064a12de8d473a",
        student_id="AdminSK4679",
        admin_user_id="AdminSK4679",
        role="ADMIN",
        email="skclassess1@gmail.com",
    )
    target_user = _make_user(
        uid="6b313fb84e064a12de8d4744",
        student_id="SKS-0001-2026",
        role="STUDENT",
        email="aarav.sharma@example.com",
    )
    store = {primary_admin["id"]: primary_admin, target_user["id"]: target_user}
    verifications = {}
    sent_emails = []
    audits = []
    revoked_users = []

    class DummyTx:
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False

    jti = "sess-admin-1"
    monkeypatch.setattr(session_repo, "create_session", lambda **kw: {"jti": kw["jti"]})
    monkeypatch.setattr(session_repo, "find_session_by_jti", lambda val, conn=None: {"id": "s1", "jti": jti, "userId": primary_admin["id"], "revokedAt": None, "expiresAt": utc_now_naive() + timedelta(days=1)} if val == jti else None)
    monkeypatch.setattr("app.blueprints.portal_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: dict(store[uid]) if uid in store else None)
    monkeypatch.setattr(user_repo, "count_admins", lambda conn=None, lock=False: sum(1 for u in store.values() if u["role"] == "ADMIN"))

    def fake_update(uid, upd, conn=None):
        store[uid].update(upd)
        return dict(store[uid])

    monkeypatch.setattr(user_repo, "update_user_by_id", fake_update)
    monkeypatch.setattr("app.blueprints.portal_bp.load_full_user_by_id", lambda uid: dict(store[uid]))
    monkeypatch.setattr(session_repo, "find_signup_verification_by_email", lambda email, conn=None, lock=False: dict(verifications[email]) if email in verifications else None)

    def fake_upsert(email, otp_hash, expires_at, conn=None):
        verifications[email] = {
            "id": "ver-" + email,
            "email": email,
            "otpHash": otp_hash,
            "attempts": 0,
            "expiresAt": expires_at,
            "updatedAt": utc_now_naive() - timedelta(seconds=60),
        }
        return dict(verifications[email])

    def fake_inc_attempts(vid, conn=None):
        for k, v in verifications.items():
            if v["id"] == vid:
                v["attempts"] += 1
                return 1
        return 0

    def fake_del_ver(vid, conn=None):
        for k in list(verifications.keys()):
            if verifications[k]["id"] == vid:
                del verifications[k]
                return 1
        return 0

    monkeypatch.setattr(session_repo, "upsert_signup_verification", fake_upsert)
    monkeypatch.setattr(session_repo, "increment_signup_verification_attempts", fake_inc_attempts)
    monkeypatch.setattr(session_repo, "delete_signup_verification_by_id", fake_del_ver)
    monkeypatch.setattr(session_repo, "revoke_active_sessions_for_user", lambda uid, conn=None: revoked_users.append(uid) or 2)
    monkeypatch.setattr(activity_repo, "create_activity", lambda **kw: audits.append(kw))

    with flask_app.test_request_context():
        import uuid
        monkeypatch.setattr(uuid, "uuid4", lambda: type("U", (), {"hex": jti})())
        token = create_session_for_user(primary_admin)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Direct PATCH role bypass is blocked
    bypass = tc.patch(f"/api/auth/admin/students/{target_user['id']}", json={"role": "ADMIN"}, headers=headers)
    assert bypass.status_code == 403
    assert store[target_user["id"]]["role"] == "STUDENT"

    # 2. Cannot alter primary Super Admin
    prot = tc.post(f"/api/auth/admin/users/{primary_admin['id']}/role/request-otp", json={"action": "REVOKE_ADMIN", "confirmed": True}, headers=headers)
    assert prot.status_code == 403

    # 3. Email failure must prevent OTP creation or role change
    monkeypatch.setattr("app.blueprints.portal_bp.send_brevo_email", lambda **kw: {"sent": False, "reason": "IP rejected"})
    fail_req = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/request-otp", json={"action": "GRANT_ADMIN", "confirmed": True}, headers=headers)
    assert fail_req.status_code == 502
    assert fail_req.get_json()["emailSent"] is False
    assert f"role_otp:GRANT_ADMIN:{target_user['id']}" not in verifications

    # 4. Require confirmation flag
    no_conf = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/request-otp", json={"action": "GRANT_ADMIN", "confirmed": False}, headers=headers)
    assert no_conf.status_code == 400

    # 5. Successful OTP send (OTP never in JSON response)
    def capture_email(**kw):
        sent_emails.append(kw)
        return {"sent": True, "messageId": "msg-1"}

    monkeypatch.setattr("app.blueprints.portal_bp.send_brevo_email", capture_email)
    ok_req = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/request-otp", json={"action": "GRANT_ADMIN", "confirmed": True}, headers=headers)
    assert ok_req.status_code == 200
    body = ok_req.get_json()
    assert body["sent"] is True
    assert body["emailSent"] is True
    assert "otp" not in json.dumps(body).lower() or "otp" in body["message"].lower()
    # Extract OTP only from captured outbound Brevo email text
    otp_code = [w.strip(".") for w in sent_emails[-1]["text_content"].split() if w.strip(".").isdigit() and len(w.strip(".")) == 6][0]
    assert otp_code not in json.dumps(body)

    # 6. Wrong OTP does not change role
    bad_ver = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": "000000"}, headers=headers)
    assert bad_ver.status_code == 400
    assert store[target_user["id"]]["role"] == "STUDENT"

    # 7. Valid OTP promotes user to ADMIN, clears verification (single use), revokes old sessions, writes audit
    good_ver = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": otp_code}, headers=headers)
    assert good_ver.status_code == 200
    assert store[target_user["id"]]["role"] == "ADMIN"
    assert store[target_user["id"]].get("adminUserId") is None
    assert target_user["id"] in revoked_users
    assert any("GRANT_ADMIN" in a["description"] for a in audits)

    # 8. OTP reuse rejected
    reuse_ver = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": otp_code}, headers=headers)
    assert reuse_ver.status_code == 400

    # 9. Revoke Admin via OTP + session revocation
    req_rev = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/request-otp", json={"action": "REVOKE_ADMIN", "confirmed": True}, headers=headers)
    assert req_rev.status_code == 200
    rev_otp = [w.strip(".") for w in sent_emails[-1]["text_content"].split() if w.strip(".").isdigit() and len(w.strip(".")) == 6][0]
    revoked_users.clear()
    ver_rev = tc.post(f"/api/auth/admin/users/{target_user['id']}/role/verify-otp", json={"action": "REVOKE_ADMIN", "otp": rev_otp}, headers=headers)
    assert ver_rev.status_code == 200
    assert store[target_user["id"]]["role"] == "STUDENT"
    assert target_user["id"] in revoked_users
    assert any("REVOKE_ADMIN" in a["description"] for a in audits)


def test_role_otp_expiry_and_brute_force_lockout(client, monkeypatch):
    tc, flask_app = client
    admin = _make_user(uid="6b313fb74e064a12de8d47aa", student_id="AdminSK4679", admin_user_id="AdminSK4679", role="ADMIN", email="skclassess1@gmail.com")
    stu = _make_user(uid="6b313fb74e064a12de8d47bb", student_id="SKS-9001-2026", role="STUDENT", email="ui.test.student@example.com")
    ver = {
        "id": "v1",
        "email": f"role_otp:GRANT_ADMIN:{stu['id']}",
        "otpHash": hash_reset_token("654321"),
        "attempts": 0,
        "expiresAt": utc_now_naive() + timedelta(minutes=5),
    }

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    headers, _ = _mock_auth_session(monkeypatch, flask_app, admin)
    monkeypatch.setattr("app.blueprints.portal_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: admin if uid == admin["id"] else stu)
    monkeypatch.setattr(session_repo, "find_signup_verification_by_email", lambda em, conn=None, lock=False: dict(ver) if em == ver["email"] else None)

    def inc_att(vid, conn=None):
        ver["attempts"] += 1
        return 1

    monkeypatch.setattr(session_repo, "increment_signup_verification_attempts", inc_att)

    for i in range(4):
        r = tc.post(f"/api/auth/admin/users/{stu['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": "111111"}, headers=headers)
        assert r.status_code == 400
    r5 = tc.post(f"/api/auth/admin/users/{stu['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": "111111"}, headers=headers)
    assert r5.status_code == 429

    # Even right OTP is blocked after lockout
    r6 = tc.post(f"/api/auth/admin/users/{stu['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": "654321"}, headers=headers)
    assert r6.status_code == 429

    # Expired OTP rejected
    ver["attempts"] = 0
    ver["expiresAt"] = utc_now_naive() - timedelta(seconds=1)
    r_exp = tc.post(f"/api/auth/admin/users/{stu['id']}/role/verify-otp", json={"action": "GRANT_ADMIN", "otp": "654321"}, headers=headers)
    assert r_exp.status_code == 400


def test_brevo_email_failures_fail_closed_across_auth_endpoints(client, monkeypatch):
    tc, flask_app = client
    stu = _make_user(uid="stu_brevo", student_id="SKS-0002-2026", role="STUDENT", email="s@example.com")
    adm = _make_user(uid="adm_brevo", student_id="AdminSK4679", admin_user_id="AdminSK4679", role="ADMIN", email="skclassess1@gmail.com")
    created_tokens = []

    monkeypatch.setattr("app.blueprints.auth_bp.send_brevo_email", lambda **kw: {"sent": False, "reason": "Unauthorized IP"})
    monkeypatch.setattr("app.blueprints.auth_bp._check_registration_duplicates", lambda d: None)
    monkeypatch.setattr(session_repo, "upsert_signup_verification", lambda *a, **kw: created_tokens.append("signup"))
    monkeypatch.setattr(user_repo, "find_by_login_identifier", lambda raw, **kw: stu)
    monkeypatch.setattr(user_repo, "find_by_email", lambda em, **kw: adm)
    monkeypatch.setattr("app.blueprints.auth_bp.ensure_dedicated_admin_account", lambda: None)
    monkeypatch.setattr(session_repo, "create_password_reset_token", lambda **kw: created_tokens.append("reset"))

    r_reg = tc.post("/api/auth/register/send-otp", json={
        "firstName": "A", "lastName": "B", "name": "A B",
        "dob": "2002-01-01", "email": "newstu@example.com",
        "phone": "9820012345", "password": "Password123", "confirmPassword": "Password123",
    })
    assert r_reg.status_code == 502
    assert r_reg.get_json()["sent"] is False
    assert r_reg.get_json()["emailSent"] is False
    assert "devOtp" not in r_reg.get_json()

    r_fp = tc.post("/api/auth/forgot-password", json={"identifier": "s@example.com"})
    assert r_fp.status_code == 502
    assert r_fp.get_json()["emailSent"] is False
    assert "devOtp" not in r_fp.get_json()
    assert "devResetToken" not in r_fp.get_json()

    r_afp = tc.post("/api/auth/admin/forgot-password", json={"email": "skclassess1@gmail.com"})
    assert r_afp.status_code == 502
    assert r_afp.get_json()["sent"] is False
    assert created_tokens == []


def test_google_oauth_state_signing_and_tamper_rejection(client, monkeypatch):
    tc, flask_app = client
    monkeypatch.setattr(flask_app.config["SETTINGS"], "google_client_id", "test-client-id.apps.googleusercontent.com")
    monkeypatch.setattr(flask_app.config["SETTINGS"], "google_client_secret", "test-secret")

    # Fetch URL sets signed state & cookie (and preserves safe internal redirect)
    r_url = tc.get("/api/auth/google/url?origin=http://127.0.0.1:5000&redirect=/admission")
    assert r_url.status_code == 200
    payload = r_url.get_json()
    assert "accounts.google.com/o/oauth2/v2/auth" in payload["url"]
    assert ":3000" not in payload["redirectUri"]
    assert any("sk_oauth_state=" in c for c in r_url.headers.getlist("Set-Cookie"))

    # Missing or tampered state fails closed
    r_bad1 = tc.get("/api/auth/google/callback?code=fake")
    assert r_bad1.status_code == 302
    assert "error=google_invalid_state" in r_bad1.headers["Location"]

    r_bad2 = tc.get("/api/auth/google/callback?code=fake&state=tampered.state")
    assert r_bad2.status_code == 302
    assert "error=google_invalid_state" in r_bad2.headers["Location"]


def test_chatbot_no_dummy_fallback_and_real_groq_error_handling(client, monkeypatch):
    tc, flask_app = client
    from app.blueprints import chatbot_bp
    assert not hasattr(chatbot_bp, "_build_fallback_reply")

    monkeypatch.setattr(chat_repo, "find_chat_session_by_session_id", lambda sid: None)

    # Missing Groq API key -> 503 JSON, no fake reply
    monkeypatch.setattr(flask_app.config["SETTINGS"], "groq_api_key", "")
    r_nokey = tc.post("/api/chatbot/message", json={"sessionId": "s1", "message": "What is binary search?"})
    assert r_nokey.status_code == 503
    assert "reply" not in r_nokey.get_json()

    r_stream_nokey = tc.post("/api/chatbot/stream", json={"sessionId": "s1", "message": "Hi"})
    assert r_stream_nokey.status_code == 503

    # Upstream Groq timeout -> 504
    monkeypatch.setattr(flask_app.config["SETTINGS"], "groq_api_key", "gsk_test_key_placeholder")
    monkeypatch.setattr(chatbot_bp, "_resolve_working_model", lambda key: "openai/gpt-oss-20b")
    monkeypatch.setattr(requests, "post", lambda *a, **kw: (_ for _ in ()).throw(requests.Timeout("timeout")))
    r_timeout = tc.post("/api/chatbot/message", json={"sessionId": "s1", "message": "Explain loops"})
    assert r_timeout.status_code == 504

    # Success Groq response forwards reasoning_effort="low" for gpt-oss
    captured_json = {}
    saved_msgs = []

    class FakeResp:
        ok = True
        status_code = 200
        def json(self):
            return {"choices": [{"message": {"content": "Binary search runs in O(log n)."}}]}

    def fake_post(url, **kw):
        captured_json.update(kw.get("json") or {})
        return FakeResp()

    monkeypatch.setattr(requests, "post", fake_post)
    monkeypatch.setattr(chat_repo, "append_messages_with_ownership", lambda **kw: saved_msgs.append(kw))
    r_ok = tc.post("/api/chatbot/message", json={"sessionId": "s1", "message": "Explain binary search"})
    assert r_ok.status_code == 200
    assert r_ok.get_json()["reply"] == "Binary search runs in O(log n)."
    assert captured_json.get("reasoning_effort") == "low"
    assert len(saved_msgs) == 1


def test_admission_and_contact_brevo_honesty_and_status(client, monkeypatch):
    tc, flask_app = client
    from app.blueprints import admission_bp, contact_bp
    from app.repositories import admission_repo, contact_enquiry_repo

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr(admission_bp, "transaction", lambda: DummyTx())
    monkeypatch.setattr(contact_bp, "transaction", lambda: DummyTx())
    monkeypatch.setattr(admission_repo, "find_recent_duplicate_admission", lambda **kw: None)
    monkeypatch.setattr(admission_repo, "generate_next_application_id", lambda conn=None: "APP99999")
    monkeypatch.setattr(admission_repo, "create_admission", lambda fields, conn=None: dict(fields, id="adm_r1", submittedAt=utc_now_naive()))
    monkeypatch.setattr(activity_repo, "create_activity", lambda **kw: None)
    monkeypatch.setattr(admission_bp, "send_brevo_email", lambda **kw: {"sent": False, "reason": "IP rejected by Brevo"})

    stu = _make_user(uid="stu_adm_01", student_id="REG-0010-2026", role="STUDENT", email="riya.verma@example.com")
    headers, jti = _mock_auth_session(monkeypatch, flask_app, stu)
    valid_admission_body = {
        "fullName": "Riya Verma",
        "fatherName": "Rajesh Verma",
        "dob": "2004-05-10",
        "gender": "Female",
        "email": "riya.verma@example.com",
        "mobile": "9820012345",
        "address": "Panvel Sector 4, Navi Mumbai",
        "city": "Panvel",
        "state": "Maharashtra",
        "pincode": "410206",
        "course": "Full Stack",
        "batchTiming": "Evening",
        "education": "BSc IT",
    }

    # Unauthenticated Join Us submission must be rejected with 401
    r_adm_guest = tc.post("/api/admission/apply", json=valid_admission_body)
    assert r_adm_guest.status_code == 401
    assert r_adm_guest.get_json()["error"] == "Please log in to submit your enquiry."

    # Authenticated submission preserves APP##### generation & submittedByUserId
    r_adm = tc.post("/api/admission/apply", headers=headers, json=valid_admission_body)
    assert r_adm.status_code == 201
    adm_json = r_adm.get_json()
    assert adm_json["applicationId"] == "APP99999"
    assert adm_json["application"]["submittedByUserId"] == stu["id"]
    assert adm_json["emailSent"] is False
    assert adm_json["ownerNotified"] is False
    assert "Brevo" in adm_json["emailNotice"]

    # After logout/session revocation, submission is immediately rejected
    monkeypatch.setattr(session_repo, "find_session_by_jti", lambda val, conn=None: {"id": "sess-1", "jti": jti, "userId": stu["id"], "revokedAt": utc_now_naive(), "expiresAt": utc_now_naive() + timedelta(days=1)})
    r_adm_after_logout = tc.post("/api/admission/apply", headers=headers, json=valid_admission_body)
    assert r_adm_after_logout.status_code == 401

    monkeypatch.setattr(contact_enquiry_repo, "find_recent_duplicate_enquiry", lambda **kw: None)
    monkeypatch.setattr(
        contact_enquiry_repo,
        "create_enquiry",
        lambda **kw: {"id": "6b313fb74e064a12de8d47cc", **{k: v for k, v in kw.items() if k != "conn"}},
    )
    monkeypatch.setattr(contact_bp, "send_brevo_email", lambda **kw: {"sent": False, "reason": "IP rejected"})

    r_enq = tc.post("/api/enquiry", json={
        "name": "Kabir",
        "email": "kabir@example.com",
        "phone": "9820012345",
        "subject": "Batch info",
        "message": "Please share weekend batch timing details.",
    })
    assert r_enq.status_code == 201
    enq_json = r_enq.get_json()
    assert enq_json["ownerNotified"] is False
    assert enq_json["emailSent"] is False
    assert "Brevo" in enq_json["message"]


def test_admission_decision_notifications_approval_rejection_and_dedup(client, monkeypatch):
    tc, flask_app = client
    from app.blueprints import admission_bp
    from app.repositories import admission_repo, notification_repo
    from app.utils.notification_helpers import create_application_decision_notification

    admin = _make_user(
        uid="6b313fb74e064a12de8d4901",
        student_id="AdminSK4679",
        admin_user_id="AdminSK4679",
        role="ADMIN",
        email="skclassess1@gmail.com",
    )
    applicant = _make_user(
        uid="6b313fb74e064a12de8d4902",
        student_id="REG-1001-2026",
        role="STUDENT",
        email="applicant.user@example.com",
    )
    other_user = _make_user(
        uid="6b313fb74e064a12de8d4903",
        student_id="REG-1002-2026",
        role="STUDENT",
        email="other.person@example.com",
    )
    users_by_id = {u["id"]: u for u in (admin, applicant, other_user)}

    apps = {
        "APP00101": {
            "id": "adm-101",
            "applicationId": "APP00101",
            "submittedByUserId": applicant["id"],
            "fullName": "Applicant User",
            "email": "other.person@example.com",
            "course": "Full Stack",
            "batchTiming": "Evening",
            "status": "IN_PROCESS",
            "submittedAt": utc_now_naive(),
            "decidedAt": None,
            "decidedBy": None,
        },
        "APP00102": {
            "id": "adm-102",
            "applicationId": "APP00102",
            "submittedByUserId": applicant["id"],
            "fullName": "Applicant User",
            "email": "applicant.user@example.com",
            "course": "Python & DSA",
            "batchTiming": "Morning",
            "status": "IN_PROCESS",
            "submittedAt": utc_now_naive(),
            "decidedAt": None,
            "decidedBy": None,
        },
    }
    notifications_store = {}
    reads = set()
    seq = [0]

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    active_actor = {"doc": admin}
    monkeypatch.setattr(
        "app.utils.auth_middleware.verify_request_session",
        lambda: {
            "id": active_actor["doc"]["id"],
            "userId": active_actor["doc"]["id"],
            "studentId": active_actor["doc"]["studentId"],
            "email": active_actor["doc"]["email"],
            "name": active_actor["doc"]["name"],
            "role": active_actor["doc"]["role"],
            "isOfficialStudent": False,
            "status": "ACTIVE",
        },
    )
    monkeypatch.setattr(admission_bp, "transaction", lambda: DummyTx())
    monkeypatch.setattr(activity_repo, "create_activity", lambda **kw: None)
    monkeypatch.setattr(admission_bp, "send_brevo_email", lambda **kw: {"sent": True})
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: users_by_id.get(uid))
    monkeypatch.setattr(
        user_repo,
        "find_by_email",
        lambda em, conn=None: next((u for u in users_by_id.values() if u["email"] == str(em or "").lower()), None),
    )
    monkeypatch.setattr(
        admission_repo,
        "find_admission_by_application_id",
        lambda app_id, conn=None, lock=False: dict(apps[app_id]) if app_id in apps else None,
    )

    def fake_update_app(app_id, status, decided_at, decided_by, conn=None):
        apps[app_id]["status"] = status
        apps[app_id]["decidedAt"] = decided_at
        apps[app_id]["decidedBy"] = decided_by
        return dict(apps[app_id])

    monkeypatch.setattr(admission_repo, "update_admission_status", fake_update_app)

    def fake_find_decision(app_id, status, conn=None):
        for n in notifications_store.values():
            m = n.get("metadata") or {}
            if n["type"] == "APPLICATION_STATUS" and str(m.get("applicationId", "")).upper() == app_id.upper() and str(m.get("status", "")).upper() == status.upper():
                return dict(n)
        return None

    def fake_create_notif(**kw):
        seq[0] += 1
        nid = f"6b313fb74e064a12de8e{seq[0]:04x}"
        row = {
            "id": nid,
            "_id": nid,
            "recipientUserId": kw.get("recipient_user_id"),
            "recipientEmail": kw.get("recipient_email"),
            "audience": kw.get("audience") or "USER",
            "type": kw.get("notif_type"),
            "title": kw.get("title"),
            "message": kw.get("message"),
            "priority": kw.get("priority") or "NORMAL",
            "isActive": bool(kw.get("is_active", True)),
            "metadata": kw.get("metadata") or {},
            "createdAt": utc_now_naive(),
            "updatedAt": utc_now_naive(),
        }
        notifications_store[nid] = row
        return dict(row)

    def _is_bell_visible(n, scope):
        if not n["isActive"]:
            return False
        if n["type"] not in ("ANNOUNCEMENT", "WEBSITE_RECOMMENDATION") and not (
            n["type"] == "APPLICATION_STATUS" and n["audience"] == "USER"
        ):
            return False
        if n["audience"] == "USER":
            uid = scope["userId"]
            em = scope.get("email")
            return n["recipientUserId"] == uid or (n["recipientUserId"] is None and em and n["recipientEmail"] == em)
        return False

    monkeypatch.setattr(notification_repo, "find_application_decision", fake_find_decision)
    monkeypatch.setattr(notification_repo, "create_notification", fake_create_notif)
    monkeypatch.setattr(
        notification_repo,
        "find_visible_notifications_for_user",
        lambda scope, limit=50: [
            dict(n, isRead=(n["id"], scope["userId"]) in reads)
            for n in notifications_store.values()
            if _is_bell_visible(n, scope)
        ],
    )
    monkeypatch.setattr(
        notification_repo,
        "count_unread_for_user",
        lambda scope: sum(
            1 for n in notifications_store.values()
            if _is_bell_visible(n, scope) and (n["id"], scope["userId"]) not in reads
        ),
    )

    def fake_mark_read(nid, scope):
        n = notifications_store.get(nid)
        if not n or not _is_bell_visible(n, scope):
            return None
        reads.add((nid, scope["userId"]))
        return dict(n, isRead=True)

    monkeypatch.setattr(notification_repo, "mark_notification_read_for_user", fake_mark_read)

    # 1. Approve APP00101 -> targets ONLY submittedByUserId (applicant), NOT form email (other_user)
    active_actor["doc"] = admin
    r_app = tc.patch("/api/admission/admin/APP00101/status", json={"status": "APPROVED"})
    assert r_app.status_code == 200
    assert r_app.get_json()["notificationCreated"] is True

    # 2. Reject APP00102 with rejection reason
    r_rej = tc.patch(
        "/api/admission/admin/APP00102/status",
        json={"status": "REJECTED", "reason": "Morning batch seats are currently full."},
    )
    assert r_rej.status_code == 200
    assert r_rej.get_json()["notificationCreated"] is True

    # 3. Repeating the same action is blocked cleanly (409) and helper call never duplicates
    r_repeat = tc.patch("/api/admission/admin/APP00101/status", json={"status": "APPROVED"})
    assert r_repeat.status_code == 409
    with flask_app.app_context():
        create_application_decision_notification(apps["APP00101"], "APPROVED", admin["id"])
        create_application_decision_notification(apps["APP00102"], "REJECTED", admin["id"], rejection_reason="Duplicate")
    assert len(notifications_store) == 2

    # 4. Verify applicant sees BOTH notifications with App ID, Status, Date, Explanation, Reason & unreadCount=2
    active_actor["doc"] = applicant
    res_app = tc.get("/api/notifications")
    assert res_app.status_code == 200
    payload_app = res_app.get_json()
    assert payload_app["unreadCount"] == 2
    by_app_id = {n["metadata"]["applicationId"]: n for n in payload_app["notifications"]}
    assert set(by_app_id.keys()) == {"APP00101", "APP00102"}

    n_ok = by_app_id["APP00101"]
    assert n_ok["type"] == "APPLICATION_STATUS"
    assert "APP00101" in n_ok["message"] and "Approved" in n_ok["message"] and "IST" in n_ok["message"]
    assert n_ok["metadata"]["status"] == "APPROVED" and n_ok["metadata"]["actionAt"]

    n_no = by_app_id["APP00102"]
    assert "APP00102" in n_no["message"] and "Rejected" in n_no["message"] and "IST" in n_no["message"]
    assert "Morning batch seats are currently full." in n_no["message"]
    assert n_no["metadata"]["rejectionReason"] == "Morning batch seats are currently full."

    # 5. Another student NEVER receives applicant's notifications and cannot mark them read
    active_actor["doc"] = other_user
    res_other = tc.get("/api/notifications").get_json()
    assert res_other["unreadCount"] == 0
    assert res_other["notifications"] == []
    assert tc.patch(f"/api/notifications/{n_ok['id']}/read").status_code == 404

    # 6. Applicant marks notifications read -> unreadCount decrements accurately
    active_actor["doc"] = applicant
    r_read1 = tc.patch(f"/api/notifications/{n_ok['id']}/read")
    assert r_read1.status_code == 200
    assert r_read1.get_json()["unreadCount"] == 1


def test_mandatory_password_setup_after_google_signup_no_skip(client, monkeypatch):
    tc, flask_app = client
    from app.utils.student_helpers import build_composed_user
    import app.blueprints.auth_bp as auth_bp_mod

    store = {}
    revoked_calls = []

    class DummyTx:
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False

    monkeypatch.setattr("app.blueprints.auth_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr("app.blueprints.auth_bp.ensure_companion_docs", lambda u, extra=None, conn=None: None)
    monkeypatch.setattr("app.blueprints.auth_bp.generate_next_registration_id", lambda conn=None: "S901")
    monkeypatch.setattr("app.repositories.activity_repo.create_activity", lambda **kw: None)
    monkeypatch.setattr(user_repo, "find_by_email", lambda email, conn=None: next((dict(u) for u in store.values() if u["email"] == email), None))
    monkeypatch.setattr(
        user_repo,
        "find_by_login_identifier",
        lambda ident, login_type=None, conn=None: next(
            (
                dict(u)
                for u in store.values()
                if u["email"] == ident.lower() or u["studentId"].upper() == ident.upper()
            ),
            None,
        ),
    )

    def fake_create_user(doc, conn=None):
        created = dict(doc, id="u_google_901", _id="u_google_901", createdAt=utc_now_naive(), updatedAt=utc_now_naive())
        store[created["id"]] = created
        return dict(created)

    def fake_update_user(uid, upd, conn=None):
        store[uid].update(upd)
        return dict(store[uid])

    monkeypatch.setattr(user_repo, "create_user", fake_create_user)
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: dict(store[uid]) if uid in store else None)
    monkeypatch.setattr(user_repo, "update_user_by_id", fake_update_user)
    monkeypatch.setattr(user_repo, "load_user_related_data", lambda u, conn=None: {"user": u, "profile": {}, "portfolio": {}, "projects": [], "progress": None, "admission": {}})
    monkeypatch.setattr(
        session_repo,
        "revoke_active_sessions_for_user",
        lambda uid, except_jti=None, conn=None: revoked_calls.append((uid, except_jti)),
    )

    sessions = {}

    def fake_create_session(**kw):
        sessions[kw["jti"]] = {
            "id": "s-" + kw["jti"],
            "jti": kw["jti"],
            "userId": kw["user_id"],
            "revokedAt": None,
            "expiresAt": kw["expires_at"],
        }
        return dict(sessions[kw["jti"]])

    monkeypatch.setattr(session_repo, "create_session", fake_create_session)
    monkeypatch.setattr(session_repo, "find_session_by_jti", lambda val, conn=None: sessions.get(val))
    monkeypatch.setattr(
        "app.blueprints.auth_bp.load_full_user_by_id",
        lambda uid, conn=None: build_composed_user(store[str(uid)], {}, {}, [], None, {}) if str(uid) in store else None,
    )

    # Mock Google access_token login (new Google user created with hasPassword=False)
    class FakeResp:
        def __init__(self, payload, ok=True):
            self._payload = payload
            self.ok = ok
            self.content = json.dumps(payload).encode("utf-8")
        def json(self):
            return self._payload

    monkeypatch.setattr(
        auth_bp_mod.requests,
        "get",
        lambda url, **kw: FakeResp(
            {
                "aud": flask_app.config["SETTINGS"].google_client_id,
                "email": "new.google.user@example.com",
                "email_verified": True,
                "name": "New Google User",
            }
        ),
    )

    r_google = tc.post("/api/auth/google", json={"accessToken": "valid-google-access-token-123"})
    assert r_google.status_code == 201
    g_data = r_google.get_json()
    assert g_data["isNewUser"] is True
    assert g_data["needsPasswordSetup"] is True
    assert g_data["user"]["hasPassword"] is False

    # Verify OAuth authorization-code callback flow redirects new/unpassworded user to /auth/set-password
    if flask_app.config["SETTINGS"].google_client_id and flask_app.config["SETTINGS"].google_client_secret:
        r_url = tc.get("/api/auth/google/url?origin=http://127.0.0.1:5000&redirect=/admission")
        assert r_url.status_code == 200
        from urllib.parse import urlparse, parse_qs
        state_val = parse_qs(urlparse(r_url.get_json()["url"]).query)["state"][0]
        monkeypatch.setattr(
            auth_bp_mod.requests,
            "post",
            lambda url, **kw: FakeResp({"id_token": "fake-google-id-token"}),
        )
        monkeypatch.setattr(
            auth_bp_mod,
            "_verify_google_id_token",
            lambda raw_tok, cid: ({"email": "new.google.user@example.com", "name": "New Google User", "picture": ""}, None),
        )
        r_cb = tc.get(f"/api/auth/google/callback?code=auth-code-1&state={state_val}")
        assert r_cb.status_code == 302
        assert "/auth/set-password?next=%2Fadmission" in r_cb.headers.get("Location", "")

    # Verify set-password frontend controller contains NO Skip link
    sp_js_path = os.path.join(PY_ROOT_DIR, "public_html", "assets", "js", "pages", "auth-set-password.js")
    with open(sp_js_path, "r", encoding="utf-8") as fh:
        sp_js = fh.read()
    assert "Skip for now" not in sp_js
    assert "Save Password &amp; Continue" in sp_js

    # Backend enforces set-password redirect on HTML portal/public pages while hasPassword is False
    assert tc.get("/auth/set-password").status_code == 200
    assert tc.get("/auth/login").status_code == 200
    r_port_html = tc.get("/portfolio/S901")
    assert r_port_html.status_code == 302
    assert "/auth/set-password?next=/portfolio/S901" in r_port_html.headers.get("Location", "")
    r_adm_html = tc.get("/admission")
    assert r_adm_html.status_code == 302
    assert "/auth/set-password?next=/admission" in r_adm_html.headers.get("Location", "")

    # Backend enforces password setup on protected APIs, while allowing session/me/set-password
    r_sess = tc.get("/api/auth/session")
    assert r_sess.status_code == 200
    assert r_sess.get_json()["needsPasswordSetup"] is True
    r_me = tc.get("/api/auth/me")
    assert r_me.status_code == 200
    assert r_me.get_json()["needsPasswordSetup"] is True
    r_port_api = tc.get("/api/portfolio/me")
    assert r_port_api.status_code == 403
    assert r_port_api.get_json()["needsPasswordSetup"] is True
    r_adm_api = tc.post("/api/admission/apply", json={})
    assert r_adm_api.status_code == 403
    assert r_adm_api.get_json()["needsPasswordSetup"] is True

    # Password login is rejected before password is set
    r_pre_login = tc.post("/api/auth/login", json={"identifier": "new.google.user@example.com", "password": "MyNewPass123", "loginType": "STUDENT"})
    assert r_pre_login.status_code == 401

    # Password validation & confirmation checks on POST /api/auth/set-password
    assert tc.post("/api/auth/set-password", json={"password": "123", "confirmPassword": "123"}).status_code == 400
    assert tc.post("/api/auth/set-password", json={"password": "      ", "confirmPassword": "      "}).status_code == 400
    r_no_cpw = tc.post("/api/auth/set-password", json={"password": "ValidPass123"})
    assert r_no_cpw.status_code == 400
    assert "confirm" in r_no_cpw.get_json()["error"].lower()
    r_mismatch = tc.post("/api/auth/set-password", json={"password": "ValidPass123", "confirmPassword": "OtherPass456"})
    assert r_mismatch.status_code == 400
    assert "match" in r_mismatch.get_json()["error"].lower()
    assert store["u_google_901"]["hasPassword"] is False

    # Valid save unlocks account & sessions
    r_ok = tc.post("/api/auth/set-password", json={"password": "ValidPass123", "confirmPassword": "ValidPass123"})
    assert r_ok.status_code == 200
    ok_data = r_ok.get_json()
    assert ok_data["updated"] is True
    assert ok_data["needsPasswordSetup"] is False
    assert ok_data["user"]["hasPassword"] is True
    assert store["u_google_901"]["hasPassword"] is True
    assert store["u_google_901"]["authProvider"] == "both"
    assert len(revoked_calls) == 1

    # HTML pages and protected APIs are now accessible
    assert tc.get("/portfolio/S901").status_code == 200
    assert tc.get("/admission").status_code == 200
    assert tc.get("/api/portfolio/me").status_code == 200

    # Returning Google login no longer requires password setup
    r_google2 = tc.post("/api/auth/google", json={"accessToken": "valid-google-access-token-456"})
    assert r_google2.status_code == 200
    assert r_google2.get_json()["isNewUser"] is False
    assert r_google2.get_json()["needsPasswordSetup"] is False

    # Logout and subsequent login with email or Student ID + new password succeeds
    tc.post("/api/auth/logout")
    r_login_email = tc.post("/api/auth/login", json={"identifier": "new.google.user@example.com", "password": "ValidPass123", "loginType": "STUDENT"})
    assert r_login_email.status_code == 200
    assert r_login_email.get_json()["user"]["studentId"] == "S901"

    r_login_sid = tc.post("/api/auth/login", json={"identifier": "S901", "password": "ValidPass123", "loginType": "STUDENT"})
    assert r_login_sid.status_code == 200
    assert r_login_sid.get_json()["user"]["email"] == "new.google.user@example.com"


def test_codelab_resumable_interactive_python_assets_and_ast_suspension():
    import ast
    import asyncio
    import inspect
    import re

    pub_dir = os.path.join(PY_ROOT_DIR, "public_html")
    with open(os.path.join(pub_dir, "editor.html"), "r", encoding="utf-8") as fh:
        ed_html = fh.read()
    with open(os.path.join(pub_dir, "assets", "js", "runners.js"), "r", encoding="utf-8") as fh:
        runners_js = fh.read()
    with open(os.path.join(pub_dir, "assets", "js", "pages", "editor.js"), "r", encoding="utf-8") as fh:
        editor_js = fh.read()
    with open(os.path.join(pub_dir, "assets", "js", "workers", "py-runner.worker.js"), "r", encoding="utf-8") as fh:
        worker_js = fh.read()

    # Prompt form must be mounted inside #ed-output terminal container
    out_match = re.search(r'<div id="ed-output"[\s\S]*?<form id="ed-term-prompt-box"[\s\S]*?</form>\s*</div>', ed_html)
    assert out_match is not None

    # No replay-based inputSession loop in editor.js; genuinely resumable startPythonSession is used
    assert "startPythonSession" in runners_js
    assert "startPythonSession" in editor_js
    assert "inputSession.inputs.push" not in editor_js
    assert "stdin_reply" in worker_js and "stdin_eof" in worker_js and "_SkNeedInput" not in worker_js

    # Execute actual Python runtime bootstrap from py-runner.worker.js against a non-replay 5-input loop
    m_boot = re.search(r"var PYTHON_RUNTIME_BOOTSTRAP = \[([\s\S]*?)\]\.join\('\\n'\);", worker_js)
    assert m_boot is not None
    py_lines = ast.literal_eval("[" + m_boot.group(1) + "]")
    py_bootstrap = "\n".join(py_lines)

    rt = {}
    exec(compile(py_bootstrap, "<_sk_runtime>", "exec"), rt)

    async def run_resumable_test():
        streamed = []
        side_effect_counter = 0
        replies = iter(["10", "20", "30", "40", "50"])

        def emit_cb(rid, chunk):
            streamed.append(chunk)

        async def wait_cb(rid, prompt):
            return next(replies, None)

        code = (
            "a = []\n"
            "for i in range(5):\n"
            "    b = input('Enter number: ')\n"
            "    a.append(b)\n"
            "print(a)\n"
        )
        raw = await rt["_sk_execute_interactive"](
            "r1", code, "", "[]", True, emit_cb, wait_cb
        )
        res = json.loads(raw)
        assert res["ok"] is True
        assert res["stderr"] == ""
        assert "['10', '20', '30', '40', '50']" in res["stdout"]
        assert res["stdout"].count("Enter number: ") == 5

        # Genuine EOFError without silent empty string on EOF (None)
        async def eof_cb(rid, prompt):
            return None

        raw_eof = await rt["_sk_execute_interactive"](
            "r2", "print('Before')\nx = input('Num: ')", "", "[]", True, lambda r, c: None, eof_cb
        )
        res_eof = json.loads(raw_eof)
        assert res_eof["ok"] is False
        assert "Before\n" in res_eof["stdout"]
        assert "EOFError: EOF when reading a line" in res_eof["stderr"]

    asyncio.run(run_resumable_test())


def test_learn_dynamic_category_filtering_no_hardcoding(client, monkeypatch):
    from app.repositories import curriculum_repo

    tc, _ = client
    notes_js_path = os.path.join(PY_ROOT_DIR, "public_html", "assets", "js", "pages", "notes-index.js")
    with open(notes_js_path, "r", encoding="utf-8") as fh:
        notes_js = fh.read()

    for stale_cat in ("'Programming'", "'Web Dev'", "'CS Core'", "'AI & Future Tech'", "'DevOps & Cloud'"):
        assert stale_cat not in notes_js

    assert "['All']" in notes_js
    assert "normalizeCategory" in notes_js
    assert "buildCategories" in notes_js
    assert "renderCategories" in notes_js
    assert "renderSubjects" in notes_js
    assert "No subjects found" in notes_js

    sample_subjects = [
        {"id": "s1", "slug": "html", "name": "HTML5", "category": "Web & Frontend", "description": "Markup", "_count": {"topics": 3}, "topics": []},
        {"id": "s2", "slug": "python", "name": "Python", "category": "Languages", "description": "Core", "_count": {"topics": 5}, "topics": []},
        {"id": "s3", "slug": "mysql", "name": "MySQL", "category": "Databases", "description": "SQL DB", "_count": {"topics": 4}, "topics": []},
        {"id": "s4", "slug": "custom", "name": "Cloud 101", "category": "Cloud Native", "description": "Custom admin category", "_count": {"topics": 1}, "topics": []},
    ]
    monkeypatch.setattr(curriculum_repo, "list_subjects_with_topics_summary", lambda: sample_subjects)

    resp = tc.get("/api/notes/subjects")
    assert resp.status_code == 200
    payload = resp.get_json()
    assert isinstance(payload.get("subjects"), list)
    returned_cats = [s["category"] for s in payload["subjects"]]
    assert returned_cats == ["Web & Frontend", "Languages", "Databases", "Cloud Native"]
