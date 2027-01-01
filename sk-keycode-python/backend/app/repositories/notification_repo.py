"""Notifications and announcements repository."""

import json
from typing import Any, Dict, List, Optional, Tuple
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import empty_to_null, new_record_id, parse_json_safe, sanitize_limit, to_id_str


_BELL_NOTIFICATION_TYPES = ("ANNOUNCEMENT", "WEBSITE_RECOMMENDATION")
_BELL_VISIBILITY_SQL = (
    "(n.type IN ('ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION') "
    "OR (n.type = 'APPLICATION_STATUS' AND n.audience = 'USER'))"
)
_VALID_AUDIENCES = ("USER", "ALL_STUDENTS", "GLOBAL", "LOCAL_STUDENTS")
_VALID_TYPES = ("APPLICATION_STATUS", "ASSIGNMENT_PUBLISHED", "ANNOUNCEMENT", "WEBSITE_RECOMMENDATION")


def map_notification_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    metadata = parse_json_safe(row.get("metadata_json"), {})
    is_active_raw = row.get("is_active")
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
        "isActive": True if is_active_raw is None else bool(is_active_raw),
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


def normalize_visibility_user(req_user: Any) -> Dict[str, Any]:
    if isinstance(req_user, dict):
        user_id = to_id_str(req_user.get("userId") or req_user.get("id"))
        email_raw = empty_to_null(req_user.get("email"))
        role_raw = str(req_user.get("role") or "STUDENT").strip().upper()
        is_official = bool(req_user.get("isOfficialStudent"))
        return {
            "userId": user_id,
            "email": email_raw.lower() if email_raw else None,
            "role": role_raw or "STUDENT",
            "isOfficialStudent": is_official,
        }
    return {
        "userId": to_id_str(req_user),
        "email": None,
        "role": "STUDENT",
        "isOfficialStudent": False,
    }


def build_visibility_where_sql(scope: Dict[str, Any]) -> Tuple[str, List[Any]]:
    user_id = scope.get("userId")
    email = scope.get("email")
    role = str(scope.get("role") or "STUDENT").upper()
    is_official = bool(scope.get("isOfficialStudent"))

    # Administrators only view direct personal notices in their bell (not broadcast feeds)
    if role == "ADMIN":
        return ("(n.audience = 'USER' AND n.recipient_user_id = %s)", [user_id])

    # General registered users receive GLOBAL broadcasts and direct USER notifications only.
    # Official SK Classes students additionally receive LOCAL_STUDENTS (and legacy ALL_STUDENTS) broadcasts.
    aud_sql = (
        "n.audience IN ('GLOBAL', 'LOCAL_STUDENTS', 'ALL_STUDENTS')"
        if is_official
        else "n.audience = 'GLOBAL'"
    )

    if email:
        return (
            f"({aud_sql} OR (n.audience = 'USER' AND (n.recipient_user_id = %s OR (n.recipient_user_id IS NULL AND LOWER(n.recipient_email) = %s))))",
            [user_id, email],
        )
    return (
        f"({aud_sql} OR (n.audience = 'USER' AND n.recipient_user_id = %s))",
        [user_id],
    )


