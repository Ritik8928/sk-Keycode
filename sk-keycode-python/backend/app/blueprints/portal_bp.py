"""Portfolio, projects, student directory, notifications, and admin management blueprint."""

import json
import re
import secrets
from datetime import timedelta
from typing import Any, Dict, List, Optional, Tuple
from flask import Blueprint, current_app, g, jsonify, request

from ..db import is_duplicate_entry_error, transaction
from ..repositories import (
    activity_repo,
    contact_enquiry_repo,
    curriculum_repo,
    dashboard_repo,
    notification_repo,
    portfolio_repo,
    progress_repo,
    session_repo,
    submission_repo,
    user_repo,
)
from ..utils.dashboard_helpers import (
    build_achievements_summary,
    build_course_progress,
    build_recent_activities,
    enrich_assignments_for_student,
    resolve_student_identity,
)
from ..utils.auth_middleware import (
    authenticate_token,
    hash_password,
    hash_reset_token,
    is_owner_or_admin,
    require_admin,
)
from ..utils.brevo_mailer import escape_html, mask_email, send_brevo_email
from ..utils.ids import is_valid_record_id, to_dt_or_none, to_iso_date_only, utc_now_naive
from ..utils.rate_limit import SlidingWindowLimiter
from ..utils.notification_helpers import (
    build_notification_filter_for_user,
    create_announcement_notification,
    normalize_announcement_audience,
    normalize_announcement_type,
    serialize_notification,
)
from ..utils.student_helpers import (
    build_composed_user,
    ensure_companion_docs,
    generate_next_official_student_id,
    generate_next_registration_id,
    load_full_user_by_id,
)
from .auth_bp import normalize_phone, split_name_parts, validate_register_payload

