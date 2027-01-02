"""Contact messages and enquiries repository."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import (
    build_in_placeholders,
    empty_to_null,
    escape_like_pattern,
    new_record_id,
    to_dt_or_none,
    to_id_str,
    utc_now_naive,
)

CANONICAL_ENQUIRY_STATUSES = ("PENDING", "IN_PROGRESS", "RESOLVED")


def normalize_enquiry_status(status: Any) -> str:
    value = str(status or "").strip().upper()
    if value == "NEW":
        return "PENDING"
    if value == "CONTACTED":
        return "IN_PROGRESS"
    if value in ("CONVERTED", "CLOSED"):
        return "RESOLVED"
    if value in CANONICAL_ENQUIRY_STATUSES:
        return value
    return "PENDING"


def get_status_query_values(status: Any) -> List[str]:
    canonical = normalize_enquiry_status(status)
    if canonical == "PENDING":
        return ["PENDING", "NEW"]
    if canonical == "IN_PROGRESS":
        return ["IN_PROGRESS", "CONTACTED"]
    return ["RESOLVED", "CONVERTED", "CLOSED"]


def map_contact_message_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "userId": row.get("user_id") or None,
        "name": row["name"],
        "email": row["email"],
        "phone": row.get("phone") or None,
        "subject": row["subject"],
        "message": row["message"],
        "status": row.get("status") or "NEW",
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_enquiry_row(
    row: Optional[Dict[str, Any]],
    history_rows: Optional[List[Dict[str, Any]]] = None,
) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    status = normalize_enquiry_status(row.get("status"))
    subject = row.get("subject") or row.get("course") or "General Enquiry"
    course = row.get("course") or row.get("subject") or "General Enquiry"
    hist = history_rows or []
    if hist:
        status_history = [
            {
                "status": normalize_enquiry_status(h.get("status")),
                "changedAt": h.get("changed_at") or row["created_at"],
                "changedBy": h.get("changed_by") or "SYSTEM",
                "note": h.get("note") or "",
            }
            for h in hist
        ]
    else:
        status_history = [
            {
                "status": status,
                "changedAt": row.get("updated_at") or row["created_at"],
                "changedBy": "SYSTEM",
                "note": "Enquiry recorded",
            }
        ]
    return {
        "id": row["id"],
        "legacyContactMessageId": row.get("legacy_contact_message_id") or None,
        "name": row["name"],
        "email": row["email"],
        "phone": row.get("phone") or "",
        "subject": subject,
        "course": course,
        "message": row["message"],
        "status": status,
        "statusHistory": status_history,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _load_history_map_for_enquiries(
    enquiry_ids: List[str], conn: Optional[Connection] = None
) -> Dict[str, List[Dict[str, Any]]]:
    mapping: Dict[str, List[Dict[str, Any]]] = {}
    if not enquiry_ids:
        return mapping
    ph = build_in_placeholders(enquiry_ids)
    rows = query_all(
        f"SELECT * FROM enquiry_status_history WHERE enquiry_id IN ({ph}) ORDER BY changed_at ASC, id ASC",
        tuple(enquiry_ids),
        conn=conn,
    )
    for r in rows:
        mapping.setdefault(r["enquiry_id"], []).append(r)
    return mapping


def find_recent_duplicate_contact_message(
    email: str, subject: str, message: str, since_date: datetime, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    row = query_one(
        """SELECT * FROM contact_messages
           WHERE email = %s AND subject = %s AND message = %s AND created_at >= %s
           ORDER BY created_at DESC LIMIT 1""",
        (str(email).lower().strip(), str(subject).strip(), str(message).strip(), to_dt_or_none(since_date)),
        conn=conn,
    )
    return map_contact_message_row(row)


def create_contact_message(
    name: str,
    email: str,
    subject: str,
    message: str,
    user_id: Optional[str] = None,
    phone: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    cid = new_record_id()
    execute(
        """INSERT INTO contact_messages (id, user_id, name, email, phone, subject, message, status)
           VALUES (%s, %s, %s, %s, %s, %s, %s, 'NEW')""",
        (
            cid,
            to_id_str(user_id),
            str(name).strip(),
            str(email).lower().strip(),
            empty_to_null(phone),
            str(subject).strip(),
            str(message).strip(),
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM contact_messages WHERE id = %s LIMIT 1", (cid,), conn=conn)
    return map_contact_message_row(row)


def list_contact_messages(conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    rows = query_all("SELECT * FROM contact_messages ORDER BY created_at DESC", conn=conn)
    return [m for r in rows if (m := map_contact_message_row(r)) is not None]


def find_contact_message_by_id(
    contact_id: Optional[str], conn: Optional[Connection] = None, lock: bool = False
) -> Optional[Dict[str, Any]]:
    cid = to_id_str(contact_id)
    if not cid:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(
        f"SELECT * FROM contact_messages WHERE id = %s LIMIT 1{lock_sql}",
        (cid,),
        conn=conn,
    )
    return map_contact_message_row(row)


def update_contact_message_status(
    contact_id: str, status: str, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    cid = to_id_str(contact_id)
    execute("UPDATE contact_messages SET status = %s WHERE id = %s", (str(status), cid), conn=conn)
    return find_contact_message_by_id(cid, conn=conn)


def find_recent_duplicate_enquiry(
    email: str, subject: str, message: str, since_date: datetime, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    row = query_one(
        """SELECT * FROM enquiries
           WHERE email = %s AND subject = %s AND message = %s AND created_at >= %s
           ORDER BY created_at DESC LIMIT 1""",
        (str(email).lower().strip(), str(subject).strip(), str(message).strip(), to_dt_or_none(since_date)),
        conn=conn,
    )
    if not row:
        return None
    h_map = _load_history_map_for_enquiries([row["id"]], conn=conn)
    return map_enquiry_row(row, h_map.get(row["id"], []))


def find_enquiry_by_id(
    enquiry_id: Optional[str], conn: Optional[Connection] = None, lock: bool = False
) -> Optional[Dict[str, Any]]:
    eid = to_id_str(enquiry_id)
    if not eid:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(
        f"SELECT * FROM enquiries WHERE id = %s LIMIT 1{lock_sql}",
        (eid,),
        conn=conn,
    )
    if not row:
        return None
    h_map = _load_history_map_for_enquiries([row["id"]], conn=conn)
    return map_enquiry_row(row, h_map.get(row["id"], []))


def find_enquiry_by_legacy_contact_id(
    legacy_contact_id: Optional[str], conn: Optional[Connection] = None, lock: bool = False
) -> Optional[Dict[str, Any]]:
    cid = to_id_str(legacy_contact_id)
    if not cid:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(
        f"SELECT * FROM enquiries WHERE legacy_contact_message_id = %s LIMIT 1{lock_sql}",
        (cid,),
        conn=conn,
    )
    if not row:
        return None
    h_map = _load_history_map_for_enquiries([row["id"]], conn=conn)
    return map_enquiry_row(row, h_map.get(row["id"], []))


def create_enquiry(
    name: str,
    email: str,
    message: str,
    legacy_contact_message_id: Optional[str] = None,
    phone: str = "",
    subject: str = "",
    course: str = "General Enquiry",
    status: str = "PENDING",
    history: Optional[List[Dict[str, Any]]] = None,
    created_at: Any = None,
    updated_at: Any = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    with transaction(conn) as tx:
        eid = new_record_id()
        now = utc_now_naive()
        created_ts = to_dt_or_none(created_at, now)
        updated_ts = to_dt_or_none(updated_at, created_ts)
        norm_status = normalize_enquiry_status(status)

        execute(
            """INSERT INTO enquiries (
                 id, legacy_contact_message_id, name, email, phone, subject, course, message, status, created_at, updated_at
               ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                eid,
                to_id_str(legacy_contact_message_id),
                str(name).strip(),
                str(email).lower().strip(),
                str(phone or ""),
                str(subject or ""),
                str(course or "General Enquiry"),
                str(message).strip(),
                norm_status,
                created_ts,
                updated_ts,
            ),
            conn=tx,
        )

        hist_items = history if history else [
            {
                "status": norm_status,
                "changedAt": created_ts,
                "changedBy": "SYSTEM",
                "note": "Enquiry submitted",
            }
        ]
        for h in hist_items:
            execute(
                """INSERT INTO enquiry_status_history (enquiry_id, status, changed_at, changed_by, note)
                   VALUES (%s, %s, %s, %s, %s)""",
                (
                    eid,
                    normalize_enquiry_status(h.get("status")),
                    to_dt_or_none(h.get("changedAt"), created_ts),
                    str(h.get("changedBy") or "SYSTEM"),
                    str(h.get("note") or ""),
                ),
                conn=tx,
            )

        return find_enquiry_by_id(eid, conn=tx)


