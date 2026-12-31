"""Tests for homepage background backdrop, navbar Bell/Sign-In UI, and Global vs Local notification audience enforcement."""

import os
import sys

import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

os.environ.setdefault("FLASK_ENV", "development")
os.environ.setdefault("SESSION_SECRET", "notif-test-secret-minimum-32-characters")

from app import create_app
from app.repositories import activity_repo, notification_repo
from app.utils.ids import utc_now_naive


@pytest.fixture
def app_and_client(monkeypatch):
    monkeypatch.setenv("FLASK_ENV", "development")
    monkeypatch.setenv("SESSION_SECRET", "notif-test-secret-minimum-32-characters")
    monkeypatch.setenv("CORS_ORIGIN", "http://127.0.0.1:5000")
    monkeypatch.setenv("FRONTEND_URL", "http://127.0.0.1:5000")
    app = create_app()
    app.config["TESTING"] = True
    return app, app.test_client()


def test_homepage_background_and_navbar_shell_assets(app_and_client):
    _, client = app_and_client

    home_html = client.get("/").get_data(as_text=True)
    assert 'class="home-page"' in home_html
    assert 'class="home-bg-backdrop"' in home_html
    assert 'skBgRibbon1' in home_html
    assert 'skBgNodeGlow' in home_html
    # Existing homepage content preserved
    assert "Master Coding &amp; Software Engineering with" in home_html
    assert "397+" in home_html

    home_css = client.get("/assets/css/home.css").get_data(as_text=True)
    assert ".home-bg-backdrop" in home_css
    assert ".home-section > .section-head .section-title" in home_css

    shell_js = client.get("/assets/js/shell.js").get_data(as_text=True)
    assert "Sign In" in shell_js
    assert "sk-notif-toggle" in shell_js
    assert "WEBSITE_RECOMMENDATION" in shell_js
    assert "openCommandPalette" not in shell_js
    assert "sk-search-trigger" not in shell_js


