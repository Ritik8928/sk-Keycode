"""Tests for redesigned Student Dashboard APIs, identity isolation, progress, assignments, certificates, and password change."""

from datetime import timedelta
import os
import sys

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("FLASK_ENV", "development")
os.environ.setdefault("SESSION_SECRET", "student-dash-test-secret-32-chars-min")

from app import create_app
from app.repositories import (
    contact_enquiry_repo,
    curriculum_repo,
    notification_repo,
    progress_repo,
    session_repo,
    submission_repo,
    user_repo,
)
from app.utils.auth_middleware import create_session_for_user, hash_password, verify_password
from app.utils.dashboard_helpers import (
    build_achievements_summary,
    build_course_progress,
    compute_assignment_status,
    resolve_student_identity,
)
from app.utils.ids import utc_now_naive


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("FLASK_ENV", "development")
    monkeypatch.setenv("SESSION_SECRET", "student-dash-test-secret-32-chars-min")
    monkeypatch.setenv("CORS_ORIGIN", "http://127.0.0.1:5000")
    monkeypatch.setenv("FRONTEND_URL", "http://127.0.0.1:5000")
    flask_app = create_app()
    flask_app.config["TESTING"] = True
    return flask_app.test_client(), flask_app


def _auth_header(monkeypatch, flask_app, user_doc, jti="sd-jti-1"):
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


def test_student_identity_resolution_never_fakes_or_confuses_ids():
    # Case A: Self-registered user (not registered by Admin as student) -> shows SK-00-000, '-', '-'
    active_user = {
        "id": "u1",
        "studentId": "SK-00-003",
        "registrationId": "SK-00-003",
        "officialStudentId": None,
        "isOfficialStudent": False,
        "role": "STUDENT",
    }
    id1 = resolve_student_identity(active_user, {"applicationId": None, "course": "Full Stack"}, enquiry_doc=None)
    assert id1["registrationId"] == "SK-00-003"
    assert id1["studentId"] == "-"
    assert id1["course"] == "-"
    assert id1["isOfficialStudent"] is False

    # Case A even with enquiry record -> still no Enquiry ID in identity card, still '-' / '-'
    id2 = resolve_student_identity(active_user, {"applicationId": "APP00042", "course": None}, enquiry_doc={"id": "enq1"})
    assert id2["registrationId"] == "SK-00-003"
    assert id2["studentId"] == "-"
    assert id2["course"] == "-"
    assert "enquiryId" not in id2

    # Case B: Admin-registered student with Registration ID + Student ID + Course
    promoted = {
        "id": "u3",
        "studentId": "SKS-000-001",
        "registrationId": "SK-00-007",
        "officialStudentId": "SKS-000-001",
        "isOfficialStudent": True,
        "role": "STUDENT",
    }
    id3 = resolve_student_identity(
        promoted,
        {"applicationId": None, "course": "Full Stack Web Development"},
        enquiry_doc={"id": "enq123abc", "status": "PENDING"},
    )
    assert id3["registrationId"] == "SK-00-007"
    assert id3["studentId"] == "SKS-000-001"
    assert id3["course"] == "Full Stack Web Development"
    assert id3["isOfficialStudent"] is True


