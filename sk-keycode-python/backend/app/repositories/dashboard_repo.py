"""Admin dashboard SQL aggregates, listings, and recent record queries."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import query_all, query_one
from ..utils.ids import escape_like_pattern, to_dt_or_none
from .user_repo import map_user_row

_MONTH_ABBR = ("", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


def list_official_students(conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    rows = query_all(
        """SELECT * FROM users
           WHERE role = 'STUDENT' AND is_official_student = 1
           ORDER BY official_registered_at DESC, created_at DESC""",
        conn=conn,
    )
    return [m for r in rows if (m := map_user_row(r)) is not None]


def list_all_users(conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    rows = query_all(
        "SELECT * FROM users ORDER BY official_registered_at DESC, created_at DESC",
        conn=conn,
    )
    return [m for r in rows if (m := map_user_row(r)) is not None]


def list_self_registered_students(
    status: str = "",
    date_from: str = "",
    date_to: str = "",
    q: str = "",
    conn: Optional[Connection] = None,
) -> List[Dict[str, Any]]:
    conditions = [
        "role = 'STUDENT'",
        "(is_self_registered = 1 OR is_official_student = 0 OR registration_id IS NOT NULL)",
    ]
    params: List[Any] = []

    if status:
        conditions.append("status = %s")
        params.append(str(status))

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

    if q:
        pattern = f"%{escape_like_pattern(str(q).strip().lower())}%"
        conditions.append(
            r"""(LOWER(name) LIKE %s ESCAPE '\\' OR LOWER(COALESCE(first_name, '')) LIKE %s ESCAPE '\\'
                 OR LOWER(COALESCE(last_name, '')) LIKE %s ESCAPE '\\' OR LOWER(email) LIKE %s ESCAPE '\\'
                 OR LOWER(COALESCE(registration_id, '')) LIKE %s ESCAPE '\\' OR LOWER(student_id) LIKE %s ESCAPE '\\')"""
        )
        params.extend([pattern] * 6)

    rows = query_all(
        f"SELECT * FROM users WHERE {' AND '.join(conditions)} ORDER BY created_at DESC",
        tuple(params),
        conn=conn,
    )
    return [m for r in rows if (m := map_user_row(r)) is not None]


def _counts_by_month_map(rows: List[Dict[str, Any]]) -> Dict[str, int]:
    out: Dict[str, int] = {}
    for row in rows:
        yr = int(row["yr"])
        mo = int(row["mo"])
        out[f"{yr}-{mo:02d}"] = int(row.get("cnt") or 0)
    return out


def get_admin_dashboard_data(conn: Optional[Connection] = None) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    yr = now.year
    mo = now.month - 11
    while mo <= 0:
        mo += 12
        yr -= 1
    month_start = datetime(yr, mo, 1)

    user_stats = query_one(
        """SELECT
             SUM(CASE WHEN role = 'STUDENT' AND is_self_registered = 1 THEN 1 ELSE 0 END) AS totalRegistrations,
             SUM(CASE WHEN role = 'STUDENT' AND is_official_student = 1 THEN 1 ELSE 0 END) AS officialStudents,
             SUM(CASE WHEN role = 'STUDENT' AND status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeStudents
           FROM users""",
        conn=conn,
    ) or {}

    enq_stats = query_one(
        """SELECT
             COUNT(*) AS totalContactEnquiries,
             SUM(CASE WHEN status IN ('PENDING', 'NEW') THEN 1 ELSE 0 END) AS pendingContactEnquiries,
             SUM(CASE WHEN status IN ('IN_PROGRESS', 'CONTACTED') THEN 1 ELSE 0 END) AS inProgressContactEnquiries,
             SUM(CASE WHEN status IN ('RESOLVED', 'CONVERTED', 'CLOSED') THEN 1 ELSE 0 END) AS resolvedContactEnquiries
           FROM enquiries""",
        conn=conn,
    ) or {}

    adm_stats = query_one(
        """SELECT
             COUNT(*) AS totalJoinUs,
             SUM(CASE WHEN status = 'IN_PROCESS' THEN 1 ELSE 0 END) AS pendingJoinUs,
             SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) AS approvedJoinUs,
             SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejectedJoinUs
           FROM admissions""",
        conn=conn,
    ) or {}

    reg_months = query_all(
        """SELECT YEAR(created_at) AS yr, MONTH(created_at) AS mo, COUNT(*) AS cnt
           FROM users WHERE role = 'STUDENT' AND is_self_registered = 1 AND created_at >= %s
           GROUP BY yr, mo""",
        (month_start,),
        conn=conn,
    )
    off_months = query_all(
        """SELECT YEAR(COALESCE(official_registered_at, created_at)) AS yr,
                  MONTH(COALESCE(official_registered_at, created_at)) AS mo,
                  COUNT(*) AS cnt
           FROM users
           WHERE role = 'STUDENT' AND is_official_student = 1 AND COALESCE(official_registered_at, created_at) >= %s
           GROUP BY yr, mo""",
        (month_start,),
        conn=conn,
    )
    enq_months = query_all(
        """SELECT YEAR(created_at) AS yr, MONTH(created_at) AS mo, COUNT(*) AS cnt
           FROM enquiries WHERE created_at >= %s
           GROUP BY yr, mo""",
        (month_start,),
        conn=conn,
    )
    adm_months = query_all(
        """SELECT YEAR(submitted_at) AS yr, MONTH(submitted_at) AS mo, COUNT(*) AS cnt
           FROM admissions WHERE submitted_at >= %s
           GROUP BY yr, mo""",
        (month_start,),
        conn=conn,
    )

    recent_reg_rows = query_all(
        """SELECT id, student_id, registration_id, first_name, middle_name, last_name, name, email, status, created_at
           FROM users
           WHERE role = 'STUDENT' AND is_self_registered = 1
           ORDER BY created_at DESC LIMIT 5""",
        conn=conn,
    )
    recent_enq_rows = query_all(
        """SELECT id, name, email, phone, subject, course, status, created_at
           FROM enquiries ORDER BY created_at DESC LIMIT 5""",
        conn=conn,
    )
    recent_adm_rows = query_all(
        """SELECT id, application_id, full_name, email, mobile, course, batch_timing, status, submitted_at
           FROM admissions ORDER BY submitted_at DESC LIMIT 5""",
        conn=conn,
    )

    reg_counts = _counts_by_month_map(reg_months)
    off_counts = _counts_by_month_map(off_months)
    enq_counts = _counts_by_month_map(enq_months)
    join_counts = _counts_by_month_map(adm_months)

    monthly: List[Dict[str, Any]] = []
    cur_yr, cur_mo = month_start.year, month_start.month
    for _ in range(12):
        key = f"{cur_yr}-{cur_mo:02d}"
        monthly.append(
            {
                "month": key,
                "label": _MONTH_ABBR[cur_mo],
                "registrations": reg_counts.get(key, 0),
                "officialStudents": off_counts.get(key, 0),
                "enquiries": enq_counts.get(key, 0) + join_counts.get(key, 0),
                "joinUs": join_counts.get(key, 0),
            }
        )
        cur_mo += 1
        if cur_mo > 12:
            cur_mo = 1
            cur_yr += 1

    return {
        "counts": {
            "totalRegistrations": int(user_stats.get("totalRegistrations") or 0),
            "officialStudents": int(user_stats.get("officialStudents") or 0),
            "activeStudents": int(user_stats.get("activeStudents") or 0),
            "totalContactEnquiries": int(enq_stats.get("totalContactEnquiries") or 0),
            "pendingContactEnquiries": int(enq_stats.get("pendingContactEnquiries") or 0),
            "inProgressContactEnquiries": int(enq_stats.get("inProgressContactEnquiries") or 0),
            "resolvedContactEnquiries": int(enq_stats.get("resolvedContactEnquiries") or 0),
            "totalJoinUs": int(adm_stats.get("totalJoinUs") or 0),
            "pendingJoinUs": int(adm_stats.get("pendingJoinUs") or 0),
            "approvedJoinUs": int(adm_stats.get("approvedJoinUs") or 0),
            "rejectedJoinUs": int(adm_stats.get("rejectedJoinUs") or 0),
        },
        "monthly": monthly,
        "recentRegistrations": [
            {
                "id": u["id"],
                "studentId": u["student_id"],
                "registrationId": u.get("registration_id") or u["student_id"],
                "firstName": u.get("first_name") or None,
                "middleName": u.get("middle_name") or None,
                "lastName": u.get("last_name") or None,
                "name": u["name"],
                "email": u["email"],
                "status": u["status"],
                "createdAt": u["created_at"],
            }
            for u in recent_reg_rows
        ],
        "recentEnquiriesRaw": [
            {
                "id": e["id"],
                "name": e["name"],
                "email": e["email"],
                "phone": e.get("phone") or "",
                "subject": e.get("subject") or e.get("course") or "General Enquiry",
                "course": e.get("course"),
                "status": e["status"],
                "createdAt": e["created_at"],
            }
            for e in recent_enq_rows
        ],
        "recentAdmissionsRaw": [
            {
                "id": a["id"],
                "applicationId": a["application_id"],
                "fullName": a["full_name"],
                "email": a["email"],
                "mobile": a["mobile"],
                "course": a["course"],
                "batchTiming": a["batch_timing"],
                "status": a["status"],
                "submittedAt": a["submitted_at"],
            }
            for a in recent_adm_rows
        ],
    }
