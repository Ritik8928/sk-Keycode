"""Portfolio, projects, and student profile transactional repository."""

from typing import Any, Callable, Dict, List, Optional, Tuple
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import dedupe_strings_ci, empty_to_null, new_record_id, to_id_str
from . import user_repo


def list_projects_by_user_id(
    user_id: Optional[str], conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return []
    rows = query_all("SELECT * FROM projects WHERE user_id = %s ORDER BY created_at DESC", (uid,), conn=conn)
    return [
        {
            "id": p["id"],
            "userId": p["user_id"],
            "title": p["title"],
            "description": p["description"],
            "techStack": p["tech_stack"],
            "repoUrl": p.get("repo_url") or None,
            "liveUrl": p.get("live_url") or None,
            "createdAt": p["created_at"],
        }
        for p in rows
    ]


def find_project_by_id(
    project_id: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    pid = to_id_str(project_id)
    if not pid:
        return None
    r = query_one("SELECT * FROM projects WHERE id = %s LIMIT 1", (pid,), conn=conn)
    if not r:
        return None
    return {
        "id": r["id"],
        "userId": r["user_id"],
        "portfolioId": r.get("portfolio_id") or None,
        "title": r["title"],
        "description": r["description"],
        "techStack": r["tech_stack"],
        "repoUrl": r.get("repo_url") or None,
        "liveUrl": r.get("live_url") or None,
        "createdAt": r["created_at"],
        "updatedAt": r["updated_at"],
    }


def create_project(
    user_id: str,
    title: str,
    description: str,
    tech_stack: str,
    portfolio_id: Optional[str] = None,
    repo_url: Optional[str] = None,
    live_url: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    proj_id = new_record_id()
    execute(
        """INSERT INTO projects (id, user_id, portfolio_id, title, description, tech_stack, repo_url, live_url)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            proj_id,
            to_id_str(user_id),
            to_id_str(portfolio_id),
            str(title).strip(),
            str(description).strip(),
            str(tech_stack).strip(),
            empty_to_null(repo_url),
            empty_to_null(live_url),
        ),
        conn=conn,
    )
    return find_project_by_id(proj_id, conn=conn)


def update_project_by_id(
    project_id: Optional[str], updates: Dict[str, Any], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    pid = to_id_str(project_id)
    if not pid:
        return None
    sets: List[str] = []
    params: List[Any] = []
    if "title" in updates and updates["title"] is not None:
        sets.append("title = %s")
        params.append(str(updates["title"]).strip())
    if "description" in updates and updates["description"] is not None:
        sets.append("description = %s")
        params.append(str(updates["description"]).strip())
    if "techStack" in updates and updates["techStack"] is not None:
        sets.append("tech_stack = %s")
        params.append(str(updates["techStack"]).strip())
    if "repoUrl" in updates:
        sets.append("repo_url = %s")
        params.append(empty_to_null(updates["repoUrl"]))
    if "liveUrl" in updates:
        sets.append("live_url = %s")
        params.append(empty_to_null(updates["liveUrl"]))
    if sets:
        params.append(pid)
        execute(f"UPDATE projects SET {', '.join(sets)} WHERE id = %s", tuple(params), conn=conn)
    return find_project_by_id(pid, conn=conn)


def delete_project_by_id(project_id: Optional[str], conn: Optional[Connection] = None) -> int:
    pid = to_id_str(project_id)
    if not pid:
        return 0
    return execute("DELETE FROM projects WHERE id = %s", (pid,), conn=conn)


_PROFILE_COL_MAP: Dict[str, Tuple[str, Callable[[Any], Any]]] = {
    "studentId": ("student_id", lambda v: str(v).strip()),
    "registrationId": ("registration_id", empty_to_null),
    "officialStudentId": ("official_student_id", empty_to_null),
    "applicationId": ("application_id", empty_to_null),
    "firstName": ("first_name", empty_to_null),
    "middleName": ("middle_name", empty_to_null),
    "lastName": ("last_name", empty_to_null),
    "fullName": ("full_name", lambda v: str(v).strip()),
    "fatherName": ("father_name", empty_to_null),
    "motherName": ("mother_name", empty_to_null),
    "dob": ("dob", empty_to_null),
    "gender": ("gender", empty_to_null),
    "email": ("email", lambda v: str(v).lower().strip()),
    "phone": ("phone", empty_to_null),
    "whatsapp": ("whatsapp", empty_to_null),
    "address": ("address", empty_to_null),
    "city": ("city", empty_to_null),
    "state": ("state", empty_to_null),
    "pincode": ("pincode", empty_to_null),
    "course": ("course", empty_to_null),
    "batchTiming": ("batch_timing", empty_to_null),
    "education": ("education", empty_to_null),
    "source": ("source", empty_to_null),
    "admissionMessage": ("admission_message", empty_to_null),
}

_PORTFOLIO_SCALAR_MAP: Dict[str, Tuple[str, Callable[[Any], Any]]] = {
    "studentId": ("student_id", lambda v: str(v).strip()),
    "studentName": ("student_name", lambda v: str(v).strip()),
    "email": ("email", lambda v: str(v).lower().strip()),
    "profilePhoto": ("profile_photo", lambda v: str(v if v is not None else "")),
    "headline": ("headline", lambda v: str(v if v is not None else "")),
    "portfolioDescription": ("portfolio_description", lambda v: str(v if v is not None else "")),
    "phone": ("contact_phone", lambda v: str(v if v is not None else "")),
    "whatsapp": ("contact_whatsapp", lambda v: str(v if v is not None else "")),
    "city": ("contact_city", lambda v: str(v if v is not None else "")),
    "state": ("contact_state", lambda v: str(v if v is not None else "")),
    "githubUrl": ("github_url", lambda v: str(v if v is not None else "")),
    "linkedinUrl": ("linkedin_url", lambda v: str(v if v is not None else "")),
    "websiteUrl": ("website_url", lambda v: str(v if v is not None else "")),
    "isPublic": ("is_public", lambda v: 1 if v else 0),
}


def set_profile_photo_if_empty(
    user_id: str, picture: Optional[str], conn: Optional[Connection] = None
) -> None:
    uid = to_id_str(user_id)
    clean_pic = empty_to_null(picture)
    if not uid or not clean_pic:
        return
    execute(
        "UPDATE portfolios SET profile_photo = %s WHERE user_id = %s AND (profile_photo IS NULL OR profile_photo = '')",
        (clean_pic, uid),
        conn=conn,
    )


def update_profile_by_user_id(
    user_id: str, profile_updates: Dict[str, Any], conn: Optional[Connection] = None
) -> None:
    uid = to_id_str(user_id)
    sets: List[str] = []
    params: List[Any] = []
    for prop, val in (profile_updates or {}).items():
        spec = _PROFILE_COL_MAP.get(prop)
        if not spec:
            continue
        sets.append(f"`{spec[0]}` = %s")
        params.append(spec[1](val))
    if not sets:
        return
    params.append(uid)
    execute(f"UPDATE student_profiles SET {', '.join(sets)} WHERE user_id = %s", tuple(params), conn=conn)


def update_portfolio_and_profile_tx(
    user_id: str,
    portfolio_updates: Optional[Dict[str, Any]] = None,
    profile_updates: Optional[Dict[str, Any]] = None,
    conn: Optional[Connection] = None,
) -> None:
    uid = to_id_str(user_id)
    port_upd = portfolio_updates or {}
    prof_upd = profile_updates or {}

    with transaction(conn) as tx:
        portfolio = user_repo.get_portfolio_by_user_id(uid, conn=tx, lock=True)
        if portfolio:
            sets: List[str] = []
            params: List[Any] = []
            for prop, val in port_upd.items():
                spec = _PORTFOLIO_SCALAR_MAP.get(prop)
                if not spec:
                    continue
                sets.append(f"`{spec[0]}` = %s")
                params.append(spec[1](val))
            if sets:
                params.append(portfolio["id"])
                execute(
                    f"UPDATE portfolios SET {', '.join(sets)} WHERE id = %s",
                    tuple(params),
                    conn=tx,
                )

            if isinstance(port_upd.get("skills"), list):
                execute("DELETE FROM portfolio_skills WHERE portfolio_id = %s", (portfolio["id"],), conn=tx)
                for idx, skill in enumerate(dedupe_strings_ci(port_upd["skills"])):
                    execute(
                        "INSERT INTO portfolio_skills (portfolio_id, skill_name, sort_order) VALUES (%s, %s, %s)",
                        (portfolio["id"], skill[:120], idx),
                        conn=tx,
                    )

            if isinstance(port_upd.get("programmingLanguages"), list):
                execute(
                    "DELETE FROM portfolio_languages WHERE portfolio_id = %s",
                    (portfolio["id"],),
                    conn=tx,
                )
                for idx, lang in enumerate(dedupe_strings_ci(port_upd["programmingLanguages"])):
                    execute(
                        "INSERT INTO portfolio_languages (portfolio_id, language_name, sort_order) VALUES (%s, %s, %s)",
                        (portfolio["id"], lang[:120], idx),
                        conn=tx,
                    )

            if isinstance(port_upd.get("certificates"), list):
                execute(
                    "DELETE FROM portfolio_certificates WHERE portfolio_id = %s",
                    (portfolio["id"],),
                    conn=tx,
                )
                for idx, cert in enumerate(port_upd["certificates"]):
                    execute(
                        """INSERT INTO portfolio_certificates
                           (id, portfolio_id, certificate_uuid, title, issuer, course_name, teacher_name, issue_date, solved_count, credential_url, sort_order)
                           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                        (
                            to_id_str(cert.get("id") or cert.get("_id")) or new_record_id(),
                            portfolio["id"],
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
                        conn=tx,
                    )

            if isinstance(port_upd.get("educationDetails"), list):
                execute(
                    "DELETE FROM portfolio_education_details WHERE portfolio_id = %s",
                    (portfolio["id"],),
                    conn=tx,
                )
                for idx, ed in enumerate(port_upd["educationDetails"]):
                    execute(
                        """INSERT INTO portfolio_education_details
                           (id, portfolio_id, degree, institution, year, grade, sort_order)
                           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                        (
                            to_id_str(ed.get("id") or ed.get("_id")) or new_record_id(),
                            portfolio["id"],
                            str(ed.get("degree") or ""),
                            str(ed.get("institution") or ""),
                            str(ed.get("year") or ""),
                            str(ed.get("grade") or ""),
                            idx,
                        ),
                        conn=tx,
                    )

        if prof_upd:
            update_profile_by_user_id(uid, prof_upd, conn=tx)