def test_course_progress_and_assignment_statuses_real_calculations():
    subjects = [
        {"slug": "python", "name": "Python", "category": "Languages", "topics": [{"slug": "intro", "title": "Intro"}, {"slug": "vars", "title": "Variables"}]},
        {"slug": "sql", "name": "SQL", "category": "Databases", "topics": [{"slug": "select", "title": "SELECT"}, {"slug": "joins", "title": "JOINs"}]},
    ]
    completed_empty = []
    cp_empty = build_course_progress({"course": "Python"}, subjects, completed_empty)
    assert cp_empty["overallPercentage"] == 0
    assert cp_empty["continueLearning"]["url"] == "/notes/python"

    completed_some = [
        {"subjectSlug": "python", "topicSlug": "intro", "completedAt": utc_now_naive()},
    ]
    cp_partial = build_course_progress({"course": "Python"}, subjects, completed_some)
    # 1 of 4 total topics across tracked [python, sql] => 25%
    assert cp_partial["overallPercentage"] == 25
    assert cp_partial["continueLearning"]["url"] == "/notes/python/vars"

    now = utc_now_naive()
    asg_future = {"id": "a1", "dueDate": now + timedelta(days=2)}
    asg_past = {"id": "a2", "dueDate": now - timedelta(days=2)}

    assert compute_assignment_status(asg_future, None, now=now)["statusLabel"] == "Pending"
    assert compute_assignment_status(asg_past, None, now=now)["statusLabel"] == "Overdue"
    assert compute_assignment_status(asg_future, {"status": "SUBMITTED"}, now=now)["statusLabel"] == "Submitted"
    assert compute_assignment_status(asg_future, {"status": "REVIEWED", "score": 92}, now=now)["statusLabel"] == "Reviewed"
    assert compute_assignment_status(asg_future, {"status": "COMPLETED"}, now=now)["statusLabel"] == "Completed"


def test_student_dashboard_endpoint_privacy_and_payload(client, monkeypatch):
    tc, flask_app = client
    stu_a = {
        "id": "stu_a_001",
        "studentId": "SKS-0001-2026",
        "registrationId": "S001",
        "officialStudentId": "SKS-0001-2026",
        "isOfficialStudent": True,
        "name": "Aman Mishra",
        "firstName": "Aman",
        "lastName": "Mishra",
        "email": "aman@example.com",
        "role": "STUDENT",
        "status": "ACTIVE",
        "createdAt": utc_now_naive(),
    }
    stu_b = {
        "id": "stu_b_002",
        "studentId": "S002",
        "registrationId": "S002",
        "officialStudentId": None,
        "isOfficialStudent": False,
        "name": "Ritik Vishwakarma",
        "email": "ritik@example.com",
        "role": "STUDENT",
        "status": "ACTIVE",
    }

    # Unauthenticated rejected cleanly
    assert tc.get("/api/portfolio/S001/dashboard").status_code == 401

    # Mock repos for Student A dashboard
    headers_b = _auth_header(monkeypatch, flask_app, stu_b, jti="jti-b")
    monkeypatch.setattr(user_repo, "find_by_any_student_id", lambda k, conn=None: stu_a if k in ("S001", "SKS-0001-2026") else stu_b)
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: stu_a if uid == stu_a["id"] else (stu_b if uid == stu_b["id"] else None))

    # Cross-student access strictly forbidden
    assert tc.get("/api/portfolio/SKS-0001-2026/dashboard", headers=headers_b).status_code == 403

    # Owner loads full real dashboard payload
    headers_a = _auth_header(monkeypatch, flask_app, stu_a, jti="jti-a")
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: stu_a if uid == stu_a["id"] else None)
    monkeypatch.setattr(
        "app.blueprints.portal_bp.load_full_user_by_id",
        lambda uid: {**stu_a, "course": "Python & SQL Pro", "applicationId": "APP00010", "certificates": [], "projects": []},
    )
    monkeypatch.setattr(contact_enquiry_repo, "find_latest_enquiry_for_user", lambda uid, em: None)
    monkeypatch.setattr(
        progress_repo,
        "load_progress_bundle",
        lambda uid: {
            "userId": uid,
            "streakDays": 3,
            "lastActiveDate": "2027-01-02",
            "totalSolved": 1,
            "totalNotesRead": 1,
            "xp": 55,
            "completedLessons": [{"subjectSlug": "python", "topicSlug": "intro", "completedAt": utc_now_naive()}],
            "solvedProblems": [{"problemSlug": "two-sum", "difficulty": "Easy", "solvedAt": utc_now_naive()}],
            "activities": [{"id": "pa1", "type": "NOTE_COMPLETED", "title": "Completed note: Intro", "xpEarned": 25, "createdAt": utc_now_naive()}],
        },
    )
    monkeypatch.setattr(
        "app.blueprints.progress_bp._ensure_challenge_certificate_if_eligible",
        lambda uid, doc: {"eligible": False, "solvedCount": 1, "certificate": None, "newlyUnlocked": False},
    )
    monkeypatch.setattr(
        curriculum_repo,
        "list_subjects_with_topics_summary",
        lambda: [
            {"slug": "python", "name": "Python", "category": "Languages", "topics": [{"slug": "intro", "title": "Intro"}, {"slug": "loops", "title": "Loops"}], "_count": {"topics": 2}},
        ],
    )
    monkeypatch.setattr(
        curriculum_repo,
        "list_assignments",
        lambda include_all=False: [
            {"id": "asg1", "slug": "py-hw", "title": "Python Mini Project", "dueDate": utc_now_naive() + timedelta(days=3), "maxMarks": 100},
        ],
    )
    monkeypatch.setattr(submission_repo, "find_latest_submissions_by_user_grouped", lambda uid: {})
    monkeypatch.setattr(notification_repo, "find_visible_notifications_for_user", lambda sc, limit=30: [])
    monkeypatch.setattr(notification_repo, "count_unread_for_user", lambda sc: 0)

    res = tc.get("/api/portfolio/S001/dashboard", headers=headers_a)
    assert res.status_code == 200
    data = res.get_json()
    assert data["identity"]["registrationId"] == "S001"
    assert data["identity"]["studentId"] == "SKS-0001-2026"
    assert data["identity"]["enrollmentNumber"] == "SKS-0001-2026"
    assert data["identity"]["course"] == "Python & SQL Pro"
    assert data["courseProgress"]["overallPercentage"] == 50
    assert data["courseProgress"]["continueLearning"]["url"] == "/notes/python/loops"
    assert data["assignments"][0]["statusLabel"] == "Pending"
    assert data["achievements"]["featuredAchievement"]["title"] == "Coding Streak"
    assert data["achievements"]["certificate"] is None
    assert data["achievements"]["certificateUnlock"]["remaining"] == 9


