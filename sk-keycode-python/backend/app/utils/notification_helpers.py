"""Targeted and broadcast student notification helpers."""

from typing import Any, Dict, Optional
from pymysql.connections import Connection

from ..repositories import notification_repo, user_repo
from ..utils.ids import to_id_str


def _resolve_target_user(
    submitted_by_user_id: Optional[str], email: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    if submitted_by_user_id:
        by_id = user_repo.find_by_id(submitted_by_user_id, conn=conn)
        if by_id:
            return by_id
    if email:
        return user_repo.find_by_email(email, conn=conn)
    return None


def create_application_decision_notification(
    application: Optional[Dict[str, Any]],
    status: str,
    admin_user_id: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    if not application or status not in ("APPROVED", "REJECTED"):
        return None
    target_user = _resolve_target_user(
        application.get("submittedByUserId"), application.get("email"), conn=conn
    )
    recipient_email = (
        str(application.get("email") or (target_user or {}).get("email") or "").lower().strip()
        or None
    )
    approved = status == "APPROVED"
    app_id = application["applicationId"]
    title = (
        f"Join Us Application Approved ({app_id})"
        if approved
        else f"Join Us Application Rejected ({app_id})"
    )
    message = (
        f"Congratulations {application['fullName']}! Your Join Us application ({app_id}) for "
        f"{application['course']} ({application['batchTiming']} Batch) has been approved by SK Classes."
        if approved
        else f"Update on your Join Us application ({app_id}) for {application['course']}: "
        "your application was not approved at this time. Please contact SK Classes for guidance."
    )
    return notification_repo.create_notification(
        recipient_user_id=(target_user or {}).get("id") or to_id_str(application.get("submittedByUserId")),
        recipient_email=recipient_email,
        audience="USER",
        notif_type="APPLICATION_STATUS",
        title=title,
        message=message,
        priority="IMPORTANT" if approved else "NORMAL",
        metadata={
            "applicationId": app_id,
            "status": status,
            "course": application["course"],
            "batchTiming": application["batchTiming"],
        },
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


def create_announcement_notification(
    title: str,
    message: str,
    priority: str = "NORMAL",
    admin_user_id: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    valid_priority = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    category = "Important Update" if valid_priority in ("URGENT", "IMPORTANT") else "Announcement"
    return notification_repo.create_notification(
        recipient_user_id=None,
        recipient_email=None,
        audience="ALL_STUDENTS",
        notif_type="ANNOUNCEMENT",
        title=str(title or "").strip(),
        message=str(message or "").strip(),
        priority=valid_priority,
        metadata={"category": category},
        created_by=to_id_str(admin_user_id),
        conn=conn,
    )


def build_notification_filter_for_user(req_user: Any) -> Dict[str, Optional[str]]:
    return notification_repo.normalize_visibility_user(req_user)


def serialize_notification(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": to_id_str(doc.get("id") or doc.get("_id")),
        "type": doc.get("type"),
        "audience": doc.get("audience"),
        "title": doc.get("title"),
        "message": doc.get("message"),
        "priority": doc.get("priority") or "NORMAL",
        "metadata": doc.get("metadata") or {},
        "isRead": bool(doc.get("isRead")),
        "createdAt": doc.get("createdAt"),
    }
