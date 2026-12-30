"""Portfolio, projects, student directory, notifications, and admin management blueprint."""

import json
import re
from typing import Any, Dict, List
from flask import Blueprint, g, jsonify, request

from ..db import is_duplicate_entry_error, transaction
from ..repositories import (
    activity_repo,
    dashboard_repo,
    notification_repo,
    portfolio_repo,
    session_repo,
    submission_repo,
    user_repo,
)
from ..utils.auth_middleware import authenticate_token, is_owner_or_admin, require_admin, hash_password
from ..utils.ids import is_valid_record_id, to_dt_or_none, utc_now_naive
from ..utils.notification_helpers import (
    build_notification_filter_for_user,
    create_announcement_notification,
    serialize_notification,
)
from ..utils.student_helpers import (
    build_composed_user,
    ensure_companion_docs,
    generate_next_official_student_id,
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
    user = user_repo.find_by_any_student_id(student_id)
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


@portal_bp.get("/api/notifications")
@authenticate_token
def list_notifications():
    scope = build_notification_filter_for_user(g.current_user)
    docs = notification_repo.find_visible_notifications_for_user(scope, limit=50)
    notifications = [serialize_notification(doc) for doc in docs]
    unread_count = sum(1 for n in notifications if not n["isRead"])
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


@portal_bp.route("/api/auth/admin/announcements", methods=["GET", "POST"])
@authenticate_token
@require_admin
def handle_admin_announcements():
    if request.method == "GET":
        docs = notification_repo.list_announcements(limit=100)
        return jsonify(
            {
                "announcements": [
                    {
                        "id": d["id"],
                        "title": d["title"],
                        "message": d["message"],
                        "priority": d.get("priority") or "NORMAL",
                        "readCount": int(d.get("readCount") or 0),
                        "createdAt": d["createdAt"],
                    }
                    for d in docs
                ]
            }
        )

    body = request.get_json(silent=True) or {}
    title = str(body.get("title") or "").strip()
    message = str(body.get("message") or "").strip()
    priority = str(body.get("priority") or "NORMAL").strip().upper()
    if len(title) < 3:
        return jsonify({"error": "Announcement title must be at least 3 characters"}), 400
    if len(message) < 5:
        return jsonify({"error": "Announcement message must be at least 5 characters"}), 400

    valid_priority = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    with transaction() as conn:
        created = create_announcement_notification(
            title=title,
            message=message,
            priority=valid_priority,
            admin_user_id=g.current_user["userId"],
            conn=conn,
        )
        activity_repo.create_activity(
            activity_type="ANNOUNCEMENT_PUBLISHED",
            description=f"Admin published announcement: {created['title']}",
            related_record_id=created["id"],
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
            conn=conn,
        )
    return jsonify(
        {
            "announcement": {
                "id": created["id"],
                "title": created["title"],
                "message": created["message"],
                "priority": created["priority"],
                "readCount": 0,
                "createdAt": created["createdAt"],
            }
        }
    ), 201


@portal_bp.delete("/api/auth/admin/announcements/<ann_id>")
@authenticate_token
@require_admin
def delete_admin_announcement(ann_id: str):
    if not is_valid_record_id(ann_id):
        return jsonify({"error": "Invalid announcement ID"}), 400
    notification_repo.delete_announcement_by_id(ann_id)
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


def _promote_existing_registration(existing: Dict[str, Any], d: Dict[str, Any]):
    norm_phone = normalize_phone(d.get("phone"))
    chosen_course = d.get("course") or "Full Stack"
    batch_timing = d.get("batchTiming") or "Evening"
    first_name, middle_name, last_name = split_name_parts(d["name"], d)

    for attempt in range(5):
        try:
            with transaction() as conn:
                official_id = generate_next_official_student_id(conn=conn)
                updated_user = user_repo.update_user_by_id(
                    existing["id"],
                    {
                        "officialStudentId": official_id,
                        "studentId": official_id,
                        "isOfficialStudent": True,
                        "officialRegisteredAt": utc_now_naive(),
                        "name": d["name"],
                        "firstName": existing.get("firstName") or first_name,
                        "middleName": existing.get("middleName") or middle_name,
                        "lastName": existing.get("lastName") or last_name,
                    },
                    conn=conn,
                )
                ensure_companion_docs(
                    updated_user,
                    {
                        "officialStudentId": official_id,
                        "course": chosen_course,
                        "batchTiming": batch_timing,
                        "city": d.get("city") or None,
                        "phone": norm_phone,
                    },
                    conn=conn,
                )
                prof_upd: Dict[str, Any] = {
                    "studentId": official_id,
                    "officialStudentId": official_id,
                    "course": chosen_course,
                    "batchTiming": batch_timing,
                }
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
                        f"{chosen_course} ({batch_timing} Batch). Your Official Student ID is {official_id}."
                    ),
                    priority="IMPORTANT",
                    metadata={
                        "officialStudentId": official_id,
                        "course": chosen_course,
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
    d, err_msg = validate_register_payload(body, require_public_fields=False)
    if err_msg or not d:
        return jsonify({"error": err_msg or "Invalid student data"}), 400

    existing = user_repo.find_by_email(d["email"])
    if existing:
        if existing["role"] == "ADMIN" or existing.get("isOfficialStudent"):
            return jsonify(
                {"error": "An official student or admin account with this email already exists"}
            ), 409
        return _promote_existing_registration(existing, d)

    norm_phone = normalize_phone(d.get("phone"))
    chosen_course = d.get("course") or "Full Stack"
    batch_timing = d.get("batchTiming") or "Evening"
    first_name, middle_name, last_name = split_name_parts(d["name"], d)
    pw_hash = hash_password(d["password"])

    created = None
    for attempt in range(5):
        try:
            with transaction() as conn:
                official_id = generate_next_official_student_id(conn=conn)
                row = user_repo.create_user(
                    {
                        "studentId": official_id,
                        "officialStudentId": official_id,
                        "registrationId": None,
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
                        "officialStudentId": row["officialStudentId"],
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "applicationId": d.get("applicationId"),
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
    if user_doc["role"] == "ADMIN" or user_doc.get("adminUserId"):
        return jsonify(
            {"error": "Dedicated Admin User ID and account are locked against student edits."}
        ), 403

    ensure_companion_docs(user_doc)
    prev_name, prev_email, prev_status, prev_role = (
        user_doc["name"],
        user_doc["email"],
        user_doc["status"],
        user_doc["role"],
    )
    existing_profile = user_repo.find_profile_by_user_id(user_doc["id"])
    existing_portfolio = user_repo.get_portfolio_by_user_id(user_doc["id"])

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
    if b.get("role") in ("STUDENT", "ADMIN"):
        user_updates["role"] = b["role"]
        if b["role"] == "ADMIN" and not user_doc.get("adminUserId"):
            user_updates["adminUserId"] = user_doc["studentId"]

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
        profile_updates["course"] = str(b["course"])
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

    with transaction() as conn:
        updated_user = user_repo.update_user_by_id(user_doc["id"], user_updates, conn=conn)
        if b.get("status") and b["status"] != "ACTIVE":
            session_repo.revoke_active_sessions_for_user(user_doc["id"], conn=conn)
        if portfolio_updates or profile_updates:
            portfolio_repo.update_portfolio_and_profile_tx(
                user_doc["id"], portfolio_updates=portfolio_updates, profile_updates=profile_updates, conn=conn
            )

        prof_changed = any(
            json.dumps((existing_profile or {}).get(k), default=str) != json.dumps(v, default=str)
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