def ensure_legacy_enquiry(
    contact_message: Dict[str, Any], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    with transaction(conn) as tx:
        existing = find_enquiry_by_legacy_contact_id(contact_message["id"], conn=tx, lock=True)
        if existing:
            return existing
        initial_status = "RESOLVED" if contact_message.get("status") == "RESOLVED" else "PENDING"
        return create_enquiry(
            legacy_contact_message_id=contact_message["id"],
            name=contact_message["name"],
            email=contact_message["email"],
            phone=contact_message.get("phone") or "",
            subject=contact_message.get("subject") or "General Enquiry",
            course=contact_message.get("subject") or "General Enquiry",
            message=contact_message["message"],
            status=initial_status,
            history=[
                {
                    "status": initial_status,
                    "changedAt": contact_message.get("createdAt") or utc_now_naive(),
                    "changedBy": "APPLICANT",
                    "note": "Contact enquiry submitted",
                }
            ],
            created_at=contact_message.get("createdAt"),
            updated_at=contact_message.get("updatedAt"),
            conn=tx,
        )


def list_enquiries(
    raw_status: str = "",
    search: str = "",
    date_from: str = "",
    date_to: str = "",
    conn: Optional[Connection] = None,
) -> List[Dict[str, Any]]:
    conditions: List[str] = []
    params: List[Any] = []

    status_upper = str(raw_status or "").strip().upper()
    if status_upper and status_upper != "ALL":
        vals = get_status_query_values(status_upper)
        conditions.append(f"status IN ({build_in_placeholders(vals)})")
        params.extend(vals)

    if date_from:
        start = to_dt_or_none(f"{date_from}T00:00:00.000Z")
        if start is None:
            raise ValueError("Invalid start date")
        conditions.append("created_at >= %s")
        params.append(start)

    if date_to:
        end = to_dt_or_none(f"{date_to}T23:59:59.999Z")
        if end is None:
            raise ValueError("Invalid end date")
        conditions.append("created_at <= %s")
        params.append(end)

    if search:
        pattern = f"%{escape_like_pattern(str(search).strip().lower())}%"
        conditions.append(
            r"""(LOWER(name) LIKE %s ESCAPE '\\' OR LOWER(email) LIKE %s ESCAPE '\\'
                 OR LOWER(phone) LIKE %s ESCAPE '\\' OR LOWER(subject) LIKE %s ESCAPE '\\'
                 OR LOWER(course) LIKE %s ESCAPE '\\' OR LOWER(message) LIKE %s ESCAPE '\\')"""
        )
        params.extend([pattern] * 6)

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    rows = query_all(
        f"SELECT * FROM enquiries {where_clause} ORDER BY created_at DESC",
        tuple(params),
        conn=conn,
    )
    h_map = _load_history_map_for_enquiries([r["id"] for r in rows], conn=conn)
    return [m for r in rows if (m := map_enquiry_row(r, h_map.get(r["id"], []))) is not None]


def append_enquiry_status_history(
    enquiry_id: str,
    status: str,
    changed_at: Any,
    changed_by: str,
    note: str,
    conn: Optional[Connection] = None,
) -> None:
    execute(
        """INSERT INTO enquiry_status_history (enquiry_id, status, changed_at, changed_by, note)
           VALUES (%s, %s, %s, %s, %s)""",
        (
            to_id_str(enquiry_id),
            normalize_enquiry_status(status),
            to_dt_or_none(changed_at, utc_now_naive()),
            str(changed_by or "SYSTEM"),
            str(note or ""),
        ),
        conn=conn,
    )


def sync_enquiry_status_tx(
    enquiry_id: str, next_status: str, changed_by: str, note: str
) -> Optional[Dict[str, Any]]:
    with transaction() as tx:
        eid = to_id_str(enquiry_id)
        raw_enq = query_one("SELECT * FROM enquiries WHERE id = %s LIMIT 1 FOR UPDATE", (eid,), conn=tx)
        if not raw_enq:
            return None
        h_map = _load_history_map_for_enquiries([eid], conn=tx)
        existing_hist = h_map.get(eid, [])
        previous_status = normalize_enquiry_status(raw_enq.get("status"))

        changed = False
        if previous_status != next_status or note:
            execute("UPDATE enquiries SET status = %s WHERE id = %s", (next_status, eid), conn=tx)
            if not existing_hist:
                append_enquiry_status_history(
                    eid,
                    previous_status,
                    raw_enq.get("created_at") or utc_now_naive(),
                    "SYSTEM",
                    "Initial enquiry logged",
                    conn=tx,
                )
            append_enquiry_status_history(
                eid,
                next_status,
                utc_now_naive(),
                changed_by,
                note or f"Status updated from {previous_status} to {next_status}",
                conn=tx,
            )
            if raw_enq.get("legacy_contact_message_id"):
                execute(
                    "UPDATE contact_messages SET status = %s WHERE id = %s",
                    ("RESOLVED" if next_status == "RESOLVED" else "NEW", raw_enq["legacy_contact_message_id"]),
                    conn=tx,
                )
            changed = True

        updated = find_enquiry_by_id(eid, conn=tx)
        return {
            "enquiry": updated,
            "previousStatus": previous_status,
            "nextStatus": next_status,
            "changed": changed,
        }


def find_latest_enquiry_for_user(
    user_id: Optional[str],
    email: Optional[str],
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    """Return the newest contact/course enquiry associated with the user ID or email, if any."""
    uid = to_id_str(user_id)
    clean_email = empty_to_null(email)
    norm_email = clean_email.lower() if clean_email else None

    if uid and norm_email:
        row = query_one(
            """SELECT e.*
               FROM enquiries e
               LEFT JOIN contact_messages cm ON cm.id = e.legacy_contact_message_id
               WHERE cm.user_id = %s OR LOWER(e.email) = %s
               ORDER BY e.created_at DESC
               LIMIT 1""",
            (uid, norm_email),
            conn=conn,
        )
    elif uid:
        row = query_one(
            """SELECT e.*
               FROM enquiries e
               INNER JOIN contact_messages cm ON cm.id = e.legacy_contact_message_id
               WHERE cm.user_id = %s
               ORDER BY e.created_at DESC
               LIMIT 1""",
            (uid,),
            conn=conn,
        )
    elif norm_email:
        row = query_one(
            "SELECT * FROM enquiries WHERE LOWER(email) = %s ORDER BY created_at DESC LIMIT 1",
            (norm_email,),
            conn=conn,
        )
    else:
        return None

    if not row:
        return None
    h_map = _load_history_map_for_enquiries([row["id"]], conn=conn)
    return map_enquiry_row(row, h_map.get(row["id"], []))