def test_student_change_password_validation_and_session_revocation(client, monkeypatch):
    tc, flask_app = client
    old_hash = hash_password("OldPass123")
    stu = {
        "id": "stu_pw_01",
        "studentId": "S010",
        "registrationId": "S010",
        "email": "pwstu@example.com",
        "name": "Pw Student",
        "role": "STUDENT",
        "status": "ACTIVE",
        "hasPassword": True,
        "authProvider": "local",
        "passwordHash": old_hash,
    }
    headers = _auth_header(monkeypatch, flask_app, stu, jti="cur-jti-01")

    # Wrong current password -> 401
    r_bad = tc.post("/api/auth/change-password", headers=headers, json={
        "currentPassword": "WrongPassword",
        "newPassword": "NewPassword99",
        "confirmPassword": "NewPassword99",
    })
    assert r_bad.status_code == 401

    # Mismatch confirm -> 400
    r_mismatch = tc.post("/api/auth/change-password", headers=headers, json={
        "currentPassword": "OldPass123",
        "newPassword": "NewPassword99",
        "confirmPassword": "DifferentPassword",
    })
    assert r_mismatch.status_code == 400

    # Short password -> 400
    r_short = tc.post("/api/auth/change-password", headers=headers, json={
        "currentPassword": "OldPass123",
        "newPassword": "123",
        "confirmPassword": "123",
    })
    assert r_short.status_code == 400

    # Valid update stores hashed password cleanly & revokes other sessions (preserving current jti)
    saved_updates = {}
    revoked_calls = []

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr("app.blueprints.auth_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "update_user_by_id", lambda uid, upd, conn=None: saved_updates.update(upd) or stu)
    monkeypatch.setattr(
        session_repo,
        "revoke_active_sessions_for_user",
        lambda uid, except_jti=None, conn=None: revoked_calls.append((uid, except_jti)) or 1,
    )

    r_ok = tc.post("/api/auth/change-password", headers=headers, json={
        "currentPassword": "OldPass123",
        "newPassword": "NewPassword99",
        "confirmPassword": "NewPassword99",
    })
    assert r_ok.status_code == 200
    assert r_ok.get_json()["updated"] is True
    assert verify_password("NewPassword99", saved_updates["passwordHash"]) is True
    assert saved_updates["passwordHash"] != "NewPassword99"
    assert revoked_calls == [("stu_pw_01", "cur-jti-01")]


def test_achievements_certificate_locked_vs_unlocked():
    locked = build_achievements_summary(
        {"xp": 40, "streakDays": 1},
        solved_count=4,
        completed_lessons_count=2,
        submitted_assignments_count=0,
        projects_count=0,
        unlocked_cert=None,
    )
    assert locked["certificate"] is None
    assert locked["certificateUnlock"]["remaining"] == 6

    unlocked = build_achievements_summary(
        {"xp": 540, "streakDays": 5},
        solved_count=10,
        completed_lessons_count=12,
        submitted_assignments_count=2,
        projects_count=1,
        unlocked_cert={"certificateUuid": "SKC-CERT-2027-ABCD1234", "title": "10 Challenges Cert", "courseName": "Python"},
    )
    assert unlocked["certificate"]["certificateUuid"] == "SKC-CERT-2027-ABCD1234"
    assert unlocked["certificateUnlock"]["eligible"] is True
    assert unlocked["featuredAchievement"]["title"] == "Coding Streak"


def test_student_dashboard_html_shell_and_assets_served(client):
    tc, _ = client
    res = tc.get("/portfolio/SKS-0001-2026")
    assert res.status_code == 200
    html = res.get_data(as_text=True)
    assert 'data-shell="none"' in html
    assert 'id="pf-view-root"' in html
    assert "portfolio" in html.lower()

    js_res = tc.get("/assets/js/pages/portfolio-view.js")
    assert js_res.status_code == 200
    js = js_res.get_data(as_text=True)
    assert "computeAvatarInitials" in js
    assert "Upcoming Classes" not in js
    assert "Registration ID" in js
    assert "Enquiry ID" not in js
    assert "/api/auth/change-password" in js
    assert "/api/portfolio/" in js


def test_registration_and_official_id_format_generators(monkeypatch):
    from app.utils.student_helpers import (
        generate_next_official_student_id,
        generate_next_registration_id,
    )

    monkeypatch.setattr(
        user_repo,
        "list_student_ids_matching_pattern",
        lambda pat, conn=None: (
            [{"registrationId": "SK-00-009", "studentId": "SK-00-009", "officialStudentId": None}]
            if "SK-" in pat and "SKS-" not in pat
            else [{"registrationId": "SK-00-005", "studentId": "SKS-000-012", "officialStudentId": "SKS-000-012"}]
        ),
    )
    monkeypatch.setattr(
        user_repo,
        "exists_student_identifier",
        lambda cand, conn=None: cand == "SK-00-010",
    )

    assert generate_next_registration_id() == "SK-00-011"
    assert generate_next_official_student_id() == "SKS-000-013"


def test_admin_register_existing_user_assigns_sks_id_and_blocks_duplicates(client, monkeypatch):
    from app.blueprints import portal_bp

    tc, flask_app = client
    adm = {"id": "adm_reg_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)

    reg_user = {
        "id": "u_reg_01",
        "studentId": "SK-00-004",
        "registrationId": "SK-00-004",
        "officialStudentId": None,
        "isOfficialStudent": False,
        "name": "Kiran Patel",
        "email": "kiran@example.com",
        "role": "STUDENT",
        "status": "ACTIVE",
    }
    promoted_state = dict(reg_user)

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr(portal_bp, "transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: adm if uid == adm["id"] else (promoted_state if uid == reg_user["id"] else None))
    monkeypatch.setattr(
        curriculum_repo,
        "list_courses",
        lambda published_only=False, conn=None: [
            {"id": "c1", "slug": "full-stack-web-development", "title": "Full Stack Web Development", "isPublished": True}
        ],
    )
    monkeypatch.setattr(portal_bp, "generate_next_official_student_id", lambda conn=None: "SKS-000-001")
    monkeypatch.setattr(user_repo, "exists_phone", lambda ph, exclude_user_id=None, conn=None: False)

    def _upd(uid, upd, conn=None):
        promoted_state.update(upd)
        return dict(promoted_state)

    monkeypatch.setattr(user_repo, "update_user_by_id", _upd)
    monkeypatch.setattr(portal_bp, "ensure_companion_docs", lambda u, ex=None, conn=None: None)
    monkeypatch.setattr(portal_bp.portfolio_repo, "update_portfolio_and_profile_tx", lambda *a, **kw: None)
    monkeypatch.setattr(portal_bp.activity_repo, "create_activity", lambda **kw: None)
    monkeypatch.setattr(notification_repo, "create_notification", lambda **kw: None)
    monkeypatch.setattr(portal_bp, "load_full_user_by_id", lambda uid: {
        **promoted_state,
        "course": "Full Stack Web Development",
    })

    # Missing course must be rejected cleanly
    bad_course = tc.post("/api/auth/admin/students", headers=headers, json={"userId": reg_user["id"], "course": ""})
    assert bad_course.status_code == 400

    # Non-existent course must be rejected cleanly
    unknown_course = tc.post("/api/auth/admin/students", headers=headers, json={"userId": reg_user["id"], "course": "Fake Hardcoded Course"})
    assert unknown_course.status_code == 400

    # Valid Admin registration of existing registered user -> assigns SKS-000-001, preserves SK-00-004
    ok = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Full Stack Web Development",
        "batchTiming": "Evening",
    })
    assert ok.status_code == 201
    stu_out = ok.get_json()["student"]
    assert stu_out["registrationId"] == "SK-00-004"
    assert stu_out["officialStudentId"] == "SKS-000-001"
    assert stu_out["course"] == "Full Stack Web Development"
    assert stu_out["isOfficialStudent"] is True

    # Re-registering the same user as student must be rejected (409), never generating another SKS ID
    dup = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Full Stack Web Development",
    })
    assert dup.status_code == 409


