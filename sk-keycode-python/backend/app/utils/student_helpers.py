"""Student ID generators, user profile composer, default course seeding, and certificate helpers."""

from datetime import datetime, timezone
import re
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..repositories import user_repo
from ..utils.ids import to_id_str

DEFAULT_COURSES: List[Dict[str, Any]] = [
    {
        "slug": "c-and-cpp-mastery",
        "title": "C & C++ Mastery",
        "category": "Languages",
        "description": "Memory-level systems programming, pointers, OOP, RAII, and C++ STL.",
        "level": "Beginner to Intermediate",
        "duration": "12 Weeks",
        "batchTimings": ["Morning", "Evening", "Weekend"],
        "order": 1,
    },
    {
        "slug": "java-dsa-track",
        "title": "Java + DSA Track",
        "category": "CS & AI",
        "description": "Core Java, OOP, Collections, and 100+ Data Structures & Algorithms problems.",
        "level": "Intermediate",
        "duration": "16 Weeks",
        "batchTimings": ["Morning", "Afternoon", "Evening"],
        "order": 2,
    },
    {
        "slug": "python-and-sql-pro",
        "title": "Python & SQL Pro",
        "category": "Databases",
        "description": "Python 3, automation, SQL, MySQL, MongoDB, and Data Science foundations.",
        "level": "Beginner to Pro",
        "duration": "10 Weeks",
        "batchTimings": ["Morning", "Evening", "Weekend"],
        "order": 3,
    },
    {
        "slug": "full-stack-web-development",
        "title": "Full Stack Web Development",
        "category": "Web & Frontend",
        "description": "HTML5, CSS3, TypeScript, React.js, Next.js, Node.js, Express, and MongoDB.",
        "level": "Beginner to Pro",
        "duration": "20 Weeks",
        "batchTimings": ["Morning", "Afternoon", "Evening", "Weekend"],
        "order": 4,
    },
]

_AUTO_HEADLINE_RE = re.compile(r"^.+ Student @ SK Classes$")
_AUTO_BIO_RE = re.compile(r"^(Verified via Google Auth • )?Learning .+ at SK Classes — Key of Success\.$")


def ensure_default_courses(conn: Optional[Connection] = None) -> None:
    for course in DEFAULT_COURSES:
        user_repo.ensure_course_seeded(course, conn=conn)


def generate_next_registration_id(conn: Optional[Connection] = None) -> str:
    existing = user_repo.list_student_ids_matching_pattern(r"^S[0-9]+$", conn=conn)
    max_serial = 0
    for row in existing:
        for val in (row.get("registrationId"), row.get("studentId")):
            if isinstance(val, str) and len(val) > 1 and val.startswith("S") and val[1:].isdigit():
                max_serial = max(max_serial, int(val[1:]))

    serial = max_serial + 1
    while True:
        candidate = f"S{serial:03d}"
        if not user_repo.exists_student_identifier(candidate, conn=conn):
            return candidate
        serial += 1


def generate_next_official_student_id(
    year: Optional[int] = None, conn: Optional[Connection] = None
) -> str:
    safe_year = int(year) if year else datetime.now(timezone.utc).year
    sql_pattern = f"^SKS-[0-9]+-{safe_year}$"
    py_regex = re.compile(rf"^SKS-(\d+)-{safe_year}$")
    existing = user_repo.list_student_ids_matching_pattern(sql_pattern, conn=conn)

    max_serial = 0
    for row in existing:
        for val in (row.get("officialStudentId"), row.get("studentId")):
            if isinstance(val, str):
                match = py_regex.match(val)
                if match:
                    max_serial = max(max_serial, int(match.group(1)))

    serial = max_serial + 1
    while True:
        candidate = f"SKS-{serial:04d}-{safe_year}"
        if not user_repo.exists_student_identifier(candidate, conn=conn):
            return candidate
        serial += 1


def _clean_auto_text(val: Any, pattern: re.Pattern) -> str:
    s = str(val or "").strip()
    if not s or pattern.match(s):
        return ""
    return s


