"""Users, profiles, portfolios, companion docs, and cascade management repository."""

from typing import Any, Callable, Dict, List, Optional, Tuple
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import (
    build_in_placeholders,
    dedupe_strings_ci,
    empty_to_null,
    new_record_id,
    to_dt_or_none,
    to_id_str,
    utc_now_naive,
)


def map_user_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "legacyId": row.get("legacy_id") or None,
        "studentId": row["student_id"],
        "registrationId": row.get("registration_id") or None,
        "officialStudentId": row.get("official_student_id") or None,
        "adminUserId": row.get("admin_user_id") or None,
        "firstName": row.get("first_name") or None,
        "middleName": row.get("middle_name") or None,
        "lastName": row.get("last_name") or None,
        "name": row["name"],
        "email": row["email"],
        "passwordHash": row["password_hash"],
        "authProvider": row.get("auth_provider") or "local",
        "hasPassword": bool(row.get("has_password")),
        "role": row.get("role") or "STUDENT",
        "isSelfRegistered": bool(row.get("is_self_registered")),
        "isOfficialStudent": bool(row.get("is_official_student")),
        "officialRegisteredAt": row.get("official_registered_at") or None,
        "status": row.get("status") or "ACTIVE",
        "lastLoginAt": row.get("last_login_at") or None,
        "passwordChangedAt": row.get("password_changed_at") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_profile_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "userId": row["user_id"],
        "studentId": row["student_id"],
        "registrationId": row.get("registration_id") or None,
        "officialStudentId": row.get("official_student_id") or None,
        "applicationId": row.get("application_id") or None,
        "firstName": row.get("first_name") or None,
        "middleName": row.get("middle_name") or None,
        "lastName": row.get("last_name") or None,
        "fullName": row["full_name"],
        "fatherName": row.get("father_name") or None,
        "motherName": row.get("mother_name") or None,
        "dob": row.get("dob") or None,
        "gender": row.get("gender") or None,
        "email": row["email"],
        "phone": row.get("phone") or None,
        "whatsapp": row.get("whatsapp") or None,
        "address": row.get("address") or None,
        "city": row.get("city") or None,
        "state": row.get("state") or None,
        "pincode": row.get("pincode") or None,
        "course": row.get("course") or None,
        "batchTiming": row.get("batch_timing") or None,
        "education": row.get("education") or None,
        "source": row.get("source") or None,
        "admissionMessage": row.get("admission_message") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_portfolio_row(
    row: Optional[Dict[str, Any]], children: Optional[Dict[str, Any]] = None
) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    ch = children or {}
    return {
        "id": row["id"],
        "_id": row["id"],
        "userId": row["user_id"],
        "studentId": row["student_id"],
        "studentName": row["student_name"],
        "email": row["email"],
        "profilePhoto": row.get("profile_photo") or "",
        "contactInfo": {
            "phone": row.get("contact_phone") or "",
            "whatsapp": row.get("contact_whatsapp") or "",
            "city": row.get("contact_city") or "",
            "state": row.get("contact_state") or "",
            "githubUrl": row.get("github_url") or "",
            "linkedinUrl": row.get("linkedin_url") or "",
            "websiteUrl": row.get("website_url") or "",
        },
        "headline": row.get("headline") or "",
        "portfolioDescription": row.get("portfolio_description") or "",
        "skills": ch.get("skills") or [],
        "programmingLanguages": ch.get("programmingLanguages") or [],
        "certificates": [
            {
                "id": c["id"],
                "_id": c["id"],
                "certificateUuid": c.get("certificate_uuid") or "",
                "title": c["title"],
                "issuer": c.get("issuer") or "SK Classes",
                "courseName": c.get("course_name") or "",
                "teacherName": c.get("teacher_name") or "Sahil Khan",
                "issueDate": c.get("issue_date") or "",
                "solvedCount": int(c.get("solved_count") or 0),
                "credentialUrl": c.get("credential_url") or "",
            }
            for c in (ch.get("certificates") or [])
        ],
        "educationDetails": [
            {
                "id": ed["id"],
                "_id": ed["id"],
                "degree": ed["degree"],
                "institution": ed.get("institution") or "",
                "year": ed.get("year") or "",
                "grade": ed.get("grade") or "",
            }
            for ed in (ch.get("educationDetails") or [])
        ],
        "isPublic": bool(row.get("is_public")),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_project_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "legacyId": row.get("legacy_id") or None,
        "userId": row["user_id"],
        "portfolioId": row.get("portfolio_id") or None,
        "title": row["title"],
        "description": row["description"],
        "techStack": row["tech_stack"],
        "repoUrl": row.get("repo_url") or None,
        "liveUrl": row.get("live_url") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_progress_row(
    row: Optional[Dict[str, Any]], children: Optional[Dict[str, Any]] = None
) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    ch = children or {}
    streak_days = row.get("streak_days")
    return {
        "id": row["id"],
        "_id": row["id"],
        "userId": row["user_id"],
        "streakDays": int(streak_days) if streak_days is not None else 1,
        "lastActiveDate": row["last_active_date"],
        "totalSolved": int(row.get("total_solved") or 0),
        "totalNotesRead": int(row.get("total_notes_read") or 0),
        "xp": int(row.get("xp") or 0),
        "completedLessons": ch.get("completedLessons") or [],
        "solvedProblems": ch.get("solvedProblems") or [],
        "activities": ch.get("activities") or [],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_admission_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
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


def find_by_id(user_id: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    clean = to_id_str(user_id)
    if not clean:
        return None
    row = query_one("SELECT * FROM users WHERE id = %s LIMIT 1", (clean,), conn=conn)
    return map_user_row(row)


def find_by_email(email: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    norm = empty_to_null(email)
    if not norm:
        return None
    row = query_one("SELECT * FROM users WHERE email = %s LIMIT 1", (norm.lower(),), conn=conn)
    return map_user_row(row)


def find_by_any_student_id(sid: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(sid)
    if not clean:
        return None
    upper = clean.upper()
    row = query_one(
        """SELECT * FROM users
           WHERE student_id = %s OR UPPER(student_id) = %s OR UPPER(registration_id) = %s OR UPPER(official_student_id) = %s
           LIMIT 1""",
        (clean, upper, upper, upper),
        conn=conn,
    )
    return map_user_row(row)


def find_by_login_identifier(
    raw_id: Optional[str],
    login_type: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(raw_id)
    if not clean:
        return None
    if login_type == "ADMIN":
        row = query_one(
            """SELECT * FROM users
               WHERE role = 'ADMIN'
                 AND (admin_user_id = %s OR student_id = %s OR UPPER(student_id) = %s OR LOWER(email) = LOWER(%s))
               LIMIT 1""",
            (clean, clean, clean.upper(), clean),
            conn=conn,
        )
        return map_user_row(row)
    if "@" in clean:
        return find_by_email(clean, conn=conn)
    upper = clean.upper()
    row = query_one(
        """SELECT * FROM users
           WHERE UPPER(student_id) = %s OR UPPER(registration_id) = %s OR UPPER(official_student_id) = %s OR student_id = %s OR admin_user_id = %s
           LIMIT 1""",
        (upper, upper, upper, clean, clean),
        conn=conn,
    )
    return map_user_row(row)


def find_admin_account(
    fixed_admin_user_id: Optional[str] = None, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    if fixed_admin_user_id:
        row = query_one(
            "SELECT * FROM users WHERE role = 'ADMIN' AND (admin_user_id = %s OR student_id = %s) LIMIT 1",
            (fixed_admin_user_id, fixed_admin_user_id),
            conn=conn,
        )
        if row:
            return map_user_row(row)
    row = query_one("SELECT * FROM users WHERE role = 'ADMIN' ORDER BY created_at ASC LIMIT 1", conn=conn)
    return map_user_row(row)


def exists_email(
    email: Optional[str], exclude_user_id: Optional[str] = None, conn: Optional[Connection] = None
) -> bool:
    norm = empty_to_null(email)
    if not norm:
        return False
    lowered = norm.lower()
    if exclude_user_id:
        row = query_one(
            "SELECT 1 AS found FROM users WHERE email = %s AND id <> %s LIMIT 1",
            (lowered, to_id_str(exclude_user_id)),
            conn=conn,
        )
    else:
        row = query_one("SELECT 1 AS found FROM users WHERE email = %s LIMIT 1", (lowered,), conn=conn)
    return row is not None


def exists_phone(
    phone: Optional[str], exclude_user_id: Optional[str] = None, conn: Optional[Connection] = None
) -> bool:
    clean = empty_to_null(phone)
    if not clean:
        return False
    if exclude_user_id:
        uid = to_id_str(exclude_user_id)
        if query_one(
            "SELECT 1 AS found FROM student_profiles WHERE phone = %s AND user_id <> %s LIMIT 1",
            (clean, uid),
            conn=conn,
        ):
            return True
        if query_one(
            "SELECT 1 AS found FROM portfolios WHERE contact_phone = %s AND user_id <> %s LIMIT 1",
            (clean, uid),
            conn=conn,
        ):
            return True
        return False
    if query_one("SELECT 1 AS found FROM student_profiles WHERE phone = %s LIMIT 1", (clean,), conn=conn):
        return True
    if query_one("SELECT 1 AS found FROM portfolios WHERE contact_phone = %s LIMIT 1", (clean,), conn=conn):
        return True
    return False


def exists_student_identifier(candidate: Optional[str], conn: Optional[Connection] = None) -> bool:
    clean = empty_to_null(candidate)
    if not clean:
        return False
    row = query_one(
        "SELECT 1 AS found FROM users WHERE student_id = %s OR registration_id = %s OR official_student_id = %s LIMIT 1",
        (clean, clean, clean),
        conn=conn,
    )
    return row is not None


def count_students(conn: Optional[Connection] = None) -> int:
    row = query_one("SELECT COUNT(*) AS cnt FROM users WHERE role = 'STUDENT'", conn=conn)
    return int((row or {}).get("cnt") or 0)


def count_admins(conn: Optional[Connection] = None, lock: bool = False) -> int:
    suffix = " FOR UPDATE" if lock else ""
    row = query_one(f"SELECT COUNT(*) AS cnt FROM users WHERE role = 'ADMIN'{suffix}", conn=conn)
    return int((row or {}).get("cnt") or 0)


def create_user(fields: Dict[str, Any], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    uid = to_id_str(fields.get("id")) or new_record_id()
    auth_provider = fields.get("authProvider")
    if auth_provider not in ("local", "google", "both"):
        auth_provider = "local"
    role = "ADMIN" if fields.get("role") == "ADMIN" else "STUDENT"
    status = fields.get("status") if fields.get("status") in ("ACTIVE", "INACTIVE", "SUSPENDED") else "ACTIVE"

    execute(
        """INSERT INTO users (
             id, legacy_id, student_id, registration_id, official_student_id, admin_user_id,
             first_name, middle_name, last_name, name, email, password_hash, auth_provider,
             has_password, role, is_self_registered, is_official_student, official_registered_at,
             status, last_login_at, password_changed_at
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            uid,
            empty_to_null(fields.get("legacyId")),
            str(fields["studentId"]).strip(),
            empty_to_null(fields.get("registrationId")),
            empty_to_null(fields.get("officialStudentId")),
            empty_to_null(fields.get("adminUserId")),
            empty_to_null(fields.get("firstName")),
            empty_to_null(fields.get("middleName")),
            empty_to_null(fields.get("lastName")),
            str(fields["name"]).strip(),
            str(fields["email"]).lower().strip(),
            str(fields["passwordHash"]),
            auth_provider,
            0 if fields.get("hasPassword") is False else 1,
            role,
            1 if fields.get("isSelfRegistered") else 0,
            1 if fields.get("isOfficialStudent") else 0,
            to_dt_or_none(fields.get("officialRegisteredAt")),
            status,
            to_dt_or_none(fields.get("lastLoginAt")),
            to_dt_or_none(fields.get("passwordChangedAt")),
        ),
        conn=conn,
    )
    return find_by_id(uid, conn=conn)


_USER_UPDATE_MAP: Dict[str, Tuple[str, Callable[[Any], Any]]] = {
    "studentId": ("student_id", lambda v: str(v).strip()),
    "registrationId": ("registration_id", empty_to_null),
    "officialStudentId": ("official_student_id", empty_to_null),
    "adminUserId": ("admin_user_id", empty_to_null),
    "firstName": ("first_name", empty_to_null),
    "middleName": ("middle_name", empty_to_null),
    "lastName": ("last_name", empty_to_null),
    "name": ("name", lambda v: str(v).strip()),
    "email": ("email", lambda v: str(v).lower().strip()),
    "passwordHash": ("password_hash", lambda v: str(v)),
    "authProvider": ("auth_provider", lambda v: v),
    "hasPassword": ("has_password", lambda v: 1 if v else 0),
    "role": ("role", lambda v: v),
    "isSelfRegistered": ("is_self_registered", lambda v: 1 if v else 0),
    "isOfficialStudent": ("is_official_student", lambda v: 1 if v else 0),
    "officialRegisteredAt": ("official_registered_at", to_dt_or_none),
    "status": ("status", lambda v: v),
    "lastLoginAt": ("last_login_at", to_dt_or_none),
    "passwordChangedAt": ("password_changed_at", to_dt_or_none),
}


def update_user_by_id(
    user_id: Optional[str], updates: Dict[str, Any], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    clean_id = to_id_str(user_id)
    if not clean_id:
        return None
    sets: List[str] = []
    params: List[Any] = []
    for prop, val in (updates or {}).items():
        if val is None and prop not in (
            "registrationId",
            "officialStudentId",
            "adminUserId",
            "firstName",
            "middleName",
            "lastName",
            "officialRegisteredAt",
            "lastLoginAt",
            "passwordChangedAt",
        ):
            continue
        spec = _USER_UPDATE_MAP.get(prop)
        if not spec:
            continue
        sets.append(f"`{spec[0]}` = %s")
        params.append(spec[1](val))
    if not sets:
        return find_by_id(clean_id, conn=conn)
    params.append(clean_id)
    execute(f"UPDATE users SET {', '.join(sets)} WHERE id = %s", tuple(params), conn=conn)
    return find_by_id(clean_id, conn=conn)


def list_student_ids_matching_pattern(
    pattern: str, conn: Optional[Connection] = None
) -> List[Dict[str, Optional[str]]]:
    rows = query_all(
        """SELECT student_id, registration_id, official_student_id
           FROM users
           WHERE student_id REGEXP %s OR registration_id REGEXP %s OR official_student_id REGEXP %s""",
        (pattern, pattern, pattern),
        conn=conn,
    )
    return [
        {
            "studentId": r["student_id"],
            "registrationId": r.get("registration_id"),
            "officialStudentId": r.get("official_student_id"),
        }
        for r in rows
    ]


def load_portfolio_children_batch(
    portfolio_ids: List[str], conn: Optional[Connection] = None
) -> Dict[str, Dict[str, List[Any]]]:
    if not portfolio_ids:
        return {
            "skillsByPort": {},
            "langsByPort": {},
            "certsByPort": {},
            "eduByPort": {},
        }
    ph = build_in_placeholders(portfolio_ids)
    args = tuple(portfolio_ids)
    skill_rows = query_all(
        f"SELECT portfolio_id, skill_name FROM portfolio_skills WHERE portfolio_id IN ({ph}) ORDER BY sort_order ASC, id ASC",
        args,
        conn=conn,
    )
    lang_rows = query_all(
        f"SELECT portfolio_id, language_name FROM portfolio_languages WHERE portfolio_id IN ({ph}) ORDER BY sort_order ASC, id ASC",
        args,
        conn=conn,
    )
    cert_rows = query_all(
        f"SELECT * FROM portfolio_certificates WHERE portfolio_id IN ({ph}) ORDER BY sort_order ASC",
        args,
        conn=conn,
    )
    edu_rows = query_all(
        f"SELECT * FROM portfolio_education_details WHERE portfolio_id IN ({ph}) ORDER BY sort_order ASC",
        args,
        conn=conn,
    )

    skills_by_port: Dict[str, List[str]] = {}
    for r in skill_rows:
        skills_by_port.setdefault(r["portfolio_id"], []).append(r["skill_name"])

    langs_by_port: Dict[str, List[str]] = {}
    for r in lang_rows:
        langs_by_port.setdefault(r["portfolio_id"], []).append(r["language_name"])

    certs_by_port: Dict[str, List[Dict[str, Any]]] = {}
    for r in cert_rows:
        certs_by_port.setdefault(r["portfolio_id"], []).append(r)

    edu_by_port: Dict[str, List[Dict[str, Any]]] = {}
    for r in edu_rows:
        edu_by_port.setdefault(r["portfolio_id"], []).append(r)

    return {
        "skillsByPort": skills_by_port,
        "langsByPort": langs_by_port,
        "certsByPort": certs_by_port,
        "eduByPort": edu_by_port,
    }


def _ensure_portfolio_children_on_insert(
    conn: Connection, portfolio_id: str, extra: Dict[str, Any]
) -> None:
    for idx, skill in enumerate(dedupe_strings_ci(extra.get("skills"))):
        execute(
            "INSERT IGNORE INTO portfolio_skills (portfolio_id, skill_name, sort_order) VALUES (%s, %s, %s)",
            (portfolio_id, skill[:120], idx),
            conn=conn,
        )

    for idx, lang in enumerate(dedupe_strings_ci(extra.get("programmingLanguages"))):
        execute(
            "INSERT IGNORE INTO portfolio_languages (portfolio_id, language_name, sort_order) VALUES (%s, %s, %s)",
            (portfolio_id, lang[:120], idx),
            conn=conn,
        )

    certs = extra.get("certificates") if isinstance(extra.get("certificates"), list) else []
    for idx, cert in enumerate(certs):
        execute(
            """INSERT INTO portfolio_certificates
               (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                to_id_str(cert.get("id") or cert.get("_id")) or new_record_id(),
                portfolio_id,
                str(cert.get("certificateUuid") or ""),
                str(cert.get("title") or ""),
                str(cert.get("issuer") or "SK Classes"),
                str(cert.get("courseName") or ""),
                str(cert.get("teacherName") or "Sahil Khan"),
                str(cert.get("issueDate") or ""),
                int(cert.get("solvedCount") or 0),
                str(cert.get("credentialUrl") or ""),
                idx,
            ),
            conn=conn,
        )

    if isinstance(extra.get("educationDetails"), list):
        edus = extra["educationDetails"]
    elif extra.get("education"):
        edus = [{"degree": extra["education"], "institution": "", "year": "", "grade": ""}]
    else:
        edus = []

    for idx, ed in enumerate(edus):
        execute(
            """INSERT INTO portfolio_education_details
               (id, portfolio_id, degree, institution, year, grade, sort_order)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (
                to_id_str(ed.get("id") or ed.get("_id")) or new_record_id(),
                portfolio_id,
                str(ed.get("degree") or ""),
                str(ed.get("institution") or ""),
                str(ed.get("year") or ""),
                str(ed.get("grade") or ""),
                idx,
            ),
            conn=conn,
        )


def find_profile_by_user_id(
    user_id: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return None
    row = query_one("SELECT * FROM student_profiles WHERE user_id = %s LIMIT 1", (uid,), conn=conn)
    return map_profile_row(row)


def add_portfolio_certificate(
    portfolio_id: str, cert: Dict[str, Any], conn: Optional[Connection] = None
) -> Dict[str, Any]:
    pid = to_id_str(portfolio_id)
    cid = to_id_str(cert.get("id") or cert.get("_id")) or new_record_id()
    max_row = query_one(
        "SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM portfolio_certificates WHERE portfolio_id = %s",
        (pid,),
        conn=conn,
    )
    next_order = int((max_row or {}).get("maxOrder", -1)) + 1
    execute(
        """INSERT INTO portfolio_certificates
           (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            cid,
            pid,
            str(cert.get("certificateUuid") or ""),
            str(cert.get("title") or ""),
            str(cert.get("issuer") or "SK Classes"),
            str(cert.get("courseName") or ""),
            str(cert.get("teacherName") or "Sahil Khan"),
            str(cert.get("issueDate") or ""),
            int(cert.get("solvedCount") or 0),
            str(cert.get("credentialUrl") or ""),
            next_order,
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM portfolio_certificates WHERE id = %s LIMIT 1", (cid,), conn=conn)
    assert row is not None
    return {
        "id": row["id"],
        "_id": row["id"],
        "certificateUuid": row.get("certificate_uuid") or "",
        "title": row["title"],
        "issuer": row.get("issuer") or "SK Classes",
        "courseName": row.get("course_name") or "",
        "teacherName": row.get("teacher_name") or "Sahil Khan",
        "issueDate": row.get("issue_date") or "",
        "solvedCount": int(row.get("solved_count") or 0),
        "credentialUrl": row.get("credential_url") or "",
    }


def get_portfolio_by_user_id(
    user_id: Optional[str], conn: Optional[Connection] = None, lock: bool = False
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(f"SELECT * FROM portfolios WHERE user_id = %s LIMIT 1{lock_sql}", (uid,), conn=conn)
    if not row:
        return None
    children = load_portfolio_children_batch([row["id"]], conn=conn)
    return map_portfolio_row(
        row,
        {
            "skills": children["skillsByPort"].get(row["id"], []),
            "programmingLanguages": children["langsByPort"].get(row["id"], []),
            "certificates": children["certsByPort"].get(row["id"], []),
            "educationDetails": children["eduByPort"].get(row["id"], []),
        },
    )


def ensure_companion_docs(
    user: Dict[str, Any],
    extra: Optional[Dict[str, Any]] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user.get("id") or user.get("_id"))
    ex = extra or {}

    with transaction(conn) as tx:
        existing_prof = query_one(
            "SELECT id FROM student_profiles WHERE user_id = %s LIMIT 1", (uid,), conn=tx
        )
        if not existing_prof:
            execute(
                """INSERT INTO student_profiles (
                     id, user_id, student_id, registration_id, official_student_id, application_id,
                     first_name, middle_name, last_name, full_name, father_name, mother_name, dob, gender,
                     email, phone, whatsapp, address, city, state, pincode, course, batch_timing, education, source, admission_message
                   ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    new_record_id(),
                    uid,
                    user["studentId"],
                    empty_to_null(user.get("registrationId") or ex.get("registrationId")),
                    empty_to_null(user.get("officialStudentId") or ex.get("officialStudentId")),
                    empty_to_null(ex.get("applicationId")),
                    empty_to_null(user.get("firstName") or ex.get("firstName")),
                    empty_to_null(user.get("middleName") or ex.get("middleName")),
                    empty_to_null(user.get("lastName") or ex.get("lastName")),
                    user["name"],
                    empty_to_null(ex.get("fatherName")),
                    empty_to_null(ex.get("motherName")),
                    empty_to_null(ex.get("dob")),
                    empty_to_null(ex.get("gender")),
                    str(user["email"]).lower().strip(),
                    empty_to_null(ex.get("phone")),
                    empty_to_null(ex.get("whatsapp") or ex.get("phone")),
                    empty_to_null(ex.get("address")),
                    empty_to_null(ex.get("city")),
                    empty_to_null(ex.get("state")),
                    empty_to_null(ex.get("pincode")),
                    empty_to_null(ex.get("course")),
                    empty_to_null(ex.get("batchTiming")),
                    empty_to_null(ex.get("education")),
                    empty_to_null(ex.get("source")),
                    empty_to_null(ex.get("admissionMessage")),
                ),
                conn=tx,
            )

        existing_port = query_one(
            "SELECT id FROM portfolios WHERE user_id = %s LIMIT 1", (uid,), conn=tx
        )
        if not existing_port:
            portfolio_id = new_record_id()
            execute(
                """INSERT INTO portfolios (
                     id, user_id, student_id, student_name, email, profile_photo,
                     contact_phone, contact_whatsapp, contact_city, contact_state,
                     github_url, linkedin_url, website_url, headline, portfolio_description, is_public
                   ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    portfolio_id,
                    uid,
                    user["studentId"],
                    user["name"],
                    str(user["email"]).lower().strip(),
                    str(ex.get("profilePhoto") or ""),
                    str(ex.get("phone") or ""),
                    str(ex.get("whatsapp") or ex.get("phone") or ""),
                    str(ex.get("city") or ""),
                    str(ex.get("state") or ""),
                    str(ex.get("githubUrl") or ""),
                    str(ex.get("linkedinUrl") or ""),
                    str(ex.get("websiteUrl") or ""),
                    str(ex.get("headline") or ""),
                    str(ex.get("bio") or ""),
                    0,
                ),
                conn=tx,
            )
            _ensure_portfolio_children_on_insert(tx, portfolio_id, ex)

        existing_prog = query_one(
            "SELECT id FROM student_progress WHERE user_id = %s LIMIT 1", (uid,), conn=tx
        )
        if not existing_prog:
            execute(
                """INSERT INTO student_progress
                   (id, user_id, streak_days, last_active_date, total_solved, total_notes_read, xp)
                   VALUES (%s, %s, 1, %s, 0, 0, 0)""",
                (new_record_id(), uid, utc_now_naive().strftime("%Y-%m-%d")),
                conn=tx,
            )

        return get_portfolio_by_user_id(uid, conn=tx)


def find_matching_admission_for_user(
    user: Optional[Dict[str, Any]],
    profile: Optional[Dict[str, Any]],
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    if not user:
        return None
    if profile and profile.get("applicationId"):
        exact = query_one(
            "SELECT * FROM admissions WHERE application_id = %s LIMIT 1",
            (profile["applicationId"],),
            conn=conn,
        )
        if exact:
            return map_admission_row(exact)
    uid = to_id_str(user.get("id") or user.get("_id"))
    row = query_one(
        """SELECT * FROM admissions
           WHERE submitted_by_user_id = %s OR LOWER(email) = LOWER(%s)
           ORDER BY FIELD(status, 'APPROVED', 'IN_PROCESS', 'REJECTED'), submitted_at DESC
           LIMIT 1""",
        (uid, str(user.get("email") or "")),
        conn=conn,
    )
    return map_admission_row(row)


def load_user_related_data(
    user: Optional[Dict[str, Any]], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    if not user:
        return None
    uid = to_id_str(user.get("id") or user.get("_id"))
    prof_row = query_one("SELECT * FROM student_profiles WHERE user_id = %s LIMIT 1", (uid,), conn=conn)
    port_row = query_one("SELECT * FROM portfolios WHERE user_id = %s LIMIT 1", (uid,), conn=conn)
    proj_rows = query_all("SELECT * FROM projects WHERE user_id = %s ORDER BY created_at DESC", (uid,), conn=conn)
    prog_row = query_one("SELECT * FROM student_progress WHERE user_id = %s LIMIT 1", (uid,), conn=conn)

    profile = map_profile_row(prof_row)
    portfolio = None
    if port_row:
        ch = load_portfolio_children_batch([port_row["id"]], conn=conn)
        portfolio = map_portfolio_row(
            port_row,
            {
                "skills": ch["skillsByPort"].get(port_row["id"], []),
                "programmingLanguages": ch["langsByPort"].get(port_row["id"], []),
                "certificates": ch["certsByPort"].get(port_row["id"], []),
                "educationDetails": ch["eduByPort"].get(port_row["id"], []),
            },
        )
    projects = [m for r in proj_rows if (m := map_project_row(r)) is not None]
    progress = map_progress_row(prog_row)
    admission = find_matching_admission_for_user(user, profile, conn=conn)
    return {
        "user": user,
        "profile": profile,
        "portfolio": portfolio,
        "projects": projects,
        "progress": progress,
        "admission": admission,
    }


def load_users_related_batch(
    users: List[Dict[str, Any]], conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    if not users:
        return []
    user_ids = [uid for u in users if (uid := to_id_str(u.get("id") or u.get("_id"))) is not None]
    ph = build_in_placeholders(user_ids)
    args = tuple(user_ids)

    prof_rows = query_all(f"SELECT * FROM student_profiles WHERE user_id IN ({ph})", args, conn=conn)
    port_rows = query_all(f"SELECT * FROM portfolios WHERE user_id IN ({ph})", args, conn=conn)
    proj_rows = query_all(
        f"SELECT * FROM projects WHERE user_id IN ({ph}) ORDER BY created_at DESC", args, conn=conn
    )
    prog_rows = query_all(f"SELECT * FROM student_progress WHERE user_id IN ({ph})", args, conn=conn)
    adm_rows = query_all(
        f"""SELECT * FROM admissions WHERE submitted_by_user_id IN ({ph})
            ORDER BY FIELD(status, 'APPROVED', 'IN_PROCESS', 'REJECTED'), submitted_at DESC""",
        args,
        conn=conn,
    )

    port_children = load_portfolio_children_batch([p["id"] for p in port_rows], conn=conn)

    prof_map = {r["user_id"]: map_profile_row(r) for r in prof_rows}
    port_map = {
        r["user_id"]: map_portfolio_row(
            r,
            {
                "skills": port_children["skillsByPort"].get(r["id"], []),
                "programmingLanguages": port_children["langsByPort"].get(r["id"], []),
                "certificates": port_children["certsByPort"].get(r["id"], []),
                "educationDetails": port_children["eduByPort"].get(r["id"], []),
            },
        )
        for r in port_rows
    }
    prog_map = {r["user_id"]: map_progress_row(r) for r in prog_rows}

    proj_map: Dict[str, List[Dict[str, Any]]] = {}
    for r in proj_rows:
        if (mapped := map_project_row(r)) is not None:
            proj_map.setdefault(r["user_id"], []).append(mapped)

    adm_map: Dict[str, Dict[str, Any]] = {}
    for r in adm_rows:
        sub_uid = r.get("submitted_by_user_id")
        if sub_uid and sub_uid not in adm_map:
            mapped_adm = map_admission_row(r)
            if mapped_adm:
                adm_map[sub_uid] = mapped_adm

    out: List[Dict[str, Any]] = []
    for u in users:
        uid = to_id_str(u.get("id") or u.get("_id")) or ""
        out.append(
            {
                "user": u,
                "profile": prof_map.get(uid),
                "portfolio": port_map.get(uid),
                "projects": proj_map.get(uid, []),
                "progress": prog_map.get(uid),
                "admission": adm_map.get(uid),
            }
        )
    return out


def ensure_course_seeded(course: Dict[str, Any], conn: Optional[Connection] = None) -> str:
    with transaction(conn) as tx:
        slug = str(course["slug"]).lower().strip()
        title = str(course.get("title") or "").strip()
        existing = query_one(
            "SELECT id FROM courses WHERE slug = %s OR LOWER(TRIM(title)) = LOWER(TRIM(%s)) LIMIT 1",
            (slug, title),
            conn=tx,
        )
        if existing:
            return existing["id"]

        cid = to_id_str(course.get("id")) or new_record_id()
        execute(
            """INSERT INTO courses (id, slug, title, category, description, level, duration, is_published, sort_order)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                cid,
                slug,
                str(course.get("title") or "").strip(),
                str(course.get("category") or "Full Stack"),
                str(course.get("description") or ""),
                str(course.get("level") or "Beginner to Pro"),
                str(course.get("duration") or "12 Weeks"),
                0 if course.get("isPublished") is False else 1,
                int(course.get("order") or 0),
            ),
            conn=tx,
        )
        for idx, batch in enumerate(dedupe_strings_ci(course.get("batchTimings"))):
            execute(
                "INSERT IGNORE INTO course_batch_timings (course_id, batch_timing, sort_order) VALUES (%s, %s, %s)",
                (cid, batch, idx),
                conn=tx,
            )
        return cid


def delete_user_cascade(user_id: Optional[str], conn: Optional[Connection] = None) -> bool:
    uid = to_id_str(user_id)
    if not uid:
        return False
    with transaction(conn) as tx:
        execute("DELETE FROM chat_sessions WHERE user_id = %s", (uid,), conn=tx)
        execute("DELETE FROM notifications WHERE recipient_user_id = %s", (uid,), conn=tx)
        affected = execute("DELETE FROM users WHERE id = %s", (uid,), conn=tx)
        return affected > 0