def test_admin_course_catalog_validation_across_promote_create_and_patch(client, monkeypatch):
    from app.blueprints import portal_bp

    tc, flask_app = client
    adm = {"id": "adm_cat_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)

    published_course = {
        "id": "c_pub",
        "slug": "python-and-sql-pro",
        "title": "Python & SQL Pro",
        "isPublished": True,
    }
    unpublished_course = {
        "id": "c_draft",
        "slug": "beta-rust-track",
        "title": "Beta Rust Track",
        "isPublished": False,
    }
    catalog_holder = {"items": [published_course, unpublished_course]}

    monkeypatch.setattr(
        curriculum_repo,
        "list_courses",
        lambda published_only=False, conn=None: [
            c for c in catalog_holder["items"] if (not published_only or c.get("isPublished"))
        ],
    )

    reg_user = {
        "id": "aabbccddeeff001122334455",
        "studentId": "SK-00-021",
        "registrationId": "SK-00-021",
        "officialStudentId": None,
        "isOfficialStudent": False,
        "name": "Meera Joshi",
        "email": "meera@example.com",
        "role": "STUDENT",
        "status": "ACTIVE",
    }
    state_by_id = {adm["id"]: dict(adm), reg_user["id"]: dict(reg_user)}
    mutation_log = []

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr(portal_bp, "transaction", lambda: DummyTx())
    monkeypatch.setattr(user_repo, "find_by_id", lambda uid, conn=None: dict(state_by_id[uid]) if uid in state_by_id else None)
    monkeypatch.setattr(user_repo, "find_by_email", lambda em, conn=None: next((dict(u) for u in state_by_id.values() if u["email"] == em), None))
    monkeypatch.setattr(user_repo, "exists_phone", lambda *a, **kw: False)
    monkeypatch.setattr(user_repo, "find_profile_by_user_id", lambda uid, conn=None: {"course": state_by_id.get(uid, {}).get("_course")})
    monkeypatch.setattr(user_repo, "get_portfolio_by_user_id", lambda uid, conn=None: {"contactInfo": {}})
    monkeypatch.setattr(portal_bp, "generate_next_registration_id", lambda conn=None: "SK-00-099")
    monkeypatch.setattr(portal_bp, "generate_next_official_student_id", lambda conn=None: "SKS-000-099")
    def _companion_mock(u, ex=None, conn=None):
        mutation_log.append(("companion", u["id"], ex))
        if ex and "course" in ex and u["id"] in state_by_id:
            state_by_id[u["id"]]["_course"] = ex["course"]

    monkeypatch.setattr(portal_bp, "ensure_companion_docs", _companion_mock)
    monkeypatch.setattr(portal_bp.activity_repo, "create_activity", lambda **kw: mutation_log.append(("activity", kw)))
    monkeypatch.setattr(notification_repo, "create_notification", lambda **kw: mutation_log.append(("notif", kw)))

    def _create_user(fields, conn=None):
        new_u = {"id": "u_direct_created", **fields}
        state_by_id[new_u["id"]] = dict(new_u)
        mutation_log.append(("create_user", new_u["id"], fields["email"]))
        return dict(new_u)

    def _update_user(uid, upd, conn=None):
        mutation_log.append(("update_user", uid, dict(upd)))
        state_by_id[uid].update(upd)
        return dict(state_by_id[uid])

    def _upd_port_prof(uid, portfolio_updates=None, profile_updates=None, conn=None):
        mutation_log.append(("port_prof", uid, dict(profile_updates or {}), dict(portfolio_updates or {})))
        if profile_updates and "course" in profile_updates:
            state_by_id[uid]["_course"] = profile_updates["course"]

    monkeypatch.setattr(user_repo, "create_user", _create_user)
    monkeypatch.setattr(user_repo, "update_user_by_id", _update_user)
    monkeypatch.setattr(portal_bp.portfolio_repo, "update_portfolio_and_profile_tx", _upd_port_prof)
    monkeypatch.setattr(portal_bp, "load_full_user_by_id", lambda uid: {
        **state_by_id[uid],
        "course": state_by_id[uid].get("_course"),
    })

    # 1. Empty catalog rejects promotion AND direct creation with zero mutations
    catalog_holder["items"] = []
    r_empty_promote = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Full Stack Web Development",
    })
    assert r_empty_promote.status_code == 400
    assert mutation_log == []
    assert not state_by_id[reg_user["id"]]["isOfficialStudent"]

    r_empty_create = tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Direct Empty Cat",
        "email": "direct.empty@example.com",
        "password": "Password123",
        "course": "Any Random Course",
    })
    assert r_empty_create.status_code == 400
    assert mutation_log == []

    # 2. Catalog with published + unpublished courses: reject invalid and unpublished with zero partial updates
    catalog_holder["items"] = [published_course, unpublished_course]

    r_bad_promote = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Nonexistent Track",
    })
    assert r_bad_promote.status_code == 400
    assert mutation_log == []

    r_unpub_promote = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Beta Rust Track",
    })
    assert r_unpub_promote.status_code == 400
    assert "unpublished" in r_unpub_promote.get_json()["error"].lower()
    assert mutation_log == []

    r_unpub_create = tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Draft User",
        "email": "draft.user@example.com",
        "password": "Password123",
        "course": "beta-rust-track",
    })
    assert r_unpub_create.status_code == 400
    assert mutation_log == []

    # 3. Promote existing user via valid course SLUG -> canonical DB title stored, NO duplicate create_user
    r_slug_promote = tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "python-and-sql-pro",
        "batchTiming": "Morning",
    })
    assert r_slug_promote.status_code == 201
    promoted_stu = r_slug_promote.get_json()["student"]
    assert promoted_stu["course"] == "Python & SQL Pro"
    assert promoted_stu["registrationId"] == "SK-00-021"
    assert promoted_stu["officialStudentId"] == "SKS-000-099"
    assert not any(m[0] == "create_user" for m in mutation_log)

    # 4. Existing official student duplicate protection intact (by userId and by email)
    assert tc.post("/api/auth/admin/students", headers=headers, json={
        "userId": reg_user["id"],
        "course": "Python & SQL Pro",
    }).status_code == 409
    assert tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Meera Joshi",
        "email": "meera@example.com",
        "password": "Password123",
        "course": "Python & SQL Pro",
    }).status_code == 409

    # 5. Direct new student creation by Admin with case-insensitive title -> stores canonical title
    mutation_log.clear()
    catalog_holder["items"].append({
        "id": "c_pub2",
        "slug": "java-dsa-track",
        "title": "Java + DSA Track",
        "isPublished": True,
    })
    r_direct_ok = tc.post("/api/auth/admin/students", headers=headers, json={
        "name": "Neha Kulkarni",
        "email": "neha.direct@example.com",
        "password": "Password123",
        "course": "java + dsa track",
    })
    assert r_direct_ok.status_code == 201
    assert r_direct_ok.get_json()["student"]["course"] == "Java + DSA Track"

    # 6. Admin PATCH course update rejects invalid, unpublished, empty catalog, and blank course on official student with zero partial writes
    mutation_log.clear()
    r_patch_bad = tc.patch(f"/api/auth/admin/students/{reg_user['id']}", headers=headers, json={
        "name": "Should Not Save",
        "course": "Fake Course",
    })
    assert r_patch_bad.status_code == 400
    assert "course" in r_patch_bad.get_json()["error"].lower()
    assert mutation_log == []
    assert state_by_id[reg_user["id"]]["name"] == "Meera Joshi"

    r_patch_unpub = tc.patch(f"/api/auth/admin/students/{reg_user['id']}", headers=headers, json={
        "course": "beta-rust-track",
    })
    assert r_patch_unpub.status_code == 400
    assert "unpublished" in r_patch_unpub.get_json()["error"].lower()
    assert mutation_log == []

    r_patch_blank = tc.patch(f"/api/auth/admin/students/{reg_user['id']}", headers=headers, json={
        "course": "",
    })
    assert r_patch_blank.status_code == 400
    assert "course" in r_patch_blank.get_json()["error"].lower()
    assert mutation_log == []

    catalog_holder["items"] = []
    r_patch_empty_cat = tc.patch(f"/api/auth/admin/students/{reg_user['id']}", headers=headers, json={
        "course": "Python & SQL Pro",
    })
    assert r_patch_empty_cat.status_code == 400
    assert "published courses" in r_patch_empty_cat.get_json()["error"].lower()
    assert mutation_log == []

    # Valid PATCH via slug updates cleanly to canonical DB title
    catalog_holder["items"] = [published_course, {
        "id": "c_pub2",
        "slug": "java-dsa-track",
        "title": "Java + DSA Track",
        "isPublished": True,
    }]
    r_patch_ok = tc.patch(f"/api/auth/admin/students/{reg_user['id']}", headers=headers, json={
        "course": "java-dsa-track",
    })
    assert r_patch_ok.status_code == 200
    assert r_patch_ok.get_json()["student"]["course"] == "Java + DSA Track"