def build_composed_user(
    user: Optional[Dict[str, Any]],
    profile: Optional[Dict[str, Any]],
    portfolio: Optional[Dict[str, Any]],
    projects: Optional[List[Dict[str, Any]]] = None,
    progress: Optional[Dict[str, Any]] = None,
    admission: Optional[Dict[str, Any]] = None,
) -> Optional[Dict[str, Any]]:
    if not user:
        return None
    user_id = to_id_str(user.get("id") or user.get("_id")) or ""
    prof = profile or {}
    port = portfolio or {}
    adm = admission or {}
    contact_info = port.get("contactInfo") or {}

    has_explicit_profile = bool(prof.get("applicationId"))
    raw_profile_course = prof.get("course") or None
    raw_profile_batch = prof.get("batchTiming") or None
    legacy_default_course = (
        not has_explicit_profile
        and raw_profile_course == "Full Stack"
        and raw_profile_batch == "Evening"
    )

    resolved_application_id = prof.get("applicationId") or adm.get("applicationId") or None
    resolved_course = (
        (adm.get("course") if legacy_default_course else raw_profile_course)
        or adm.get("course")
        or None
    )
    resolved_batch = (
        (adm.get("batchTiming") if legacy_default_course else raw_profile_batch)
        or adm.get("batchTiming")
        or None
    )
    resolved_education = prof.get("education") or adm.get("education") or None

    adm_dob = adm.get("dob")
    adm_dob_str = None
    if isinstance(adm_dob, datetime):
        adm_dob_str = adm_dob.strftime("%Y-%m-%d")
    elif adm_dob:
        adm_dob_str = str(adm_dob)[:10]

    resolved_dob = prof.get("dob") or adm_dob_str
    resolved_phone = prof.get("phone") or contact_info.get("phone") or adm.get("mobile") or None
    resolved_whatsapp = (
        prof.get("whatsapp")
        or contact_info.get("whatsapp")
        or adm.get("whatsapp")
        or resolved_phone
        or None
    )
    resolved_city = prof.get("city") or contact_info.get("city") or adm.get("city") or None
    resolved_state = prof.get("state") or contact_info.get("state") or adm.get("state") or None

    cleaned_headline = _clean_auto_text(port.get("headline"), _AUTO_HEADLINE_RE)
    cleaned_bio = _clean_auto_text(port.get("portfolioDescription"), _AUTO_BIO_RE)

    raw_skills = port.get("skills") if isinstance(port.get("skills"), list) else []
    raw_langs = (
        port.get("programmingLanguages")
        if isinstance(port.get("programmingLanguages"), list)
        else []
    )
    legacy_skill_default = (
        not has_explicit_profile
        and len(raw_skills) == 1
        and raw_skills[0] == "Full Stack"
        and resolved_course != "Full Stack"
    )
    legacy_lang_default = (
        not has_explicit_profile
        and len(raw_langs) == 1
        and raw_langs[0] == "Full Stack"
        and resolved_course != "Full Stack"
    )

    out: Dict[str, Any] = {
        "id": user_id,
        "userId": user_id,
        "studentId": user["studentId"],
        "registrationId": user.get("registrationId") or None,
        "officialStudentId": user.get("officialStudentId") or None,
        "adminUserId": user.get("adminUserId") or None,
        "applicationId": resolved_application_id,
        "firstName": user.get("firstName") or prof.get("firstName") or None,
        "middleName": user.get("middleName") or prof.get("middleName") or None,
        "lastName": user.get("lastName") or prof.get("lastName") or None,
        "name": user["name"],
        "isSelfRegistered": bool(user.get("isSelfRegistered")),
        "isOfficialStudent": bool(user.get("isOfficialStudent")),
        "officialRegisteredAt": user.get("officialRegisteredAt") or None,
        "fatherName": prof.get("fatherName") or adm.get("fatherName") or None,
        "motherName": prof.get("motherName") or adm.get("motherName") or None,
        "dob": resolved_dob,
        "gender": prof.get("gender") or adm.get("gender") or None,
        "email": user["email"],
        "role": user["role"],
        "status": user["status"],
        "authProvider": user.get("authProvider") or "local",
        "hasPassword": user.get("hasPassword") is not False,
        "course": resolved_course,
        "batchTiming": resolved_batch,
        "education": resolved_education,
        "phone": resolved_phone,
        "whatsapp": resolved_whatsapp,
        "address": prof.get("address") or adm.get("address") or None,
        "city": resolved_city,
        "state": resolved_state,
        "pincode": prof.get("pincode") or adm.get("pincode") or None,
        "source": prof.get("source") or adm.get("source") or None,
        "admissionMessage": prof.get("admissionMessage") or adm.get("message") or None,
        "profilePhoto": port.get("profilePhoto") or "",
        "headline": cleaned_headline,
        "bio": cleaned_bio,
        "portfolioDescription": cleaned_bio,
        "skills": [] if legacy_skill_default else raw_skills,
        "programmingLanguages": [] if legacy_lang_default else raw_langs,
        "certificates": [
            {
                "id": to_id_str(c.get("id") or c.get("_id")),
                "certificateUuid": c.get("certificateUuid") or "",
                "title": c.get("title"),
                "issuer": c.get("issuer"),
                "courseName": c.get("courseName") or "",
                "teacherName": c.get("teacherName") or "Sahil Khan",
                "issueDate": c.get("issueDate"),
                "solvedCount": c.get("solvedCount") or 0,
                "credentialUrl": c.get("credentialUrl"),
            }
            for c in (port.get("certificates") or [])
        ],
        "educationDetails": [
            {
                "id": to_id_str(ed.get("id") or ed.get("_id")),
                "degree": ed.get("degree"),
                "institution": ed.get("institution"),
                "year": ed.get("year"),
                "grade": ed.get("grade"),
            }
            for ed in (port.get("educationDetails") or [])
        ],
        "contactInfo": {
            "phone": contact_info.get("phone") or resolved_phone or "",
            "whatsapp": contact_info.get("whatsapp") or resolved_whatsapp or "",
            "city": contact_info.get("city") or resolved_city or "",
            "state": contact_info.get("state") or resolved_state or "",
            "githubUrl": contact_info.get("githubUrl") or "",
            "linkedinUrl": contact_info.get("linkedinUrl") or "",
            "websiteUrl": contact_info.get("websiteUrl") or "",
        },
        "githubUrl": contact_info.get("githubUrl") or None,
        "linkedinUrl": contact_info.get("linkedinUrl") or None,
        "websiteUrl": contact_info.get("websiteUrl") or None,
        "isPublic": bool(port.get("isPublic")),
        "projects": [
            {
                "id": to_id_str(p.get("id") or p.get("_id")),
                "userId": to_id_str(p.get("userId")),
                "title": p.get("title"),
                "description": p.get("description"),
                "techStack": p.get("techStack"),
                "repoUrl": p.get("repoUrl") or None,
                "liveUrl": p.get("liveUrl") or None,
                "createdAt": p.get("createdAt"),
            }
            for p in (projects or [])
        ],
        "createdAt": user.get("createdAt"),
    }
    if progress:
        out["progress"] = {
            "xp": progress.get("xp") or 0,
            "streakDays": progress.get("streakDays") or 1,
            "totalNotesRead": progress.get("totalNotesRead") or 0,
            "totalSolved": progress.get("totalSolved") or 0,
            "lastActiveDate": progress.get("lastActiveDate"),
        }
    return out


def load_full_user_by_id(
    user_id_or_obj: Any, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user_id_or_obj)
    if not uid:
        return None
    user = user_repo.find_by_id(uid, conn=conn)
    if not user:
        return None
    bundle = user_repo.load_user_related_data(user, conn=conn)
    if not bundle:
        return None
    return build_composed_user(
        bundle["user"],
        bundle["profile"],
        bundle["portfolio"],
        bundle["projects"],
        bundle["progress"],
        bundle["admission"],
    )


def ensure_companion_docs(
    user: Dict[str, Any],
    extra: Optional[Dict[str, Any]] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    return user_repo.ensure_companion_docs(user, extra=extra, conn=conn)
