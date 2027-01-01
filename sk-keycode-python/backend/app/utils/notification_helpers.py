"""Targeted and broadcast student notification helpers."""

from datetime import timedelta, timezone
import re
from typing import Any, Dict, Optional, Tuple
from pymysql.connections import Connection

from ..repositories import notification_repo, user_repo
from ..utils.ids import to_dt_or_none, to_id_str, utc_now_naive

_IST = timezone(timedelta(hours=5, minutes=30))


def _format_action_datetime_ist(dt_val: Any) -> Tuple[str, str]:
    dt = to_dt_or_none(dt_val) or utc_now_naive()
    utc_dt = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    ist_dt = utc_dt.astimezone(_IST)
    human = ist_dt.strftime("%d %b %Y, %I:%M %p IST")
    iso = f"{utc_dt.strftime('%Y-%m-%dT%H:%M:%S')}.{utc_dt.microsecond // 1000:03d}Z"
    return human, iso


def _resolve_target_user(
    submitted_by_user_id: Optional[str], email: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(submitted_by_user_id)
    if uid:
        return user_repo.find_by_id(uid, conn=conn)
    if email:
        return user_repo.find_by_email(email, conn=conn)
    return None


def create_application_decision_notification(
    application: Optional[Dict[str, Any]],
    status: str,
    admin_user_id: Optional[str] = None,
    rejection_reason: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    if not application or status not in ("APPROVED", "REJECTED"):
        return None
    submitter_uid = to_id_str(application.get("submittedByUserId"))
    target_user = _resolve_target_user(
        submitter_uid, application.get("email"), conn=conn
    )
    recipient_uid = (target_user or {}).get("id") or submitter_uid
    if submitter_uid:
        # Never route notifications to a different user's account via form email
        recipient_email = (
            str((target_user or {}).get("email") or "").lower().strip() or None
        )
    else:
        recipient_email = (
            str((target_user or {}).get("email") or application.get("email") or "")
            .lower()
            .strip()
            or None
        )
    if not recipient_uid and not recipient_email:
        return None

    approved = status == "APPROVED"
    app_id = str(application["applicationId"]).strip().upper()
    existing = notification_repo.find_application_decision(app_id, status, conn=conn)
    if existing:
        return existing

    action_str, action_iso = _format_action_datetime_ist(
        application.get("decidedAt") or application.get("updatedAt")
    )
    clean_reason = re.sub(r"\s+", " ", str(rejection_reason or "")).strip()[:300]
    status_label = "Approved" if approved else "Rejected"

    title = (
        f"Admission Enquiry Approved ({app_id})"
        if approved
        else f"Admission Enquiry Rejected ({app_id})"
    )
    if approved:
        message = (
            f"Application ID: {app_id} | Status: Approved | Date: {action_str}. "
            f"Congratulations {application['fullName']}! Your Join Us admission enquiry for "
            f"{application['course']} ({application['batchTiming']} Batch) has been approved by SK Classes."
        )
    else:
        reason_suffix = (
            f" Reason: {clean_reason}"
            if clean_reason
            else " Please contact SK Classes for further guidance."
        )
        message = (
            f"Application ID: {app_id} | Status: Rejected | Date: {action_str}. "
            f"Update for {application['fullName']}: your Join Us admission enquiry for "
            f"{application['course']} ({application['batchTiming']} Batch) was rejected.{reason_suffix}"
        )

    metadata: Dict[str, Any] = {
        "applicationId": app_id,
        "status": status,
        "statusLabel": status_label,
        "course": application["course"],
        "batchTiming": application["batchTiming"],
        "actionAt": action_iso,
        "actionDisplay": action_str,
    }
    if not approved and clean_reason:
        metadata["rejectionReason"] = clean_reason

    return notification_repo.create_notification(
        recipient_user_id=recipient_uid,
        recipient_email=recipient_email,
        audience="USER",
        notif_type="APPLICATION_STATUS",
        title=title,
        message=message,
        priority="IMPORTANT",
        metadata=metadata,
        created_by=to_id_str(admin_user_id),
        conn=conn,
    )


def create_assignment_notification(
    assignment: Optional[Dict[str, Any]],
    admin_user_id: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    if not assignment:
        return None
    desc_preview = str(assignment.get("description") or "").strip()
    short_desc = desc_preview[:137] + "..." if len(desc_preview) > 140 else desc_preview
    max_marks = assignment.get("maxMarks")
    max_marks = 100 if max_marks is None else max_marks

    return notification_repo.create_notification(
        recipient_user_id=None,
        recipient_email=None,
        audience="ALL_STUDENTS",
        notif_type="ASSIGNMENT_PUBLISHED",
        title=f"New Assignment Published: {assignment['title']}",
        message=(
            f"A new {assignment.get('difficulty') or 'Medium'} assignment in "
            f"{assignment.get('category') or 'Coursework'} ({max_marks} marks) has been published. {short_desc}"
        ),
        priority="IMPORTANT",
        metadata={
            "assignmentId": to_id_str(assignment.get("id") or assignment.get("_id")),
            "slug": assignment["slug"],
            "title": assignment["title"],
            "category": assignment.get("category"),
            "difficulty": assignment.get("difficulty"),
            "maxMarks": max_marks,
            "description": assignment.get("description"),
            "instructions": assignment.get("instructions") or "",
            "dueDate": assignment.get("dueDate") or None,
        },
        created_by=to_id_str(admin_user_id),
        conn=conn,
    )


def normalize_announcement_audience(raw: Optional[str]) -> Optional[str]:
    val = str(raw or "").strip().upper()
    if val in ("GLOBAL", "ALL_USERS", "GLOBAL_ANNOUNCEMENT"):
        return "GLOBAL"
    if val in ("LOCAL", "LOCAL_STUDENTS", "SK_CLASSES", "SK_CLASSES_ONLY", "ALL_STUDENTS"):
        return "LOCAL_STUDENTS"
    return None


def normalize_announcement_type(raw: Optional[str]) -> Optional[str]:
    val = str(raw or "ANNOUNCEMENT").strip().upper()
    if val in ("ANNOUNCEMENT", "ADMIN_ANNOUNCEMENT"):
        return "ANNOUNCEMENT"
    if val in ("WEBSITE_RECOMMENDATION", "RECOMMENDATION"):
        return "WEBSITE_RECOMMENDATION"
    return None


def create_announcement_notification(
    title: str,
    message: str,
    priority: str = "NORMAL",
    audience: str = "GLOBAL",
    notif_type: str = "ANNOUNCEMENT",
    is_active: bool = True,
    admin_user_id: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    valid_priority = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    norm_aud = normalize_announcement_audience(audience) or "LOCAL_STUDENTS"
    norm_type = normalize_announcement_type(notif_type) or "ANNOUNCEMENT"
    category = (
        "Website Recommendation"
        if norm_type == "WEBSITE_RECOMMENDATION"
        else ("Important Update" if valid_priority in ("URGENT", "IMPORTANT") else "Announcement")
    )
    return notification_repo.create_notification(
        recipient_user_id=None,
        recipient_email=None,
        audience=norm_aud,
        notif_type=norm_type,
        title=str(title or "").strip(),
        message=str(message or "").strip(),
        priority=valid_priority,
        is_active=bool(is_active),
        metadata={
            "category": category,
            "audienceScope": norm_aud,
            "kind": norm_type,
        },
        created_by=to_id_str(admin_user_id),
        conn=conn,
    )


def build_notification_filter_for_user(req_user: Any) -> Dict[str, Any]:
    return notification_repo.normalize_visibility_user(req_user)


def serialize_notification(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": to_id_str(doc.get("id") or doc.get("_id")),
        "type": doc.get("type"),
        "audience": doc.get("audience"),
        "title": doc.get("title"),
        "message": doc.get("message"),
        "priority": doc.get("priority") or "NORMAL",
        "isActive": bool(doc.get("isActive", True)),
        "metadata": doc.get("metadata") or {},
        "isRead": bool(doc.get("isRead")),
        "createdAt": doc.get("createdAt"),
        "updatedAt": doc.get("updatedAt"),
    }