def test_courses_api_filtering_and_admin_dropdown_parity(client, monkeypatch):
    tc, flask_app = client
    adm = {"id": "adm_c_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)

    seed_calls = []
    sample = [
        {"id": "c1", "slug": "python-and-sql-pro", "title": "Python & SQL Pro", "isPublished": True},
        {"id": "c2", "slug": "hidden-draft", "title": "Hidden Draft", "isPublished": False},
    ]
    monkeypatch.setattr("app.blueprints.notes_bp.ensure_default_courses", lambda conn=None: seed_calls.append(1))
    monkeypatch.setattr(
        curriculum_repo,
        "list_courses",
        lambda published_only=False, conn=None: [c for c in sample if (not published_only or c.get("isPublished"))],
    )

    # Catalog non-empty -> does not invoke ensure_default_courses() unnecessarily
    r_all = tc.get("/api/notes/courses", headers=headers)
    assert r_all.status_code == 200
    assert len(r_all.get_json()["courses"]) == 2
    assert seed_calls == []

    r_pub = tc.get("/api/notes/courses?publishedOnly=true", headers=headers)
    assert r_pub.status_code == 200
    assert [c["title"] for c in r_pub.get_json()["courses"]] == ["Python & SQL Pro"]

    # Verify Admin JS dropdown helper filters unpublished courses consistently
    js_res = tc.get("/assets/js/pages/admin.js")
    assert js_res.status_code == 200
    js = js_res.get_data(as_text=True)
    assert "getPublishedCourses" in js
    assert "Boolean(c && c.isPublished)" in js


def test_ensure_course_seeded_prevents_duplicates_and_preserves_existing(monkeypatch):
    from app.utils.student_helpers import ensure_default_courses

    sql_calls = []

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr(user_repo, "transaction", lambda conn=None: DummyTx())
    # Pretend every default course already matches by slug or title
    monkeypatch.setattr(user_repo, "query_one", lambda sql, params=None, conn=None: {"id": "existing_c1"})
    monkeypatch.setattr(user_repo, "execute", lambda sql, params=None, conn=None: sql_calls.append(sql))

    ensure_default_courses()
    assert sql_calls == []


def test_admin_create_course_is_published_validation(client, monkeypatch):
    tc, flask_app = client
    adm = {"id": "adm_cr_1", "studentId": "AdminSK4679", "adminUserId": "AdminSK4679", "email": "skclassess1@gmail.com", "name": "Admin", "role": "ADMIN", "status": "ACTIVE"}
    headers = _auth_header(monkeypatch, flask_app, adm)

    created_calls = []

    def _fake_create_course(**kwargs):
        created_calls.append(kwargs)
        return {
            "id": f"c_{len(created_calls)}",
            "slug": kwargs["slug"],
            "title": kwargs["title"],
            "isPublished": kwargs["is_published"],
        }

    monkeypatch.setattr(curriculum_repo, "create_course", _fake_create_course)

    # 1. Omitted -> defaults to True
    r_omitted = tc.post("/api/notes/admin/courses", headers=headers, json={"title": "Course Omitted"})
    assert r_omitted.status_code == 201
    assert created_calls[-1]["is_published"] is True
    assert r_omitted.get_json()["course"]["isPublished"] is True

    # 2. Explicit JSON booleans true & false
    r_true = tc.post("/api/notes/admin/courses", headers=headers, json={"title": "Course True", "isPublished": True})
    assert r_true.status_code == 201
    assert created_calls[-1]["is_published"] is True
    assert r_true.get_json()["course"]["isPublished"] is True

    r_false = tc.post("/api/notes/admin/courses", headers=headers, json={"title": "Course False", "isPublished": False})
    assert r_false.status_code == 201
    assert created_calls[-1]["is_published"] is False
    assert r_false.get_json()["course"]["isPublished"] is False

    # 3. Invalid non-boolean values must return 400 without calling create_course
    before_invalid_count = len(created_calls)
    for bad_val in ("true", "false", "", 1, 0, 1.5, None, [], {}, ["true"]):
        r_bad = tc.post("/api/notes/admin/courses", headers=headers, json={
            "title": "Course Invalid",
            "isPublished": bad_val,
        })
        assert r_bad.status_code == 400, f"Expected 400 for isPublished={bad_val!r}, got {r_bad.status_code}"
        assert "boolean" in r_bad.get_json()["error"].lower()
    assert len(created_calls) == before_invalid_count