def test_admin_announcement_global_vs_local_audience_and_bell_filtering(app_and_client, monkeypatch):
    _, client = app_and_client

    records = {}
    reads = set()
    seq = [0]

    current_actor = {"user": None}
    monkeypatch.setattr("app.utils.auth_middleware.verify_request_session", lambda: current_actor["user"])

    class DummyTx:
        def __enter__(self): return self
        def __exit__(self, *a): return False

    monkeypatch.setattr("app.blueprints.portal_bp.transaction", lambda: DummyTx())
    monkeypatch.setattr(activity_repo, "create_activity", lambda **kw: None)

    def fake_create_notif(**kw):
        seq[0] += 1
        nid = f"6b313fb74e064a12de8d{seq[0]:04x}"
        row = {
            "id": nid,
            "_id": nid,
            "recipientUserId": kw.get("recipient_user_id"),
            "recipientEmail": kw.get("recipient_email"),
            "audience": kw.get("audience"),
            "type": kw.get("notif_type"),
            "title": kw.get("title"),
            "message": kw.get("message"),
            "priority": kw.get("priority") or "NORMAL",
            "isActive": bool(kw.get("is_active", True)),
            "metadata": kw.get("metadata") or {},
            "readCount": 0,
            "createdAt": utc_now_naive(),
            "updatedAt": utc_now_naive(),
        }
        records[nid] = row
        return dict(row)

    def fake_find_dup(notif_type, audience, title, message, exclude_id=None, conn=None):
        for nid, r in records.items():
            if exclude_id and nid == exclude_id:
                continue
            if r["isActive"] and r["type"] == notif_type and r["audience"] == audience and r["title"].lower() == title.lower() and r["message"].lower() == message.lower():
                return dict(r)
        return None

    def _is_visible(r, user):
        if not r["isActive"] or r["type"] not in ("ANNOUNCEMENT", "WEBSITE_RECOMMENDATION"):
            return False
        if user["role"] == "ADMIN":
            return r["audience"] == "USER" and r["recipientUserId"] == user["userId"]
        if user.get("isOfficialStudent"):
            return r["audience"] in ("GLOBAL", "LOCAL_STUDENTS", "ALL_STUDENTS")
        return r["audience"] == "GLOBAL"

    def fake_visible(scope, limit=50):
        return [
            dict(r, isRead=(r["id"], scope["userId"]) in reads)
            for r in records.values()
            if _is_visible(r, scope)
        ]

    def fake_count_unread(scope):
        return sum(1 for r in records.values() if _is_visible(r, scope) and (r["id"], scope["userId"]) not in reads)

    def fake_mark_read(nid, scope):
        r = records.get(nid)
        if not r or not _is_visible(r, scope):
            return None
        reads.add((nid, scope["userId"]))
        return dict(r, isRead=True)

    def fake_list_ann(limit=100):
        return [
            dict(r, readCount=sum(1 for xid, _ in reads if xid == r["id"]))
            for r in records.values()
            if r["type"] in ("ANNOUNCEMENT", "WEBSITE_RECOMMENDATION")
        ]

    def fake_find_ann(nid, conn=None):
        r = records.get(nid)
        if not r or r["type"] not in ("ANNOUNCEMENT", "WEBSITE_RECOMMENDATION"):
            return None
        return dict(r, readCount=sum(1 for xid, _ in reads if xid == r["id"]))

    def fake_update_ann(nid, updates, conn=None):
        r = records.get(nid)
        if not r:
            return None
        r.update(updates)
        r["updatedAt"] = utc_now_naive()
        return dict(r)

    monkeypatch.setattr(notification_repo, "create_notification", fake_create_notif)
    monkeypatch.setattr(notification_repo, "find_duplicate_active_announcement", fake_find_dup)
    monkeypatch.setattr(notification_repo, "find_visible_notifications_for_user", fake_visible)
    monkeypatch.setattr(notification_repo, "count_unread_for_user", fake_count_unread)
    monkeypatch.setattr(notification_repo, "mark_notification_read_for_user", fake_mark_read)
    monkeypatch.setattr(notification_repo, "list_announcements", fake_list_ann)
    monkeypatch.setattr(notification_repo, "find_announcement_by_id", fake_find_ann)
    monkeypatch.setattr(notification_repo, "update_announcement_by_id", fake_update_ann)

    admin_user = {"userId": "adm1", "id": "adm1", "studentId": "AdminSK4679", "email": "skclassess1@gmail.com", "role": "ADMIN", "isOfficialStudent": False}
    general_user = {"userId": "gen1", "id": "gen1", "studentId": "S001", "email": "gen@example.com", "role": "STUDENT", "isOfficialStudent": False}
    sk_student = {"userId": "stu1", "id": "stu1", "studentId": "SKS-0001-2026", "email": "sk@example.com", "role": "STUDENT", "isOfficialStudent": True}
    new_user = {"userId": "new1", "id": "new1", "studentId": "S002", "email": "new@example.com", "role": "STUDENT", "isOfficialStudent": False}

    # Unrelated notification type (must NOT show in Bell)
    fake_create_notif(notif_type="ASSIGNMENT_PUBLISHED", title="Assignment 1", message="Solve it", audience="ALL_STUDENTS")

    # Non-admin blocked from Admin Announcement endpoints
    current_actor["user"] = general_user
    assert client.post("/api/auth/admin/announcements", json={"title": "Test", "message": "Hello world", "audience": "GLOBAL"}).status_code == 403
    assert client.get("/api/auth/admin/announcements").status_code == 403

    # Admin publishes GLOBAL Website Recommendation + LOCAL Student Announcement
    current_actor["user"] = admin_user
    r_glob = client.post("/api/auth/admin/announcements", json={
        "title": "New Python Track Live",
        "message": "Recommended study path inside Notes.",
        "audience": "GLOBAL",
        "type": "WEBSITE_RECOMMENDATION",
        "priority": "IMPORTANT",
    })
    assert r_glob.status_code == 201
    glob_id = r_glob.get_json()["announcement"]["id"]

    # Duplicate active announcement prevented
    r_dup = client.post("/api/auth/admin/announcements", json={
        "title": "New Python Track Live",
        "message": "Recommended study path inside Notes.",
        "audience": "GLOBAL",
        "type": "WEBSITE_RECOMMENDATION",
    })
    assert r_dup.status_code == 409

    r_loc = client.post("/api/auth/admin/announcements", json={
        "title": "Evening Batch Lab Timing",
        "message": "SK Classes Panvel lab starts at 6:00 PM.",
        "audience": "LOCAL_STUDENTS",
        "type": "ANNOUNCEMENT",
    })
    assert r_loc.status_code == 201
    loc_id = r_loc.get_json()["announcement"]["id"]

    # General registered user sees ONLY Global Recommendation (unreadCount=1), NOT Local or Assignment
    current_actor["user"] = general_user
    r_gen_list = client.get("/api/notifications")
    assert r_gen_list.status_code == 200
    gen_data = r_gen_list.get_json()
    assert gen_data["unreadCount"] == 1
    assert [n["id"] for n in gen_data["notifications"]] == [glob_id]
    assert gen_data["notifications"][0]["type"] == "WEBSITE_RECOMMENDATION"

    # General user CANNOT mark restricted Local announcement as read (404 enforced server-side)
    assert client.patch(f"/api/notifications/{loc_id}/read").status_code == 404

    # General user marks Global Recommendation read -> unread drops to 0
    r_gen_read = client.patch(f"/api/notifications/{glob_id}/read")
    assert r_gen_read.status_code == 200
    assert r_gen_read.get_json()["unreadCount"] == 0

    # Newly registered general user ALSO immediately sees currently active Global announcement as unread
    current_actor["user"] = new_user
    r_new_list = client.get("/api/notifications").get_json()
    assert r_new_list["unreadCount"] == 1
    assert [n["id"] for n in r_new_list["notifications"]] == [glob_id]

    # Official SK Classes Student sees BOTH active Global Recommendation and Local Student Announcement
    current_actor["user"] = sk_student
    r_sk_list = client.get("/api/notifications").get_json()
    assert r_sk_list["unreadCount"] == 2
    assert {n["id"] for n in r_sk_list["notifications"]} == {glob_id, loc_id}

    # Admin edits and deactivates Local announcement -> hidden from bell while preserved in Admin list
    current_actor["user"] = admin_user
    r_edit = client.patch(f"/api/auth/admin/announcements/{loc_id}", json={"isActive": False, "title": "Updated Batch Notice"})
    assert r_edit.status_code == 200
    assert r_edit.get_json()["announcement"]["isActive"] is False
    assert r_edit.get_json()["announcement"]["title"] == "Updated Batch Notice"

    current_actor["user"] = sk_student
    r_sk_after = client.get("/api/notifications").get_json()
    assert [n["id"] for n in r_sk_after["notifications"]] == [glob_id]

    current_actor["user"] = admin_user
    adm_list = client.get("/api/auth/admin/announcements").get_json()["announcements"]
    assert any(a["id"] == loc_id and a["isActive"] is False for a in adm_list)