portal_bp = Blueprint("portal", __name__)

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _compose_users_batch(users: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not users:
        return []
    bundles = user_repo.load_users_related_batch(users)
    return [
        c
        for b in bundles
        if (
            c := build_composed_user(
                b["user"], b["profile"], b["portfolio"], b["projects"], b["progress"], b["admission"]
            )
        )
        is not None
    ]


def _normalize_enquiry_status_for_dashboard(status: Any) -> str:
    value = str(status or "").strip().upper()
    if value == "NEW":
        return "PENDING"
    if value == "CONTACTED":
        return "IN_PROGRESS"
    if value in ("CONVERTED", "CLOSED"):
        return "RESOLVED"
    if value in ("PENDING", "IN_PROGRESS", "RESOLVED"):
        return value
    return "PENDING"


def _handle_update_own_portfolio():
    d = request.get_json(silent=True) or {}
    target_user_id = g.current_user["userId"]
    user_doc = user_repo.find_by_id(target_user_id)
    if not user_doc:
        return jsonify({"error": "User not found"}), 404
    ensure_companion_docs(user_doc)

    portfolio_updates: Dict[str, Any] = {}
    profile_updates: Dict[str, Any] = {}

    if "profilePhoto" in d and d["profilePhoto"] is not None:
        photo = str(d["profilePhoto"])
        if len(photo) > 600000:
            return jsonify({"error": "Profile photo exceeds size limit"}), 400
        portfolio_updates["profilePhoto"] = photo.strip()
    if "headline" in d and d["headline"] is not None:
        portfolio_updates["headline"] = str(d["headline"]).strip()[:180]
    if "portfolioDescription" in d or "bio" in d:
        raw_desc = d.get("portfolioDescription") if d.get("portfolioDescription") is not None else d.get("bio")
        portfolio_updates["portfolioDescription"] = str(raw_desc or "").strip()[:2000]
    if isinstance(d.get("skills"), list):
        portfolio_updates["skills"] = [str(s).strip()[:60] for s in d["skills"][:30] if str(s).strip()]
    if isinstance(d.get("programmingLanguages"), list):
        portfolio_updates["programmingLanguages"] = [
            str(s).strip()[:60] for s in d["programmingLanguages"][:30] if str(s).strip()
        ]
    if isinstance(d.get("certificates"), list):
        portfolio_updates["certificates"] = d["certificates"][:25]
    if isinstance(d.get("educationDetails"), list):
        portfolio_updates["educationDetails"] = d["educationDetails"][:15]

    if "phone" in d:
        raw_phone = str(d.get("phone") or "").strip()
        next_phone = normalize_phone(raw_phone)
        if raw_phone and (not next_phone or not (10 <= len(next_phone) <= 15)):
            return jsonify({"error": "Please enter a valid 10-digit mobile number"}), 400
        if next_phone and user_repo.exists_phone(next_phone, exclude_user_id=user_doc["id"]):
            return jsonify({"error": "Another student account already uses this mobile number"}), 409
        portfolio_updates["phone"] = next_phone or ""
        profile_updates["phone"] = next_phone or None

    if "whatsapp" in d:
        raw_wa = str(d.get("whatsapp") or "").strip()
        next_wa = normalize_phone(raw_wa) or raw_wa
        portfolio_updates["whatsapp"] = next_wa
        profile_updates["whatsapp"] = next_wa or None

    if "city" in d:
        next_city = str(d.get("city") or "").strip()
        portfolio_updates["city"] = next_city
        profile_updates["city"] = next_city or None

    if "state" in d:
        next_state = str(d.get("state") or "").strip()
        portfolio_updates["state"] = next_state
        profile_updates["state"] = next_state or None

    for key in ("githubUrl", "linkedinUrl", "websiteUrl"):
        if key in d:
            portfolio_updates[key] = str(d.get(key) or "").strip()[:300]

    if portfolio_updates or profile_updates:
        with transaction() as conn:
            portfolio_repo.update_portfolio_and_profile_tx(
                user_doc["id"],
                portfolio_updates=portfolio_updates,
                profile_updates=profile_updates,
                conn=conn,
            )
            activity_repo.create_activity(
                activity_type="STUDENT_DETAILS_UPDATED",
                description=f"{user_doc['name']} updated their profile details",
                related_record_id=user_doc["id"],
                actor_user_id=g.current_user["userId"],
                actor_role=g.current_user["role"],
                conn=conn,
            )

    full_user = load_full_user_by_id(user_doc["id"])
    return jsonify({"user": full_user, "portfolio": full_user})


@portal_bp.put("/api/auth/profile")
@authenticate_token
def update_auth_profile():
    return _handle_update_own_portfolio()


@portal_bp.route("/api/portfolio/me", methods=["GET", "PUT", "PATCH"])
@authenticate_token
def handle_portfolio_me():
    if request.method in ("PUT", "PATCH"):
        return _handle_update_own_portfolio()
    portfolio = load_full_user_by_id(g.current_user["userId"])
    if not portfolio:
        return jsonify({"error": "Portfolio not found"}), 404
    return jsonify({"portfolio": portfolio})


@portal_bp.route("/api/auth/projects", methods=["GET", "POST"])
@authenticate_token
def handle_projects():
    req_user = g.current_user
    if request.method == "GET":
        target_uid = (
            str(request.args.get("userId"))
            if req_user["role"] == "ADMIN" and request.args.get("userId")
            else req_user["userId"]
        )
        return jsonify({"projects": portfolio_repo.list_projects_by_user_id(target_uid)})

    body = request.get_json(silent=True) or {}
    target_uid = (
        str(body["userId"])
        if req_user["role"] == "ADMIN" and body.get("userId")
        else req_user["userId"]
    )
    title = str(body.get("title") or "").strip()
    description = str(body.get("description") or "").strip()
    tech_stack = str(body.get("techStack") or "").strip()

    if len(title) < 2 or len(title) > 120:
        return jsonify({"error": "Project title is required"}), 400
    if len(description) < 8 or len(description) > 1200:
        return jsonify({"error": "Description must be at least 8 characters"}), 400
    if len(tech_stack) < 2 or len(tech_stack) > 250:
        return jsonify({"error": "Tech stack is required"}), 400

    portfolio = user_repo.get_portfolio_by_user_id(target_uid)
    created = portfolio_repo.create_project(
        user_id=target_uid,
        portfolio_id=(portfolio or {}).get("id"),
        title=title,
        description=description,
        tech_stack=tech_stack,
        repo_url=str(body.get("repoUrl") or "").strip() or None,
        live_url=str(body.get("liveUrl") or "").strip() or None,
    )
    return jsonify({"project": created}), 201


@portal_bp.route("/api/auth/projects/<project_id>", methods=["PATCH", "DELETE"])
@authenticate_token
def handle_project_by_id(project_id: str):
    if not is_valid_record_id(project_id):
        return jsonify({"error": "Invalid project ID"}), 400
    existing = portfolio_repo.find_project_by_id(project_id)
    if not existing:
        return jsonify({"error": "Project not found"}), 404
    if existing["userId"] != g.current_user["userId"] and g.current_user["role"] != "ADMIN":
        return jsonify({"error": "Forbidden: You can only modify your own projects."}), 403

    if request.method == "DELETE":
        portfolio_repo.delete_project_by_id(existing["id"])
        return jsonify({"deleted": True})

    body = request.get_json(silent=True) or {}
    updates: Dict[str, Any] = {}
    if "title" in body and body["title"] is not None:
        t = str(body["title"]).strip()
        if len(t) < 2:
            return jsonify({"error": "Project title is required"}), 400
        updates["title"] = t
    if "description" in body and body["description"] is not None:
        desc = str(body["description"]).strip()
        if len(desc) < 8:
            return jsonify({"error": "Description must be at least 8 characters"}), 400
        updates["description"] = desc
    if "techStack" in body and body["techStack"] is not None:
        ts = str(body["techStack"]).strip()
        if len(ts) < 2:
            return jsonify({"error": "Tech stack is required"}), 400
        updates["techStack"] = ts
    if "repoUrl" in body:
        updates["repoUrl"] = str(body.get("repoUrl") or "").strip() or None
    if "liveUrl" in body:
        updates["liveUrl"] = str(body.get("liveUrl") or "").strip() or None

    updated = portfolio_repo.update_project_by_id(existing["id"], updates)
    return jsonify({"project": updated})


@portal_bp.get("/api/students/directory")
@authenticate_token
@require_admin
def student_directory():
    users = dashboard_repo.list_official_students()
    return jsonify({"students": _compose_users_batch(users)})


@portal_bp.get("/api/portfolio/<student_id>")
@authenticate_token
def get_student_portfolio(student_id: str):
    key = student_id.strip()
    user = user_repo.find_by_id(key) if is_valid_record_id(key) else None
    if not user:
        user = user_repo.find_by_any_student_id(key)
    if not user:
        return jsonify({"error": "Student portfolio not found"}), 404

    req_user = g.current_user
    if not (
        is_owner_or_admin(req_user, user["id"])
        or is_owner_or_admin(req_user, user.get("studentId"))
        or is_owner_or_admin(req_user, user.get("registrationId"))
        or is_owner_or_admin(req_user, user.get("officialStudentId"))
    ):
        return jsonify(
            {"error": "Access denied: A student portfolio can only be viewed by its owner or SK Classes Admin."}
        ), 403

    return jsonify({"portfolio": load_full_user_by_id(user["id"])})


@portal_bp.get("/api/portfolio/<student_id>/dashboard")
@authenticate_token
def get_student_dashboard(student_id: str):
    from .progress_bp import _ensure_challenge_certificate_if_eligible, _format_progress_response

    key = student_id.strip()
    user = user_repo.find_by_id(key) if is_valid_record_id(key) else None
    if not user:
        user = user_repo.find_by_any_student_id(key)
    if not user:
        return jsonify({"error": "Student account not found"}), 404

    req_user = g.current_user
    if not (
        is_owner_or_admin(req_user, user["id"])
        or is_owner_or_admin(req_user, user.get("studentId"))
        or is_owner_or_admin(req_user, user.get("registrationId"))
        or is_owner_or_admin(req_user, user.get("officialStudentId"))
    ):
        return jsonify(
            {"error": "Access denied: Student dashboard is private to its owner or SK Classes Admin."}
        ), 403

    full_user = load_full_user_by_id(user["id"])
    if not full_user:
        return jsonify({"error": "Failed to load student profile"}), 404

    enquiry_doc = contact_enquiry_repo.find_latest_enquiry_for_user(user["id"], user.get("email"))
    identity = resolve_student_identity(user, full_user, enquiry_doc)

    prog_bundle = progress_repo.load_progress_bundle(user["id"]) or {
        "userId": user["id"],
        "streakDays": 1,
        "lastActiveDate": progress_repo.today_str(),
        "totalSolved": 0,
        "totalNotesRead": 0,
        "xp": 0,
        "completedLessons": [],
        "solvedProblems": [],
        "activities": [],
    }
    cert_state = _ensure_challenge_certificate_if_eligible(user["id"], prog_bundle)
    formatted_progress = _format_progress_response(prog_bundle, cert_state["certificate"])

    subjects_summary = curriculum_repo.list_subjects_with_topics_summary()
    course_progress = build_course_progress(
        full_user, subjects_summary, formatted_progress.get("completedTopics") or []
    )

    raw_assignments = curriculum_repo.list_assignments(include_all=False)
    latest_subs = submission_repo.find_latest_submissions_by_user_grouped(user["id"])
    assignments = enrich_assignments_for_student(raw_assignments, latest_subs)

    certs_list = full_user.get("certificates") or []
    sk_cert = next(
        (c for c in certs_list if str(c.get("certificateUuid") or "").startswith("SKC-CERT-")),
        None,
    ) or cert_state.get("certificate")

    recent_activities = build_recent_activities(
        user,
        formatted_progress.get("activities") or [],
        assignments,
        certs_list,
        streak_days=int((formatted_progress.get("stats") or {}).get("streakDays") or 1),
    )

    solved_count = max(
        int((formatted_progress.get("stats") or {}).get("totalSolved") or 0),
        int(cert_state.get("solvedCount") or 0),
    )
    completed_lessons_count = len(formatted_progress.get("completedTopics") or [])
    submitted_assignments_count = sum(1 for a in assignments if a.get("mySubmission"))

    achievements = build_achievements_summary(
        formatted_progress.get("stats") or {},
        solved_count=solved_count,
        completed_lessons_count=completed_lessons_count,
        submitted_assignments_count=submitted_assignments_count,
        projects_count=len(full_user.get("projects") or []),
        unlocked_cert=sk_cert,
    )

    scope = (
        build_notification_filter_for_user(req_user)
        if req_user.get("userId") == user["id"]
        else build_notification_filter_for_user(
            {
                "userId": user["id"],
                "email": user.get("email"),
                "role": user.get("role") or "STUDENT",
                "isOfficialStudent": bool(user.get("isOfficialStudent")),
            }
        )
    )
    notif_docs = notification_repo.find_visible_notifications_for_user(scope, limit=30)
    notifications = [serialize_notification(doc) for doc in notif_docs]
    unread_count = notification_repo.count_unread_for_user(scope)

    return jsonify(
        {
            "portfolio": full_user,
            "identity": identity,
            "progress": formatted_progress,
            "courseProgress": course_progress,
            "announcements": notifications,
            "unreadCount": unread_count,
            "assignments": assignments,
            "recentActivities": recent_activities,
            "achievements": achievements,
        }
    )


@portal_bp.get("/api/notifications")
@authenticate_token
def list_notifications():
    scope = build_notification_filter_for_user(g.current_user)
    docs = notification_repo.find_visible_notifications_for_user(scope, limit=50)
    notifications = [serialize_notification(doc) for doc in docs]
    unread_count = notification_repo.count_unread_for_user(scope)
    return jsonify({"notifications": notifications, "unreadCount": unread_count})


@portal_bp.patch("/api/notifications/<notification_id>/read")
@authenticate_token
def mark_notification_read(notification_id: str):
    if not is_valid_record_id(notification_id):
        return jsonify({"error": "Invalid notification ID"}), 400
    scope = build_notification_filter_for_user(g.current_user)
    updated = notification_repo.mark_notification_read_for_user(notification_id, scope)
    if not updated:
        return jsonify({"error": "Notification not found"}), 404
    unread_count = notification_repo.count_unread_for_user(scope)
    return jsonify({"notification": serialize_notification(updated), "unreadCount": unread_count})


@portal_bp.post("/api/notifications/read-all")
@authenticate_token
def mark_all_notifications_read():
    scope = build_notification_filter_for_user(g.current_user)
    notification_repo.mark_all_notifications_read_for_user(scope)
    return jsonify({"markedAll": True, "unreadCount": 0})


@portal_bp.get("/api/auth/admin/registrations")
@authenticate_token
@require_admin
def admin_registrations():
    q = str(request.args.get("q") or "").strip()[:100]
    status = str(request.args.get("status") or "").strip().upper()
    date_from = str(request.args.get("dateFrom") or "").strip()
    date_to = str(request.args.get("dateTo") or "").strip()
    if status and status not in ("ACTIVE", "INACTIVE", "SUSPENDED"):
        return jsonify({"error": "Invalid account status"}), 400

    try:
        users = dashboard_repo.list_self_registered_students(
            status=status, date_from=date_from, date_to=date_to, q=q
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    composed = _compose_users_batch(users)
    registrations = [
        {
            **st,
            "registrationId": st.get("registrationId") or st["studentId"],
            "registeredAt": st.get("createdAt"),
        }
        for st in composed
    ]
    return jsonify({"registrations": registrations})


@portal_bp.get("/api/auth/admin/dashboard")
@authenticate_token
@require_admin
def admin_dashboard():
    dash = dashboard_repo.get_admin_dashboard_data()
    c = dash["counts"]
    total_enq = c["totalJoinUs"] + c["totalContactEnquiries"]
    pending_enq = c["pendingJoinUs"] + c["pendingContactEnquiries"]
    resolved_enq = c["approvedJoinUs"] + c["rejectedJoinUs"] + c["resolvedContactEnquiries"]

    return jsonify(
        {
            "metrics": {
                "totalRegistrations": c["totalRegistrations"],
                "officialStudents": c["officialStudents"],
                "activeStudents": c["activeStudents"],
                "totalEnquiries": total_enq,
                "pendingEnquiries": pending_enq,
                "inProgressEnquiries": c["inProgressContactEnquiries"],
                "resolvedEnquiries": resolved_enq,
                "newEnquiries": pending_enq,
                "convertedEnquiries": resolved_enq,
                "totalJoinUs": c["totalJoinUs"],
                "pendingJoinUs": c["pendingJoinUs"],
                "approvedJoinUs": c["approvedJoinUs"],
                "rejectedJoinUs": c["rejectedJoinUs"],
            },
            "enquiryStats": {
                "pending": pending_enq,
                "approved": c["approvedJoinUs"],
                "rejected": c["rejectedJoinUs"],
                "inProgress": c["inProgressContactEnquiries"],
                "resolved": c["resolvedContactEnquiries"],
            },
            "monthly": dash["monthly"],
            "recentRegistrations": dash["recentRegistrations"],
            "recentEnquiries": [
                {**enq, "status": _normalize_enquiry_status_for_dashboard(enq.get("status"))}
                for enq in dash["recentEnquiriesRaw"]
            ],
            "recentAdmissions": dash["recentAdmissionsRaw"],
        }
    )


def _serialize_admin_announcement(doc: Dict[str, Any]) -> Dict[str, Any]:
    raw_aud = str(doc.get("audience") or "LOCAL_STUDENTS").upper()
    norm_aud = "GLOBAL" if raw_aud == "GLOBAL" else "LOCAL_STUDENTS"
    return {
        "id": doc["id"],
        "title": doc["title"],
        "message": doc["message"],
        "type": doc.get("type") or "ANNOUNCEMENT",
        "audience": norm_aud,
        "priority": doc.get("priority") or "NORMAL",
        "isActive": bool(doc.get("isActive", True)),
        "readCount": int(doc.get("readCount") or 0),
        "createdAt": doc["createdAt"],
        "updatedAt": doc.get("updatedAt") or doc["createdAt"],
    }


@portal_bp.route("/api/auth/admin/announcements", methods=["GET", "POST"])
@authenticate_token
@require_admin
def handle_admin_announcements():
    if request.method == "GET":
        docs = notification_repo.list_announcements(limit=100)
        return jsonify({"announcements": [_serialize_admin_announcement(d) for d in docs]})

    body = request.get_json(silent=True) or {}
    title = str(body.get("title") or "").strip()
    message = str(body.get("message") or "").strip()
    priority = str(body.get("priority") or "NORMAL").strip().upper()
    audience = normalize_announcement_audience(body.get("audience") or "GLOBAL")
    notif_type = normalize_announcement_type(body.get("type") or "ANNOUNCEMENT")
    is_active = True if body.get("isActive") is None else bool(body.get("isActive"))

    if len(title) < 3 or len(title) > 255:
        return jsonify({"error": "Announcement title must be between 3 and 255 characters"}), 400
    if len(message) < 5:
        return jsonify({"error": "Announcement message must be at least 5 characters"}), 400
    if not audience:
        return jsonify({"error": "Please select a valid audience: Global or Local (SK Classes Students Only)"}), 400
    if not notif_type:
        return jsonify({"error": "Notification type must be ANNOUNCEMENT or WEBSITE_RECOMMENDATION"}), 400

    valid_priority = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    if is_active and notification_repo.find_duplicate_active_announcement(notif_type, audience, title, message):
        return jsonify(
            {"error": "An identical active notification already exists for this audience."}
        ), 409

    with transaction() as conn:
        created = create_announcement_notification(
            title=title,
            message=message,
            priority=valid_priority,
            audience=audience,
            notif_type=notif_type,
            is_active=is_active,
            admin_user_id=g.current_user["userId"],
            conn=conn,
        )
        activity_repo.create_activity(
            activity_type="ANNOUNCEMENT_PUBLISHED",
            description=f"Admin published {notif_type} ({audience}): {created['title']}",
            related_record_id=created["id"],
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
            conn=conn,
        )
    return jsonify({"announcement": _serialize_admin_announcement(created)}), 201


@portal_bp.patch("/api/auth/admin/announcements/<ann_id>")
@authenticate_token
@require_admin
def update_admin_announcement(ann_id: str):
    if not is_valid_record_id(ann_id):
        return jsonify({"error": "Invalid announcement ID"}), 400
    existing = notification_repo.find_announcement_by_id(ann_id)
    if not existing:
        return jsonify({"error": "Announcement not found"}), 404

    body = request.get_json(silent=True) or {}
    updates: Dict[str, Any] = {}
    if "title" in body:
        t = str(body.get("title") or "").strip()
        if len(t) < 3 or len(t) > 255:
            return jsonify({"error": "Announcement title must be between 3 and 255 characters"}), 400
        updates["title"] = t
    if "message" in body:
        m = str(body.get("message") or "").strip()
        if len(m) < 5:
            return jsonify({"error": "Announcement message must be at least 5 characters"}), 400
        updates["message"] = m
    if "audience" in body:
        aud = normalize_announcement_audience(body.get("audience"))
        if not aud:
            return jsonify({"error": "Invalid audience scope"}), 400
        updates["audience"] = aud
    if "type" in body:
        nt = normalize_announcement_type(body.get("type"))
        if not nt:
            return jsonify({"error": "Invalid notification type"}), 400
        updates["type"] = nt
    if "priority" in body:
        pri = str(body.get("priority") or "").strip().upper()
        if pri in ("NORMAL", "IMPORTANT", "URGENT"):
            updates["priority"] = pri
    if "isActive" in body:
        updates["isActive"] = bool(body.get("isActive"))

    next_title = updates.get("title", existing["title"])
    next_msg = updates.get("message", existing["message"])
    next_aud = updates.get("audience", existing.get("audience") or "LOCAL_STUDENTS")
    next_type = updates.get("type", existing.get("type") or "ANNOUNCEMENT")
    next_pri = updates.get("priority", existing.get("priority") or "NORMAL")
    next_active = updates.get("isActive", existing.get("isActive", True))

    if next_active and notification_repo.find_duplicate_active_announcement(
        next_type, next_aud, next_title, next_msg, exclude_id=ann_id
    ):
        return jsonify({"error": "Another active notification with identical content already exists for this audience."}), 409

    updates["metadata"] = {
        **(existing.get("metadata") or {}),
        "category": (
            "Website Recommendation"
            if next_type == "WEBSITE_RECOMMENDATION"
            else ("Important Update" if next_pri in ("URGENT", "IMPORTANT") else "Announcement")
        ),
        "audienceScope": next_aud,
        "kind": next_type,
    }

    with transaction() as conn:
        updated = notification_repo.update_announcement_by_id(ann_id, updates, conn=conn)
        activity_repo.create_activity(
            activity_type="ADMIN_ACTION",
            description=f"Admin updated announcement {next_title} (active={next_active}, audience={next_aud}, type={next_type})",
            related_record_id=ann_id,
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
            conn=conn,
        )
    return jsonify({"announcement": _serialize_admin_announcement(updated or existing)})


@portal_bp.delete("/api/auth/admin/announcements/<ann_id>")
@authenticate_token
@require_admin
def delete_admin_announcement(ann_id: str):
    if not is_valid_record_id(ann_id):
        return jsonify({"error": "Invalid announcement ID"}), 400
    deleted = notification_repo.delete_announcement_by_id(ann_id)
    if not deleted:
        return jsonify({"error": "Announcement not found"}), 404
    return jsonify({"deleted": True})


@portal_bp.get("/api/auth/admin/activities")
@authenticate_token
@require_admin
def admin_activities():
    try:
        parsed = int(str(request.args.get("limit") or "12"))
        limit = min(max(parsed, 1), 100)
    except ValueError:
        limit = 12
    return jsonify({"activities": activity_repo.list_recent_activities(limit=limit)})


def _resolve_valid_course(raw_course: Any, *, required: bool = True) -> Tuple[Optional[str], Optional[str]]:
    cleaned = str(raw_course or "").strip()
    if not cleaned:
        if required:
            return None, "Please select a published course from the catalog."
        return None, None

    catalog = curriculum_repo.list_courses()
    if not catalog:
        return None, "No published courses are available in the catalog. Please create and publish a course first."

    lowered = cleaned.lower()
    published_courses = [c for c in catalog if bool(c.get("isPublished"))]
    for course_doc in published_courses:
        title = str(course_doc.get("title") or "").strip()
        slug = str(course_doc.get("slug") or "").strip().lower()
        if title and (title.lower() == lowered or (slug and slug == lowered)):
            return title, None

    for course_doc in catalog:
        if bool(course_doc.get("isPublished")):
            continue
        title = str(course_doc.get("title") or "").strip()
        slug = str(course_doc.get("slug") or "").strip().lower()
        if (title and title.lower() == lowered) or (slug and slug == lowered):
            label = title or slug or cleaned
            return None, f"Selected course '{label}' is currently unpublished and cannot be assigned."

    if not published_courses:
        return None, "No published courses are available in the catalog. Please publish a course first."

    return None, "Selected course was not found in the active published SK Classes courses catalog."


def _promote_existing_registration(
    existing: Dict[str, Any], d: Dict[str, Any], *, chosen_course: Optional[str] = None
):
    if existing.get("isOfficialStudent") or existing.get("officialStudentId"):
        return jsonify({"error": "This user is already registered as an official student."}), 409

    final_course, course_err = _resolve_valid_course(
        chosen_course if chosen_course is not None else d.get("course"), required=True
    )
    if course_err or not final_course:
        return jsonify({"error": course_err or "Please select a published course from the catalog."}), 400

    raw_phone = str(d.get("phone") or "").strip()
    norm_phone = normalize_phone(raw_phone)
    if raw_phone and (not norm_phone or not (10 <= len(norm_phone) <= 15)):
        return jsonify({"error": "Please enter a valid 10-digit mobile number"}), 400
    if norm_phone and user_repo.exists_phone(norm_phone, exclude_user_id=existing["id"]):
        return jsonify({"error": "Another student account already uses this mobile number"}), 409

    batch_timing = d.get("batchTiming") or "Evening"
    app_id_clean = str(d.get("applicationId") or "").strip().upper() or None
    target_name = str(d.get("name") or existing["name"]).strip() or existing["name"]
    first_name, middle_name, last_name = split_name_parts(target_name, d)

    for attempt in range(5):
        try:
            with transaction() as conn:
                reg_id = existing.get("registrationId") or generate_next_registration_id(conn=conn)
                official_id = generate_next_official_student_id(conn=conn)
                updated_user = user_repo.update_user_by_id(
                    existing["id"],
                    {
                        "registrationId": reg_id,
                        "officialStudentId": official_id,
                        "studentId": official_id,
                        "isOfficialStudent": True,
                        "officialRegisteredAt": utc_now_naive(),
                        "name": target_name,
                        "firstName": existing.get("firstName") or first_name,
                        "middleName": existing.get("middleName") or middle_name,
                        "lastName": existing.get("lastName") or last_name,
                    },
                    conn=conn,
                )
                ensure_companion_docs(
                    updated_user,
                    {
                        "registrationId": reg_id,
                        "officialStudentId": official_id,
                        "applicationId": app_id_clean,
                        "course": final_course,
                        "batchTiming": batch_timing,
                        "city": d.get("city") or None,
                        "phone": norm_phone,
                    },
                    conn=conn,
                )
                prof_upd: Dict[str, Any] = {
                    "studentId": official_id,
                    "registrationId": reg_id,
                    "officialStudentId": official_id,
                    "course": final_course,
                    "batchTiming": batch_timing,
                }
                if app_id_clean:
                    prof_upd["applicationId"] = app_id_clean
                port_upd: Dict[str, Any] = {
                    "studentId": official_id,
                    "studentName": updated_user["name"],
                }
                if d.get("city"):
                    clean_city = str(d["city"]).strip()
                    prof_upd["city"] = clean_city
                    port_upd["city"] = clean_city
                if norm_phone:
                    prof_upd["phone"] = norm_phone
                    prof_upd["whatsapp"] = norm_phone
                    port_upd["phone"] = norm_phone

                portfolio_repo.update_portfolio_and_profile_tx(
                    existing["id"], portfolio_updates=port_upd, profile_updates=prof_upd, conn=conn
                )
                activity_repo.create_activity(
                    activity_type="STUDENT_REGISTERED",
                    description=f"{updated_user['name']} was officially registered in SK Classes ({official_id})",
                    related_record_id=updated_user["id"],
                    actor_user_id=g.current_user["userId"],
                    actor_role=g.current_user["role"],
                    conn=conn,
                )
                notification_repo.create_notification(
                    recipient_user_id=updated_user["id"],
                    recipient_email=updated_user["email"],
                    audience="USER",
                    notif_type="ANNOUNCEMENT",
                    title=f"Official SK Classes Student ID Assigned ({official_id})",
                    message=(
                        f"Welcome {updated_user['name']}! You have been officially registered by SK Classes Admin for "
                        f"{final_course} ({batch_timing} Batch). Your Student ID is {official_id}."
                    ),
                    priority="IMPORTANT",
                    metadata={
                        "officialStudentId": official_id,
                        "registrationId": reg_id,
                        "course": final_course,
                        "batchTiming": batch_timing,
                    },
                    created_by=g.current_user["userId"],
                    conn=conn,
                )
            break
        except Exception as exc:
            if is_duplicate_entry_error(exc) and attempt < 4:
                continue
            raise

    return jsonify({"student": load_full_user_by_id(existing["id"]), "promotedFromRegistration": True}), 201


@portal_bp.route("/api/auth/admin/students", methods=["GET", "POST"])
@authenticate_token
@require_admin
def handle_admin_students():
    if request.method == "GET":
        q = str(request.args.get("q") or "").strip().lower()
        scope = str(request.args.get("scope") or "official").strip().lower()
        users = dashboard_repo.list_all_users() if scope == "all" else dashboard_repo.list_official_students()
        composed = _compose_users_batch(users)
        if q:
            composed = [
                u
                for u in composed
                if (
                    q in u["name"].lower()
                    or q in u["email"].lower()
                    or q in u["studentId"].lower()
                    or q in (u.get("officialStudentId") or "").lower()
                    or q in (u.get("registrationId") or "").lower()
                    or q in (u.get("applicationId") or "").lower()
                    or q in (u.get("course") or "").lower()
                )
            ]
        return jsonify({"students": composed})

    body = request.get_json(silent=True) or {}
    target_user_id = str(body.get("userId") or "").strip()
    if target_user_id:
        existing = user_repo.find_by_id(target_user_id)
        if not existing:
            return jsonify({"error": "Selected registered user not found."}), 404
        if existing["role"] == "ADMIN":
            return jsonify({"error": "Administrator accounts cannot be registered as students."}), 403
        if existing.get("isOfficialStudent") or existing.get("officialStudentId"):
            return jsonify({"error": "This user is already registered as an official student."}), 409
        valid_course, course_err = _resolve_valid_course(body.get("course"), required=True)
        if course_err or not valid_course:
            return jsonify({"error": course_err or "Please select a valid course."}), 400
        return _promote_existing_registration(existing, body, chosen_course=valid_course)

    d, err_msg = validate_register_payload(body, require_public_fields=False)
    if err_msg or not d:
        return jsonify({"error": err_msg or "Invalid student data"}), 400

    existing = user_repo.find_by_email(d["email"])
    if existing:
        if existing["role"] == "ADMIN" or existing.get("isOfficialStudent") or existing.get("officialStudentId"):
            return jsonify(
                {"error": "An official student or admin account with this email already exists"}
            ), 409
        valid_course, course_err = _resolve_valid_course(d.get("course"), required=True)
        if course_err or not valid_course:
            return jsonify({"error": course_err or "Please select a valid course."}), 400
        return _promote_existing_registration(existing, d, chosen_course=valid_course)

    raw_phone = str(d.get("phone") or "").strip()
    norm_phone = normalize_phone(raw_phone)
    if raw_phone and (not norm_phone or not (10 <= len(norm_phone) <= 15)):
        return jsonify({"error": "Please enter a valid 10-digit mobile number"}), 400
    if norm_phone and user_repo.exists_phone(norm_phone):
        return jsonify({"error": "An account with this mobile number already exists"}), 409

    chosen_course, course_err = _resolve_valid_course(d.get("course"), required=True)
    if course_err or not chosen_course:
        return jsonify({"error": course_err or "Please select a valid course."}), 400
    batch_timing = d.get("batchTiming") or "Evening"
    app_id_clean = str(d.get("applicationId") or "").strip().upper() or None
    first_name, middle_name, last_name = split_name_parts(d["name"], d)
    pw_hash = hash_password(d["password"])

    created = None
    for attempt in range(5):
        try:
            with transaction() as conn:
                reg_id = generate_next_registration_id(conn=conn)
                official_id = generate_next_official_student_id(conn=conn)
                row = user_repo.create_user(
                    {
                        "studentId": official_id,
                        "officialStudentId": official_id,
                        "registrationId": reg_id,
                        "isSelfRegistered": False,
                        "isOfficialStudent": True,
                        "officialRegisteredAt": utc_now_naive(),
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "name": d["name"],
                        "email": d["email"],
                        "passwordHash": pw_hash,
                        "role": "STUDENT",
                        "status": "ACTIVE",
                    },
                    conn=conn,
                )
                ensure_companion_docs(
                    row,
                    {
                        "registrationId": reg_id,
                        "officialStudentId": row["officialStudentId"],
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "applicationId": app_id_clean,
                        "fatherName": d.get("fatherName"),
                        "motherName": d.get("motherName"),
                        "dob": d.get("dob"),
                        "gender": d.get("gender"),
                        "phone": norm_phone,
                        "whatsapp": normalize_phone(d.get("whatsapp")) or norm_phone,
                        "address": d.get("address"),
                        "city": d.get("city"),
                        "state": d.get("state"),
                        "pincode": d.get("pincode"),
                        "course": chosen_course,
                        "batchTiming": batch_timing,
                        "education": d.get("education"),
                        "source": d.get("source"),
                        "admissionMessage": d.get("admissionMessage"),
                        "bio": f"Enrolled in {chosen_course} ({batch_timing} Batch) at SK Classes.",
                    },
                    conn=conn,
                )
                activity_repo.create_activity(
                    activity_type="STUDENT_REGISTERED",
                    description=f"{row['name']} was officially registered as a student by an administrator ({row['officialStudentId']})",
                    related_record_id=row["id"],
                    actor_user_id=g.current_user["userId"],
                    actor_role=g.current_user["role"],
                    conn=conn,
                )
                created = row
            break
        except Exception as exc:
            if is_duplicate_entry_error(exc) and "uq_users_email" not in str(exc) and attempt < 4:
                continue
            if is_duplicate_entry_error(exc) and "uq_users_email" in str(exc):
                return jsonify({"error": "An account with this email already exists"}), 409
            raise

    assert created is not None
    return jsonify({"student": load_full_user_by_id(created["id"])}), 201


@portal_bp.get("/api/auth/admin/students/<student_key>")
@authenticate_token
@require_admin
def admin_get_student(student_key: str):
    key = student_key.strip()
    user = user_repo.find_by_id(key) if is_valid_record_id(key) else user_repo.find_by_any_student_id(key)
    if not user:
        return jsonify({"error": "Student not found"}), 404
    return jsonify(
        {
            "student": load_full_user_by_id(user["id"]),
            "submissions": submission_repo.find_submissions_by_user(user["id"], limit=30),
        }
    )


_role_otp_request_limiter = SlidingWindowLimiter(
    key_prefix="role_otp_req",
    window_seconds=15 * 60,
    max_per_ip=20,
    max_per_target=6,
    target_fn=lambda: str((request.view_args or {}).get("user_id") or "anon"),
    message="Too many role verification OTP requests. Please wait 15 minutes before trying again.",
)

_role_otp_verify_limiter = SlidingWindowLimiter(
    key_prefix="role_otp_ver",
    window_seconds=15 * 60,
    max_per_ip=30,
    max_per_target=10,
    target_fn=lambda: str((request.view_args or {}).get("user_id") or "anon"),
    message="Too many OTP verification attempts. Please wait 15 minutes and request a new OTP.",
)


def _is_protected_primary_admin(user_doc: Optional[Dict[str, Any]]) -> bool:
    if not user_doc:
        return False
    settings = current_app.config["SETTINGS"]
    fixed_id = (settings.admin_user_id or "AdminSK4679").strip()
    verified_email = (settings.admin_email or "skclassess1@gmail.com").lower().strip()
    return bool(
        (user_doc.get("adminUserId") and str(user_doc["adminUserId"]).strip() == fixed_id)
        or (user_doc.get("studentId") and str(user_doc["studentId"]).strip() == fixed_id)
        or ((user_doc.get("email") or "").lower().strip() == verified_email and user_doc.get("role") == "ADMIN")
    )


def _parse_role_action(body: Dict[str, Any]) -> Tuple[Optional[str], Optional[str]]:
    raw_action = str(body.get("action") or "").strip().upper()
    next_role = str(body.get("nextRole") or body.get("role") or "").strip().upper()
    if raw_action in ("GRANT_ADMIN", "ASSIGN_ADMIN", "PROMOTE") or next_role == "ADMIN":
        return "GRANT_ADMIN", "ADMIN"
    if raw_action in ("REVOKE_ADMIN", "REMOVE_ADMIN", "DEMOTE") or next_role == "STUDENT":
        return "REVOKE_ADMIN", "STUDENT"
    return None, None


@portal_bp.patch("/api/auth/admin/students/<student_id>")
@authenticate_token
@require_admin
def admin_update_student(student_id: str):
    if not is_valid_record_id(student_id):
        return jsonify({"error": "Invalid student ID"}), 400
    b = request.get_json(silent=True) or {}
    user_doc = user_repo.find_by_id(student_id)
    if not user_doc:
        return jsonify({"error": "Student not found"}), 404
    if "role" in b and str(b.get("role") or "").upper() != user_doc["role"]:
        return jsonify(
            {
                "error": (
                    "Direct role updates via PATCH are disabled for security. "
                    "Use Admin Confirmation + Email OTP verification instead."
                )
            }
        ), 403
    if user_doc["role"] == "ADMIN" or _is_protected_primary_admin(user_doc):
        return jsonify(
            {"error": "Administrator accounts are locked against student profile edits."}
        ), 403

    prev_name, prev_email, prev_status, prev_role = (
        user_doc["name"],
        user_doc["email"],
        user_doc["status"],
        user_doc["role"],
    )

    user_updates: Dict[str, Any] = {}
    if "name" in b:
        next_name = str(b.get("name") or "").strip()
        if len(next_name) < 2:
            return jsonify({"error": "Student name must be at least 2 characters"}), 400
        user_updates["name"] = next_name
    if "email" in b:
        next_email = str(b.get("email") or "").lower().strip()
        if not _EMAIL_RE.match(next_email):
            return jsonify({"error": "Please enter a valid email address"}), 400
        if user_repo.exists_email(next_email, exclude_user_id=user_doc["id"]):
            return jsonify({"error": "Another account already uses this email address"}), 409
        user_updates["email"] = next_email
    if "phone" in b:
        raw_phone = str(b.get("phone") or "").strip()
        next_phone = normalize_phone(raw_phone)
        if raw_phone and (not next_phone or not (10 <= len(next_phone) <= 15)):
            return jsonify({"error": "Please enter a valid 10-digit mobile number"}), 400
        if next_phone and user_repo.exists_phone(next_phone, exclude_user_id=user_doc["id"]):
            return jsonify({"error": "Another student account already uses this mobile number"}), 409
    if b.get("dob"):
        dob_dt = to_dt_or_none(str(b["dob"]).strip())
        if dob_dt is None or dob_dt > utc_now_naive():
            return jsonify({"error": "Please enter a valid date of birth"}), 400
    if b.get("status") in ("ACTIVE", "INACTIVE", "SUSPENDED"):
        user_updates["status"] = b["status"]

    profile_updates: Dict[str, Any] = {}
    if b.get("name"):
        profile_updates["fullName"] = str(b["name"]).strip()
    if b.get("email"):
        profile_updates["email"] = str(b["email"]).lower().strip()
    for fld in ("fatherName", "motherName", "dob", "gender", "address", "city", "state", "pincode", "education", "applicationId"):
        if fld in b:
            profile_updates[fld] = str(b[fld]).strip() if b[fld] else None
    if "phone" in b:
        profile_updates["phone"] = normalize_phone(b["phone"]) or None
    if "whatsapp" in b:
        norm_wa = normalize_phone(b["whatsapp"])
        profile_updates["whatsapp"] = norm_wa or (str(b["whatsapp"]).strip() if b["whatsapp"] else None)
    if "course" in b:
        raw_c = str(b.get("course") or "").strip()
        is_official_stu = bool(user_doc.get("isOfficialStudent") or user_doc.get("officialStudentId"))
        if not raw_c and not is_official_stu:
            profile_updates["course"] = None
        else:
            valid_c, course_err = _resolve_valid_course(raw_c, required=True)
            if course_err or not valid_c:
                return jsonify({"error": course_err or "Please select a valid course."}), 400
            profile_updates["course"] = valid_c
    if "batchTiming" in b:
        profile_updates["batchTiming"] = str(b["batchTiming"])

    portfolio_updates: Dict[str, Any] = {}
    if b.get("name"):
        portfolio_updates["studentName"] = str(b["name"]).strip()
    if b.get("email"):
        portfolio_updates["email"] = str(b["email"]).lower().strip()
    if "profilePhoto" in b:
        portfolio_updates["profilePhoto"] = str(b.get("profilePhoto") or "").strip()
    if "headline" in b:
        portfolio_updates["headline"] = str(b["headline"]).strip() if b["headline"] else ""
    if "bio" in b or "portfolioDescription" in b:
        raw_bio = b.get("portfolioDescription") if b.get("portfolioDescription") is not None else b.get("bio")
        portfolio_updates["portfolioDescription"] = str(raw_bio or "").strip()
    if isinstance(b.get("skills"), list):
        portfolio_updates["skills"] = [str(s) for s in b["skills"]]
    if isinstance(b.get("programmingLanguages"), list):
        portfolio_updates["programmingLanguages"] = [str(s) for s in b["programmingLanguages"]]
    if isinstance(b.get("certificates"), list):
        portfolio_updates["certificates"] = b["certificates"]
    if isinstance(b.get("educationDetails"), list):
        portfolio_updates["educationDetails"] = b["educationDetails"]
    for fld in ("phone", "whatsapp", "city", "state", "githubUrl", "linkedinUrl", "websiteUrl"):
        if fld in b:
            portfolio_updates[fld] = str(b[fld]).strip() if b[fld] else ""

    ensure_companion_docs(user_doc)
    existing_profile = user_repo.find_profile_by_user_id(user_doc["id"])
    existing_portfolio = user_repo.get_portfolio_by_user_id(user_doc["id"])

    with transaction() as conn:
        updated_user = user_repo.update_user_by_id(user_doc["id"], user_updates, conn=conn)
        if b.get("status") and b["status"] != "ACTIVE":
            session_repo.revoke_active_sessions_for_user(user_doc["id"], conn=conn)
        if portfolio_updates or profile_updates:
            portfolio_repo.update_portfolio_and_profile_tx(
                user_doc["id"], portfolio_updates=portfolio_updates, profile_updates=profile_updates, conn=conn
            )

        prof_changed = any(
            (to_iso_date_only((existing_profile or {}).get(k)) if k == "dob" else json.dumps((existing_profile or {}).get(k), default=str))
            != (to_iso_date_only(v) if k == "dob" else json.dumps(v, default=str))
            for k, v in profile_updates.items()
        )
        contact_keys = {"phone", "whatsapp", "city", "state", "githubUrl", "linkedinUrl", "websiteUrl"}
        port_changed = any(
            json.dumps(
                ((existing_portfolio or {}).get("contactInfo") or {}).get(k)
                if k in contact_keys
                else (existing_portfolio or {}).get(k),
                default=str,
            )
            != json.dumps(v, default=str)
            for k, v in portfolio_updates.items()
        )

        if (
            prev_name != updated_user["name"]
            or prev_email != updated_user["email"]
            or prof_changed
            or port_changed
        ):
            activity_repo.create_activity(
                activity_type="STUDENT_DETAILS_UPDATED",
                description=f"{updated_user['name']} had their student details updated by an administrator",
                related_record_id=updated_user["id"],
                actor_user_id=g.current_user["userId"],
                actor_role=g.current_user["role"],
                conn=conn,
            )
        if prev_status != updated_user["status"]:
            activity_repo.create_activity(
                activity_type="ACCOUNT_STATUS_CHANGED",
                description=f"{updated_user['name']}'s account status changed from {prev_status} to {updated_user['status']}",
                related_record_id=updated_user["id"],
                actor_user_id=g.current_user["userId"],
                actor_role=g.current_user["role"],
                conn=conn,
            )
        if prev_role != updated_user["role"]:
            activity_repo.create_activity(
                activity_type="ADMIN_ACTION",
                description=f"{updated_user['name']}'s role changed from {prev_role} to {updated_user['role']}",
                related_record_id=updated_user["id"],
                actor_user_id=g.current_user["userId"],
                actor_role=g.current_user["role"],
                conn=conn,
            )

    return jsonify({"student": load_full_user_by_id(user_doc["id"])})


@portal_bp.post("/api/auth/admin/users/<user_id>/role/request-otp")
@authenticate_token
@require_admin
@_role_otp_request_limiter.decorator()
def admin_request_role_change_otp(user_id: str):
    if not is_valid_record_id(user_id):
        return jsonify({"error": "Invalid user ID"}), 400
    b = request.get_json(silent=True) or {}
    if not b.get("confirmed"):
        return jsonify({"error": "Explicit confirmation warning acknowledgement is required."}), 400

    action, target_role = _parse_role_action(b)
    if not action or not target_role:
        return jsonify({"error": "Valid role action (GRANT_ADMIN or REVOKE_ADMIN) is required."}), 400

    target_user = user_repo.find_by_id(user_id)
    if not target_user:
        return jsonify({"error": "User account not found"}), 404
    if _is_protected_primary_admin(target_user):
        return jsonify({"error": "Primary Super Admin account is permanently protected and cannot be altered."}), 403
    if action == "GRANT_ADMIN":
        if target_user["role"] == "ADMIN":
            return jsonify({"error": "User already holds administrator permissions."}), 409
    else:
        if target_user["id"] == g.current_user["userId"]:
            return jsonify({"error": "You cannot revoke your own administrator permissions."}), 403
        if target_user["role"] != "ADMIN":
            return jsonify({"error": "User does not hold administrator permissions."}), 409
        if user_repo.count_admins() <= 1:
            return jsonify({"error": "Cannot revoke administrator access from the last remaining Admin account."}), 403

    target_email = (target_user.get("email") or "").lower().strip()
    if not _EMAIL_RE.match(target_email):
        return jsonify({"error": "Target user does not have a valid registered email address."}), 400

    otp_key = f"role_otp:{action}:{target_user['id']}"
    existing_ver = session_repo.find_signup_verification_by_email(otp_key)
    if existing_ver:
        exp_dt = to_dt_or_none(existing_ver.get("expiresAt"))
        upd_dt = to_dt_or_none(existing_ver.get("updatedAt"))
        if (
            exp_dt is not None
            and exp_dt > utc_now_naive()
            and int(existing_ver.get("attempts") or 0) == 0
            and upd_dt is not None
            and (utc_now_naive() - upd_dt).total_seconds() < 30
        ):
            return jsonify(
                {"error": "An OTP was just sent to this user's email. Please wait 30 seconds before requesting another."}
            ), 429

    otp = str(secrets.randbelow(900000) + 100000)
    otp_hash = hash_reset_token(otp)
    expires_at = utc_now_naive() + timedelta(minutes=10)

    is_grant = action == "GRANT_ADMIN"
    action_title = "Administrator Access Grant Verification" if is_grant else "Administrator Access Removal Verification"
    action_summary = (
        "An administrator requested to GRANT full SK KeyCode Administrator permissions to your account "
        "(access to student records, admissions, enquiries, notes, announcements, and role management)."
        if is_grant
        else "An administrator requested to REMOVE your SK KeyCode Administrator permissions and revert your account to STUDENT access."
    )

    email_res = send_brevo_email(
        to_email=target_email,
        to_name=target_user.get("name") or "SK Classes User",
        subject=f"{otp} is your SK Classes {action_title} OTP",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — {escape_html(action_title)}</h2>
          <p style="color:#475569;font-size:14px;">Hello <strong>{escape_html(target_user.get('name') or target_user['studentId'])}</strong> ({escape_html(target_user.get('officialStudentId') or target_user['studentId'])}),</p>
          <p style="color:#475569;font-size:14px;">{escape_html(action_summary)}</p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#0f172a;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:8px;border-radius:10px;">
            {otp}
          </div>
          <p style="color:#64748b;font-size:12px;">This single-use OTP expires in <strong>10 minutes</strong>.</p>
          <p style="color:#dc2626;font-size:12px;">Do not share this code unless this role change is authorized.</p>
        </div>
        """,
        text_content=(
            f"SK Classes {action_title}: {action_summary} Single-use OTP: {otp}. Valid for 10 minutes."
        ),
    )

    masked = mask_email(target_email)
    if not email_res.get("sent"):
        reason = email_res.get("reason") or "Brevo email delivery failed."
        return jsonify(
            {
                "sent": False,
                "emailSent": False,
                "maskedEmail": masked,
                "error": f"Failed to send verification OTP email via Brevo. Role change prevented: {reason}",
                "emailNotice": reason,
            }
        ), 502

    session_repo.upsert_signup_verification(otp_key, otp_hash, expires_at)
    return jsonify(
        {
            "sent": True,
            "emailSent": True,
            "action": action,
            "targetRole": target_role,
            "maskedEmail": masked,
            "expiresInMinutes": 10,
            "message": f"Single-use verification OTP sent to {masked} (expires in 10 minutes).",
        }
    )


@portal_bp.post("/api/auth/admin/users/<user_id>/role/verify-otp")
@authenticate_token
@require_admin
@_role_otp_verify_limiter.decorator()
def admin_verify_role_change_otp(user_id: str):
    if not is_valid_record_id(user_id):
        return jsonify({"error": "Invalid user ID"}), 400
    b = request.get_json(silent=True) or {}
    otp = str(b.get("otp") or "").strip()
    action, target_role = _parse_role_action(b)
    if not action or not target_role:
        return jsonify({"error": "Valid role action (GRANT_ADMIN or REVOKE_ADMIN) is required."}), 400
    if not re.match(r"^\d{6}$", otp):
        return jsonify({"error": "Please enter the 6-digit verification OTP."}), 400

    target_user = user_repo.find_by_id(user_id)
    if not target_user:
        return jsonify({"error": "User account not found"}), 404
    if _is_protected_primary_admin(target_user):
        return jsonify({"error": "Primary Super Admin account is permanently protected and cannot be altered."}), 403
    if action == "REVOKE_ADMIN" and target_user["id"] == g.current_user["userId"]:
        return jsonify({"error": "You cannot revoke your own administrator permissions."}), 403

    otp_key = f"role_otp:{action}:{target_user['id']}"
    err_payload: Optional[Tuple[Dict[str, Any], int]] = None
    updated_user: Optional[Dict[str, Any]] = None
    revoked_sessions = 0

    with transaction() as conn:
        ver_doc = session_repo.find_signup_verification_by_email(otp_key, conn=conn, lock=True)
        exp_dt = to_dt_or_none(ver_doc.get("expiresAt")) if ver_doc else None
        if not ver_doc or exp_dt is None or exp_dt <= utc_now_naive():
            err_payload = (
                {"error": "Verification OTP expired or not found. Please request a new OTP."},
                400,
            )
        elif int(ver_doc.get("attempts") or 0) >= 5:
            err_payload = (
                {"error": "Too many incorrect OTP attempts. Please request a new OTP."},
                429,
            )
        elif hash_reset_token(otp) != ver_doc["otpHash"]:
            next_attempts = int(ver_doc.get("attempts") or 0) + 1
            session_repo.increment_signup_verification_attempts(ver_doc["id"], conn=conn)
            remaining = max(0, 5 - next_attempts)
            status_code = 429 if remaining == 0 else 400
            err_payload = (
                {
                    "error": (
                        "Incorrect OTP. Maximum attempts reached; please request a new OTP."
                        if remaining == 0
                        else f"Incorrect verification OTP. {remaining} attempt(s) remaining."
                    )
                },
                status_code,
            )
        else:
            locked_target = user_repo.find_by_id(target_user["id"], conn=conn)
            if not locked_target:
                err_payload = ({"error": "Target user account not found."}, 404)
            elif action == "REVOKE_ADMIN" and user_repo.count_admins(conn=conn, lock=True) <= 1:
                err_payload = (
                    {"error": "Cannot revoke administrator access from the last remaining Admin account."},
                    403,
                )
            elif action == "GRANT_ADMIN" and locked_target["role"] == "ADMIN":
                err_payload = ({"error": "User already holds administrator permissions."}, 409)
            elif action == "REVOKE_ADMIN" and locked_target["role"] != "ADMIN":
                err_payload = ({"error": "User does not hold administrator permissions."}, 409)
            else:
                deleted_rows = session_repo.delete_signup_verification_by_id(ver_doc["id"], conn=conn)
                if deleted_rows != 1:
                    err_payload = (
                        {"error": "Verification OTP has already been used. Please request a new OTP."},
                        409,
                    )
                else:
                    user_updates = (
                        {"role": "ADMIN"}
                        if action == "GRANT_ADMIN"
                        else {"role": "STUDENT", "adminUserId": None}
                    )
                    updated_user = user_repo.update_user_by_id(locked_target["id"], user_updates, conn=conn)
                    revoked_sessions = session_repo.revoke_active_sessions_for_user(
                        locked_target["id"], conn=conn
                    )
                    actor_id = g.current_user["userId"]
                    actor_label = g.current_user.get("email") or g.current_user.get("studentId") or actor_id
                    ts_iso = utc_now_naive().isoformat() + "Z"
                    activity_repo.create_activity(
                        activity_type="ADMIN_ACTION",
                        description=(
                            f"[{action}] Actor={actor_label} ({actor_id}) -> Target={locked_target['name']} "
                            f"({locked_target['studentId']}, {locked_target['id']}) updated to role={target_role} "
                            f"after Brevo Email OTP verification at {ts_iso}; revokedSessions={revoked_sessions}"
                        ),
                        related_record_id=locked_target["id"],
                        actor_user_id=actor_id,
                        actor_role=g.current_user["role"],
                        conn=conn,
                    )

    if err_payload is not None:
        return jsonify(err_payload[0]), err_payload[1]

    return jsonify(
        {
            "verified": True,
            "action": action,
            "role": target_role,
            "sessionsRevoked": revoked_sessions,
            "student": load_full_user_by_id(updated_user["id"] if updated_user else target_user["id"]),
            "message": (
                f"Administrator role granted to {target_user['name']} after OTP verification."
                if action == "GRANT_ADMIN"
                else f"Administrator role removed from {target_user['name']} and {revoked_sessions} active session(s) revoked."
            ),
        }
    )


@portal_bp.delete("/api/auth/admin/students/<student_id>")
@authenticate_token
@require_admin
def admin_delete_student(student_id: str):
    if not is_valid_record_id(student_id):
        return jsonify({"error": "Invalid student ID"}), 400
    if student_id == g.current_user["userId"]:
        return jsonify({"error": "Cannot delete your own admin account"}), 400
    target = user_repo.find_by_id(student_id)
    if not target:
        return jsonify({"error": "Student not found"}), 404
    if _is_protected_primary_admin(target) or target["role"] == "ADMIN":
        return jsonify(
            {"error": "Administrator accounts cannot be deleted directly. Revoke admin role via Email OTP first."}
        ), 403

    with transaction() as conn:
        user_repo.delete_user_cascade(target["id"], conn=conn)
        activity_repo.create_activity(
            activity_type="ADMIN_ACTION",
            description=f"Administrator deleted student account {target['name']} ({target['studentId']})",
            related_record_id=target["id"],
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
            conn=conn,
        )
    return jsonify({"deleted": True})
