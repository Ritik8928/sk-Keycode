"""Student learning progress, XP, streaks, and completed topic/problem repository."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import new_record_id, to_id_str
from . import curriculum_repo, submission_repo


class AcceptedSubmissionRequiredError(PermissionError):
    """Raised when marking a problem solved without an ACCEPTED submission."""


def today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def calc_next_streak(stats_doc: Dict[str, Any]) -> int:
    today = today_str()
    last_active = stats_doc.get("lastActiveDate")
    if last_active == today:
        return int(stats_doc.get("streakDays") or 1)
    try:
        prev_d = datetime.strptime(str(last_active), "%Y-%m-%d").date()
        curr_d = datetime.strptime(today, "%Y-%m-%d").date()
        if (curr_d - prev_d).days == 1:
            return int(stats_doc.get("streakDays") or 0) + 1
    except (ValueError, TypeError):
        pass
    return 1


def map_progress_stats(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    streak_days = row.get("streak_days")
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "streakDays": int(streak_days) if streak_days is not None else 1,
        "lastActiveDate": row["last_active_date"],
        "totalSolved": int(row.get("total_solved") or 0),
        "totalNotesRead": int(row.get("total_notes_read") or 0),
        "xp": int(row.get("xp") or 0),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def ensure_progress_stats_row(
    conn: Connection, user_id: str, lock: bool = False
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user_id)
    lock_sql = " FOR UPDATE" if lock else ""
    sql = f"SELECT * FROM student_progress WHERE user_id = %s LIMIT 1{lock_sql}"
    row = query_one(sql, (uid,), conn=conn)
    if not row:
        execute(
            """INSERT IGNORE INTO student_progress
               (id, user_id, streak_days, last_active_date, total_solved, total_notes_read, xp)
               VALUES (%s, %s, 1, %s, 0, 0, 0)""",
            (new_record_id(), uid, today_str()),
            conn=conn,
        )
        row = query_one(sql, (uid,), conn=conn)
    return map_progress_stats(row)


def load_progress_bundle(
    user_id: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return None

    def _load_with(active_conn: Optional[Connection]) -> Optional[Dict[str, Any]]:
        if active_conn is not None:
            stats = ensure_progress_stats_row(active_conn, uid, lock=False)
        else:
            from ..db import get_db

            stats = ensure_progress_stats_row(get_db(), uid, lock=False)
        if not stats:
            return None

        lesson_rows = query_all(
            "SELECT * FROM completed_lessons WHERE user_id = %s ORDER BY completed_at ASC",
            (uid,),
            conn=active_conn,
        )
        problem_rows = query_all(
            "SELECT * FROM solved_problems WHERE user_id = %s ORDER BY solved_at ASC",
            (uid,),
            conn=active_conn,
        )
        act_rows = query_all(
            "SELECT * FROM progress_activities WHERE user_id = %s ORDER BY created_at DESC LIMIT 20",
            (uid,),
            conn=active_conn,
        )

        return {
            **stats,
            "completedLessons": [
                {
                    "id": r["id"],
                    "subjectSlug": r["subject_slug"],
                    "topicSlug": r["topic_slug"],
                    "lessonId": r.get("lesson_id") or None,
                    "completedAt": r["completed_at"],
                }
                for r in lesson_rows
            ],
            "solvedProblems": [
                {
                    "id": r["id"],
                    "problemSlug": r["problem_slug"],
                    "difficulty": r.get("difficulty") or "Medium",
                    "solvedAt": r["solved_at"],
                }
                for r in problem_rows
            ],
            "activities": [
                {
                    "id": r["id"],
                    "type": r["type"],
                    "title": r["title"],
                    "xpEarned": int(r["xp_earned"]) if r.get("xp_earned") is not None else 10,
                    "createdAt": r["created_at"],
                }
                for r in act_rows
            ],
        }

    return _load_with(conn)


def update_total_solved(
    user_id: str, total_solved: int, conn: Optional[Connection] = None
) -> None:
    execute(
        "UPDATE student_progress SET total_solved = %s WHERE user_id = %s",
        (int(total_solved or 0), to_id_str(user_id)),
        conn=conn,
    )


def list_all_progress_overview(conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    rows = query_all(
        "SELECT user_id, xp, streak_days, total_notes_read, total_solved, last_active_date FROM student_progress ORDER BY xp DESC",
        conn=conn,
    )
    return [
        {
            "userId": r["user_id"],
            "xp": int(r.get("xp") or 0),
            "streakDays": int(r["streak_days"]) if r.get("streak_days") is not None else 1,
            "totalNotesRead": int(r.get("total_notes_read") or 0),
            "totalSolved": int(r.get("total_solved") or 0),
            "lastActiveDate": r["last_active_date"],
        }
        for r in rows
    ]


def record_note_completion_tx(
    user_id: str, subject_slug: str, topic_slug: str, topic_title: Optional[str] = None
) -> Dict[str, Any]:
    uid = to_id_str(user_id)
    subj = str(subject_slug).strip()
    topic = str(topic_slug).strip()

    with transaction() as conn:
        stats = ensure_progress_stats_row(conn, uid, lock=True)
        existing = query_one(
            "SELECT id FROM completed_lessons WHERE user_id = %s AND subject_slug = %s AND topic_slug = %s LIMIT 1",
            (uid, subj, topic),
            conn=conn,
        )
        if existing:
            return {"alreadyCompleted": True, "bundle": load_progress_bundle(uid, conn=conn)}

        lesson_id = curriculum_repo.find_lesson_id_by_slugs(subj, topic, conn=conn)
        execute(
            """INSERT INTO completed_lessons (id, user_id, subject_slug, topic_slug, lesson_id, completed_at)
               VALUES (%s, %s, %s, %s, %s, UTC_TIMESTAMP(3))""",
            (new_record_id(), uid, subj, topic, lesson_id),
            conn=conn,
        )
        execute(
            """INSERT INTO progress_activities (id, user_id, type, title, xp_earned, created_at)
               VALUES (%s, %s, 'NOTE_COMPLETED', %s, 25, UTC_TIMESTAMP(3))""",
            (new_record_id(), uid, f"Completed note: {topic_title or topic}"),
            conn=conn,
        )

        next_streak = calc_next_streak(stats or {})
        today = today_str()
        next_xp = int((stats or {}).get("xp") or 0) + 25
        next_notes = int((stats or {}).get("totalNotesRead") or 0) + 1
        execute(
            """UPDATE student_progress
               SET streak_days = %s, last_active_date = %s, xp = %s, total_notes_read = %s
               WHERE user_id = %s""",
            (next_streak, today, next_xp, next_notes, uid),
            conn=conn,
        )
        return {"alreadyCompleted": False, "bundle": load_progress_bundle(uid, conn=conn)}


def record_problem_solved_tx(
    user_id: str,
    problem_slug: str,
    problem_title: Optional[str] = None,
    difficulty: str = "Medium",
) -> Dict[str, Any]:
    uid = to_id_str(user_id)
    slug = str(problem_slug).strip()

    with transaction() as conn:
        stats = ensure_progress_stats_row(conn, uid, lock=True)
        existing = query_one(
            "SELECT id FROM solved_problems WHERE user_id = %s AND problem_slug = %s LIMIT 1",
            (uid, slug),
            conn=conn,
        )
        if existing:
            return {"alreadySolved": True, "bundle": load_progress_bundle(uid, conn=conn)}

        if not submission_repo.has_accepted_submission_for_problem(uid, slug, conn=conn):
            raise AcceptedSubmissionRequiredError(
                "An accepted submission in Challenges is required before recording problem completion."
            )

        problem_doc = curriculum_repo.find_assignment_by_slug(slug, conn=conn)
        resolved_diff = (problem_doc or {}).get("difficulty") or difficulty or "Medium"
        resolved_title = (problem_doc or {}).get("title") or problem_title or slug
        xp_map = {"Easy": 30, "Medium": 60, "Hard": 100, "Difficult": 120}
        xp = xp_map.get(resolved_diff, 50)

        execute(
            """INSERT INTO solved_problems (id, user_id, problem_slug, difficulty, solved_at)
               VALUES (%s, %s, %s, %s, UTC_TIMESTAMP(3))""",
            (new_record_id(), uid, slug, resolved_diff),
            conn=conn,
        )
        execute(
            """INSERT INTO progress_activities (id, user_id, type, title, xp_earned, created_at)
               VALUES (%s, %s, 'PROBLEM_SOLVED', %s, %s, UTC_TIMESTAMP(3))""",
            (new_record_id(), uid, f"Solved: {resolved_title} ({resolved_diff})", xp),
            conn=conn,
        )

        next_streak = calc_next_streak(stats or {})
        today = today_str()
        next_xp = int((stats or {}).get("xp") or 0) + xp
        next_solved = int((stats or {}).get("totalSolved") or 0) + 1
        execute(
            """UPDATE student_progress
               SET streak_days = %s, last_active_date = %s, xp = %s, total_solved = %s
               WHERE user_id = %s""",
            (next_streak, today, next_xp, next_solved, uid),
            conn=conn,
        )
        return {"alreadySolved": False, "bundle": load_progress_bundle(uid, conn=conn)}
