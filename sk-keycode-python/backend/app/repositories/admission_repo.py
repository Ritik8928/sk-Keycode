"""Admissions (Join Us) repository."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import empty_to_null, new_record_id, to_dt_or_none, to_id_str, utc_now_naive


def map_admission_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "applicationId": row["application_id"],
        "submittedByUserId": row.get("submitted_by_user_id") or None,
        "fullName": row["full_name"],
        "fatherName": row["father_name"],
        "motherName": row.get("mother_name") or None,
        "dob": row["dob"],
        "gender": row["gender"],
        "email": row["email"],
        "mobile": row["mobile"],
        "whatsapp": row.get("whatsapp") or None,
        "address": row["address"],
        "city": row["city"],
        "state": row["state"],
        "pincode": row["pincode"],
        "course": row["course"],
        "batchTiming": row["batch_timing"],
        "education": row["education"],
        "source": row.get("source") or None,
        "message": row.get("message") or None,
        "status": row["status"],
        "submittedAt": row["submitted_at"],
        "decidedAt": row.get("decided_at") or None,
        "decidedBy": row.get("decided_by") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def generate_next_application_id(conn: Optional[Connection] = None) -> str:
    rows = query_all(
        "SELECT application_id FROM admissions WHERE application_id REGEXP '^APP[0-9]+$'",
        conn=conn,
    )
    max_serial = 0
    for r in rows:
        app_id = r.get("application_id")
        if isinstance(app_id, str) and app_id.startswith("APP") and app_id[3:].isdigit():
            max_serial = max(max_serial, int(app_id[3:]))

    serial = max_serial + 1
    while True:
        candidate = f"APP{serial:05d}"
        exists = query_one(
            "SELECT 1 AS found FROM admissions WHERE application_id = %s LIMIT 1",
            (candidate,),
            conn=conn,
        )
        if not exists:
            return candidate
        serial += 1


def find_recent_duplicate_admission(
    email: str,
    mobile: str,
    course: str,
    since_date: datetime,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    row = query_one(
        """SELECT * FROM admissions
           WHERE email = %s AND mobile = %s AND course = %s AND submitted_at >= %s
           ORDER BY submitted_at DESC LIMIT 1""",
        (str(email).lower().strip(), str(mobile).strip(), str(course), to_dt_or_none(since_date)),
        conn=conn,
    )
    return map_admission_row(row)


def create_admission(fields: Dict[str, Any], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    rec_id = to_id_str(fields.get("id")) or new_record_id()
    submitted_at = to_dt_or_none(fields.get("submittedAt"), utc_now_naive())
    execute(
        """INSERT INTO admissions (
             id, application_id, submitted_by_user_id, full_name, father_name, mother_name,
             dob, gender, email, mobile, whatsapp, address, city, state, pincode,
             course, batch_timing, education, source, message, status, submitted_at
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            rec_id,
            str(fields["applicationId"]).strip(),
            to_id_str(fields.get("submittedByUserId")),
            str(fields["fullName"]).strip(),
            str(fields["fatherName"]).strip(),
            empty_to_null(fields.get("motherName")),
            to_dt_or_none(fields["dob"]),
            str(fields["gender"]),
            str(fields["email"]).lower().strip(),
            str(fields["mobile"]).strip(),
            empty_to_null(fields.get("whatsapp")),
            str(fields["address"]).strip(),
            str(fields["city"]).strip(),
            str(fields["state"]).strip(),
            str(fields["pincode"]).strip(),
            str(fields["course"]),
            str(fields["batchTiming"]),
            str(fields["education"]),
            empty_to_null(fields.get("source")),
            empty_to_null(fields.get("message")),
            fields.get("status") or "IN_PROCESS",
            submitted_at,
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM admissions WHERE id = %s LIMIT 1", (rec_id,), conn=conn)
    return map_admission_row(row)


def list_admissions(status: Optional[str] = None, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    if status:
        rows = query_all(
            "SELECT * FROM admissions WHERE status = %s ORDER BY submitted_at DESC",
            (str(status),),
            conn=conn,
        )
    else:
        rows = query_all("SELECT * FROM admissions ORDER BY submitted_at DESC", conn=conn)
    return [m for r in rows if (m := map_admission_row(r)) is not None]


def find_admission_by_application_id(
    application_id: Optional[str],
    conn: Optional[Connection] = None,
    lock: bool = False,
) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(application_id)
    if not clean:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(
        f"SELECT * FROM admissions WHERE application_id = %s LIMIT 1{lock_sql}",
        (clean,),
        conn=conn,
    )
    return map_admission_row(row)


def update_admission_status(
    application_id: str,
    status: str,
    decided_at: Optional[datetime],
    decided_by: Optional[str],
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    execute(
        "UPDATE admissions SET status = %s, decided_at = %s, decided_by = %s WHERE application_id = %s",
        (str(status), to_dt_or_none(decided_at, utc_now_naive()), empty_to_null(decided_by), str(application_id)),
        conn=conn,
    )
    return find_admission_by_application_id(application_id, conn=conn)