def find_application_decision(
    application_id: str, status: str, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    """Return an existing decision notice so a retried approval/rejection cannot duplicate it."""
    app_id = str(application_id or "").strip().upper()
    decision = str(status or "").strip().upper()
    if not app_id or decision not in ("APPROVED", "REJECTED"):
        return None
    lock_sql = " FOR UPDATE" if conn is not None else ""
    row = query_one(
        f"""SELECT * FROM notifications
            WHERE type = 'APPLICATION_STATUS'
              AND UPPER(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.applicationId'))) = %s
              AND UPPER(JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.status'))) = %s
            LIMIT 1{lock_sql}""",
        (app_id, decision),
        conn=conn,
    )
    return map_notification_row(row)


def create_notification(
    notif_type: str,
    title: str,
    message: str,
    recipient_user_id: Optional[str] = None,
    recipient_email: Optional[str] = None,
    audience: str = "USER",
    priority: str = "NORMAL",
    is_active: bool = True,
    metadata: Optional[Dict[str, Any]] = None,
    created_by: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    nid = new_record_id()
    rec_uid = to_id_str(recipient_user_id)
    email_raw = empty_to_null(recipient_email)
    rec_email = email_raw.lower() if email_raw else None
    aud = audience if audience in _VALID_AUDIENCES else "USER"
    ntype = str(notif_type) if str(notif_type) in _VALID_TYPES else "ANNOUNCEMENT"
    pri = priority if priority in ("NORMAL", "IMPORTANT", "URGENT") else "NORMAL"
    active_flag = 1 if is_active else 0
    creator_id = to_id_str(created_by)
    meta_json = json.dumps(metadata if isinstance(metadata, dict) else {})

    execute(
        """INSERT INTO notifications (
             id, recipient_user_id, recipient_email, audience, type, title, message, priority, is_active, metadata_json, created_by
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            nid,
            rec_uid,
            rec_email,
            aud,
            ntype,
            str(title or "").strip(),
            str(message or "").strip(),
            pri,
            active_flag,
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
            WHERE n.is_active = 1
              AND {_BELL_VISIBILITY_SQL}
              AND {clause}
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
            WHERE n.is_active = 1
              AND {_BELL_VISIBILITY_SQL}
              AND {clause}
              AND nr.notification_id IS NULL""",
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
        f"""SELECT n.* FROM notifications n
            WHERE n.id = %s
              AND n.is_active = 1
              AND {_BELL_VISIBILITY_SQL}
              AND {clause}
            LIMIT 1""",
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
            SELECT n.id, %s FROM notifications n
            WHERE n.is_active = 1
              AND {_BELL_VISIBILITY_SQL}
              AND {clause}""",
        tuple([user_id] + params),
        conn=conn,
    )


def find_announcement_by_id(
    announcement_id: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    nid = to_id_str(announcement_id)
    if not nid:
        return None
    row = query_one(
        """SELECT n.*, COUNT(nr.user_id) AS read_count
           FROM notifications n
           LEFT JOIN notification_reads nr ON nr.notification_id = n.id
           WHERE n.id = %s AND n.type IN ('ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION')
           GROUP BY n.id
           LIMIT 1""",
        (nid,),
        conn=conn,
    )
    return map_notification_row(row)


def find_duplicate_active_announcement(
    notif_type: str,
    audience: str,
    title: str,
    message: str,
    exclude_id: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    clean_title = str(title or "").strip().lower()
    clean_msg = str(message or "").strip().lower()
    if exclude_id:
        row = query_one(
            """SELECT * FROM notifications
               WHERE is_active = 1 AND type = %s AND audience = %s
                 AND LOWER(TRIM(title)) = %s AND LOWER(TRIM(message)) = %s
                 AND id <> %s
               LIMIT 1""",
            (notif_type, audience, clean_title, clean_msg, to_id_str(exclude_id)),
            conn=conn,
        )
    else:
        row = query_one(
            """SELECT * FROM notifications
               WHERE is_active = 1 AND type = %s AND audience = %s
                 AND LOWER(TRIM(title)) = %s AND LOWER(TRIM(message)) = %s
               LIMIT 1""",
            (notif_type, audience, clean_title, clean_msg),
            conn=conn,
        )
    return map_notification_row(row)


def update_announcement_by_id(
    announcement_id: Optional[str],
    updates: Dict[str, Any],
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    nid = to_id_str(announcement_id)
    if not nid:
        return None
    sets: List[str] = []
    params: List[Any] = []
    if "title" in updates and updates["title"] is not None:
        sets.append("title = %s")
        params.append(str(updates["title"]).strip())
    if "message" in updates and updates["message"] is not None:
        sets.append("message = %s")
        params.append(str(updates["message"]).strip())
    if "audience" in updates and updates["audience"] in ("GLOBAL", "LOCAL_STUDENTS", "ALL_STUDENTS"):
        sets.append("audience = %s")
        params.append(updates["audience"])
    if "type" in updates and updates["type"] in _BELL_NOTIFICATION_TYPES:
        sets.append("type = %s")
        params.append(updates["type"])
    if "priority" in updates and updates["priority"] in ("NORMAL", "IMPORTANT", "URGENT"):
        sets.append("priority = %s")
        params.append(updates["priority"])
    if "isActive" in updates and updates["isActive"] is not None:
        sets.append("is_active = %s")
        params.append(1 if updates["isActive"] else 0)
    if "metadata" in updates and isinstance(updates["metadata"], dict):
        sets.append("metadata_json = %s")
        params.append(json.dumps(updates["metadata"]))

    if not sets:
        return find_announcement_by_id(nid, conn=conn)
    params.append(nid)
    execute(
        f"UPDATE notifications SET {', '.join(sets)} WHERE id = %s AND type IN ('ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION')",
        tuple(params),
        conn=conn,
    )
    return find_announcement_by_id(nid, conn=conn)


def list_announcements(limit: int = 100, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    safe_limit = sanitize_limit(limit, 100, 500)
    rows = query_all(
        f"""SELECT n.*, COUNT(nr.user_id) AS read_count
            FROM notifications n
            LEFT JOIN notification_reads nr ON nr.notification_id = n.id
            WHERE n.type IN ('ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION')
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
        "DELETE FROM notifications WHERE id = %s AND type IN ('ANNOUNCEMENT', 'WEBSITE_RECOMMENDATION')",
        (nid,),
        conn=conn,
    )
