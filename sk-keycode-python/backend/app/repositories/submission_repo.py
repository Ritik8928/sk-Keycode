"""Coding practice & assignment submissions repository."""

from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import empty_to_null, new_record_id, sanitize_limit, to_id_str


def map_submission_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    raw_score = row.get("score")
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "assignmentId": row["assignment_id"],
        "problemSlug": row.get("problem_slug") or None,
        "language": row.get("language") or "javascript",
        "code": row.get("code") or "",
        "notes": row.get("notes") or "",
        "attachmentUrl": row.get("attachment_url") or "",
        "status": row.get("status") or "SUBMITTED",
        "passedCount": int(row.get("passed_count") or 0),
        "totalCount": int(row.get("total_count") or 0),
        "runtimeMs": int(row.get("runtime_ms") or 0),
        "score": float(raw_score) if raw_score is not None else None,
        "feedback": row.get("feedback") or "",
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def create_submission(
    user_id: str,
    assignment_id: str,
    problem_slug: Optional[str] = None,
    language: str = "javascript",
    code: str = "",
    notes: str = "",
    attachment_url: str = "",
    status: str = "SUBMITTED",
    passed_count: int = 0,
    total_count: int = 0,
    runtime_ms: int = 0,
    score: Optional[float] = None,
    feedback: str = "",
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    sid = new_record_id()
    execute(
        """INSERT INTO submissions (
             id, user_id, assignment_id, problem_slug, language, code, notes, attachment_url,
             status, passed_count, total_count, runtime_ms, score, feedback
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            sid,
            to_id_str(user_id),
            to_id_str(assignment_id),
            empty_to_null(problem_slug),
            str(language or "javascript"),
            str(code or ""),
            str(notes or ""),
            str(attachment_url or ""),
            str(status or "SUBMITTED"),
            int(passed_count or 0),
            int(total_count or 0),
            int(runtime_ms or 0),
            score,
            str(feedback or ""),
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM submissions WHERE id = %s LIMIT 1", (sid,), conn=conn)
    return map_submission_row(row)


def find_submissions_by_user(
    user_id: Optional[str], limit: int = 30, conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return []
    safe_limit = sanitize_limit(limit, 30, 100)
    rows = query_all(
        f"SELECT * FROM submissions WHERE user_id = %s ORDER BY created_at DESC LIMIT {safe_limit}",
        (uid,),
        conn=conn,
    )
    return [m for r in rows if (m := map_submission_row(r)) is not None]


def find_submissions_by_user_with_assignment(
    user_id: Optional[str], limit: int = 30, conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return []
    safe_limit = sanitize_limit(limit, 30, 100)
    rows = query_all(
        f"""SELECT s.*,
                   a.slug AS assignment_slug,
                   a.title AS assignment_title,
                   a.difficulty AS assignment_difficulty
            FROM submissions s
            LEFT JOIN assignments a ON a.id = s.assignment_id
            WHERE s.user_id = %s
            ORDER BY s.created_at DESC
            LIMIT {safe_limit}""",
        (uid,),
        conn=conn,
    )
    results: List[Dict[str, Any]] = []
    for row in rows:
        base = map_submission_row(row)
        if not base:
            continue
        if row.get("assignment_slug"):
            base["problem"] = {
                "slug": row["assignment_slug"],
                "title": row["assignment_title"],
                "difficulty": row["assignment_difficulty"],
            }
        results.append(base)
    return results


def find_accepted_problem_slugs_by_user(
    user_id: Optional[str], conn: Optional[Connection] = None
) -> List[str]:
    uid = to_id_str(user_id)
    if not uid:
        return []
    rows = query_all(
        "SELECT DISTINCT problem_slug FROM submissions WHERE user_id = %s AND status = 'ACCEPTED' AND problem_slug IS NOT NULL",
        (uid,),
        conn=conn,
    )
    return [r["problem_slug"] for r in rows if r.get("problem_slug")]


def has_accepted_submission_for_problem(
    user_id: Optional[str], problem_slug: Optional[str], conn: Optional[Connection] = None
) -> bool:
    uid = to_id_str(user_id)
    slug = empty_to_null(problem_slug)
    if not uid or not slug:
        return False
    row = query_one(
        "SELECT 1 AS found FROM submissions WHERE user_id = %s AND problem_slug = %s AND status = 'ACCEPTED' LIMIT 1",
        (uid, slug),
        conn=conn,
    )
    return row is not None


def find_latest_submissions_by_user_grouped(
    user_id: Optional[str], conn: Optional[Connection] = None
) -> Dict[str, Dict[str, Any]]:
    """Return latest submission per assignment_id for the authenticated user."""
    uid = to_id_str(user_id)
    if not uid:
        return {}
    rows = query_all(
        "SELECT * FROM submissions WHERE user_id = %s ORDER BY created_at DESC",
        (uid,),
        conn=conn,
    )
    latest: Dict[str, Dict[str, Any]] = {}
    for row in rows:
        mapped = map_submission_row(row)
        if mapped and mapped["assignmentId"] not in latest:
            latest[mapped["assignmentId"]] = mapped
    return latest
