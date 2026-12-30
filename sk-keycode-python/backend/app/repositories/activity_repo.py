"""Admin activity log repository."""

from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import new_record_id, sanitize_limit, to_id_str


def map_activity_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "type": row["type"],
        "description": row["description"],
        "relatedRecordId": row["related_record_id"],
        "actorUserId": row.get("actor_user_id") or None,
        "actorRole": row.get("actor_role") or "SYSTEM",
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def create_activity(
    activity_type: str,
    description: str,
    related_record_id: str,
    actor_user_id: Optional[str] = None,
    actor_role: str = "SYSTEM",
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    rec_id = new_record_id()
    actor_id = to_id_str(actor_user_id)
    role = actor_role if actor_role in ("STUDENT", "ADMIN", "SYSTEM") else "SYSTEM"

    execute(
        """INSERT INTO admin_activities (id, type, description, related_record_id, actor_user_id, actor_role)
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (
            rec_id,
            str(activity_type),
            str(description or "").strip(),
            str(related_record_id),
            actor_id,
            role,
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM admin_activities WHERE id = %s LIMIT 1", (rec_id,), conn=conn)
    return map_activity_row(row)


def list_recent_activities(limit: Any = 12, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    safe_limit = sanitize_limit(limit, 12, 100)
    rows = query_all(
        f"SELECT * FROM admin_activities ORDER BY created_at DESC, id DESC LIMIT {safe_limit}",
        conn=conn,
    )
    return [mapped for r in rows if (mapped := map_activity_row(r)) is not None]
