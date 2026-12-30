"""Notifications and announcements repository."""

import json
from typing import Any, Dict, List, Optional, Tuple
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import empty_to_null, new_record_id, parse_json_safe, sanitize_limit, to_id_str


def map_notification_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    metadata = parse_json_safe(row.get("metadata_json"), {})
    out: Dict[str, Any] = {
        "id": row["id"],
        "_id": row["id"],
        "recipientUserId": row.get("recipient_user_id") or None,
        "recipientEmail": row.get("recipient_email") or None,
        "audience": row.get("audience") or "USER",
        "type": row["type"],
        "title": row["title"],
        "message": row["message"],
        "priority": row.get("priority") or "NORMAL",
        "metadata": metadata if isinstance(metadata, dict) else {},
        "createdBy": row.get("created_by") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }
    if row.get("is_read_by_viewer") is not None:
        out["isRead"] = bool(row["is_read_by_viewer"])
    if row.get("read_count") is not None:
        out["readCount"] = int(row.get("read_count") or 0)
    return out


def normalize_visibility_user(req_user: Any) -> Dict[str, Optional[str]]:
    if isinstance(req_user, dict):
        user_id = to_id_str(req_user.get("userId") or req_user.get("id"))
        email_raw = empty_to_null(req_user.get("email"))
        role_raw = str(req_user.get("role") or "STUDENT").strip().upper()
        return {
            "userId": user_id,
            "email": email_raw.lower() if email_raw else None,
            "role": role_raw or "STUDENT",
        }
    return {"userId": to_id_str(req_user), "email": None, "role": "STUDENT"}


def build_visibility_where_sql(scope: Dict[str, Optional[str]]) -> Tuple[str, List[Any]]:
    user_id = scope.get("userId")
    email = scope.get("email")
    role = str(scope.get("role") or "STUDENT").upper()

    # Administrators must never receive ALL_STUDENTS broadcasts (assignments, student announcements)
    # or private student application notifications targeted to other users.
    if role == "ADMIN":
        return ("(n.audience = 'USER' AND n.recipient_user_id = %s)", [user_id])

    if email:
        return (
            "(n.audience = 'ALL_STUDENTS' OR (n.audience = 'USER' AND (n.recipient_user_id = %s OR (n.recipient_user_id IS NULL AND LOWER(n.recipient_email) = %s))))",
            [user_id, email],
        )
    return (
        "(n.audience = 'ALL_STUDENTS' OR (n.audience = 'USER' AND n.recipient_user_id = %s))",
        [user_id],
    )


def create_notification(
    notif_type: str,
    title: str,
    message: str,
    recipient_user_id: Optional[str] = None,
    recipient_email: Optional[str] = None,
    audience: str = "USER",
    priority: str = "NORMAL",
    metadata: Optional[Dict[str, Any]] = None,
    created_by: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    nid = new_record_id()
    rec_uid = to_id_str(recipient_user_id)
    email_raw = empty_to_null(recipient_email)
    rec_email = email_raw.lower() if email_raw else None
    aud = "ALL_STUDENTS" if audience == "ALL_STUDENTS" else "USER"
    pri = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    creator_id = to_id_str(created_by)
    meta_json = json.dumps(metadata if isinstance(metadata, dict) else {})

    execute(
        """INSERT INTO notifications (
             id, recipient_user_id, recipient_email, audience, type, title, message, priority, metadata_json, created_by
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            nid,
            rec_uid,
            rec_email,
            aud,
            str(notif_type),
            str(title or "").strip(),
            str(message or "").strip(),
            pri,
            meta_json,
            creator_id,
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM notifications WHERE id = %s LIMIT 1", (nid,), conn=conn)
    return map_notification_row(row)


def find_visible_notifications_for_user(
    req_user: Any, limit: int = 50, conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    scope = normalize_visibility_user(req_user)
    user_id = scope.get("userId")
    if not user_id:
        return []
    clause, params = build_visibility_where_sql(scope)
    safe_limit = sanitize_limit(limit, 50, 200)
    rows = query_all(
        f"""SELECT n.*,
                   EXISTS(
                     SELECT 1 FROM notification_reads nr
                     WHERE nr.notification_id = n.id AND nr.user_id = %s
                   ) AS is_read_by_viewer
            FROM notifications n
            WHERE {clause}
            ORDER BY n.created_at DESC
            LIMIT {safe_limit}""",
        tuple([user_id] + params),
        conn=conn,
    )
    return [m for r in rows if (m := map_notification_row(r)) is not None]


def count_unread_for_user(req_user: Any, conn: Optional[Connection] = None) -> int:
    scope = normalize_visibility_user(req_user)
    user_id = scope.get("userId")
    if not user_id:
        return 0
    clause, params = build_visibility_where_sql(scope)
    row = query_one(
        f"""SELECT COUNT(*) AS unreadCount
            FROM notifications n
            LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = %s
            WHERE {clause} AND nr.notification_id IS NULL""",
        tuple([user_id] + params),
        conn=conn,
    )
    return int((row or {}).get("unreadCount") or 0)


def mark_notification_read_for_user(
    notification_id: str, req_user: Any, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    nid = to_id_str(notification_id)
    scope = normalize_visibility_user(req_user)
    user_id = scope.get("userId")
    if not nid or not user_id:
        return None
    clause, params = build_visibility_where_sql(scope)
    found = query_one(
        f"SELECT n.* FROM notifications n WHERE n.id = %s AND {clause} LIMIT 1",
        tuple([nid] + params),
        conn=conn,
    )
    if not found:
        return None
    execute(
        "INSERT IGNORE INTO notification_reads (notification_id, user_id) VALUES (%s, %s)",
        (nid, user_id),
        conn=conn,
    )
    mapped = map_notification_row(found)
    if mapped:
        mapped["isRead"] = True
    return mapped


def mark_all_notifications_read_for_user(req_user: Any, conn: Optional[Connection] = None) -> int:
    scope = normalize_visibility_user(req_user)
    user_id = scope.get("userId")
    if not user_id:
        return 0
    clause, params = build_visibility_where_sql(scope)
    return execute(
        f"""INSERT IGNORE INTO notification_reads (notification_id, user_id)
            SELECT n.id, %s FROM notifications n WHERE {clause}""",
        tuple([user_id] + params),
        conn=conn,
    )


def list_announcements(limit: int = 100, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    safe_limit = sanitize_limit(limit, 100, 500)
    rows = query_all(
        f"""SELECT n.*, COUNT(nr.user_id) AS read_count
            FROM notifications n
            LEFT JOIN notification_reads nr ON nr.notification_id = n.id
            WHERE n.type = 'ANNOUNCEMENT'
            GROUP BY n.id
            ORDER BY n.created_at DESC
            LIMIT {safe_limit}""",
        conn=conn,
    )
    return [m for r in rows if (m := map_notification_row(r)) is not None]


def delete_announcement_by_id(announcement_id: Optional[str], conn: Optional[Connection] = None) -> int:
    nid = to_id_str(announcement_id)
    if not nid:
        return 0
    return execute(
        "DELETE FROM notifications WHERE id = %s AND type = 'ANNOUNCEMENT'",
        (nid,),
        conn=conn,
    )
