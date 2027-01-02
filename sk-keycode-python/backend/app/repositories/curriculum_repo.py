"""Courses, subjects, lessons, and assignments curriculum repository."""

import json
from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import (
    dedupe_strings_ci,
    empty_to_null,
    escape_like_pattern,
    new_record_id,
    to_dt_or_none,
    to_id_str,
)


def map_course_row(row: Optional[Dict[str, Any]], batch_timings: Optional[List[str]] = None) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "slug": row["slug"],
        "title": row["title"],
        "category": row.get("category") or "Full Stack",
        "description": row.get("description") or "",
        "level": row.get("level") or "Beginner to Pro",
        "duration": row.get("duration") or "12 Weeks",
        "batchTimings": list(batch_timings or []),
        "isPublished": bool(row.get("is_published")),
        "order": int(row.get("sort_order") or 0),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_subject_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "legacyId": row.get("legacy_id") or None,
        "courseId": row.get("course_id") or None,
        "slug": row["slug"],
        "name": row["name"],
        "category": row.get("category") or "Languages",
        "description": row.get("description") or "",
        "icon": row.get("icon") or "Code2",
        "color": row.get("color") or "#6366f1",
        "order": int(row.get("sort_order") or 0),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_lesson_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "legacyId": row.get("legacy_id") or None,
        "courseId": row.get("course_id") or None,
        "subjectId": row["subject_id"],
        "subjectSlug": row["subject_slug"],
        "slug": row["slug"],
        "title": row["title"],
        "difficulty": row.get("difficulty") or "Beginner",
        "readTime": row.get("read_time") or "10 min read",
        "summary": row.get("summary") or "",
        "contentMarkdown": row["content_markdown"],
        "codeExample": row.get("code_example") or "",
        "language": row.get("language") or "javascript",
        "order": int(row.get("sort_order") or 0),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_assignment_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    max_marks = row.get("max_marks")
    return {
        "id": row["id"],
        "legacyId": row.get("legacy_id") or None,
        "courseId": row.get("course_id") or None,
        "subjectId": row.get("subject_id") or None,
        "slug": row["slug"],
        "title": row["title"],
        "difficulty": row.get("difficulty") or "Medium",
        "category": row.get("category") or "Arrays",
        "description": row["description"],
        "instructions": row.get("instructions") or "",
        "examplesJson": row.get("examples_json") or "[]",
        "constraints": row.get("constraints_text") or "",
        "starterCodeJson": row.get("starter_code_json") or "{}",
        "testCasesJson": row.get("test_cases_json") or "[]",
        "functionName": row.get("function_name") or "solve",
        "hints": row.get("hints") or "",
        "dueDate": row.get("due_date") or None,
        "maxMarks": int(max_marks) if max_marks is not None else 100,
        "isCodingChallenge": bool(row.get("is_coding_challenge")),
        "order": int(row.get("sort_order") or 0),
        "createdBy": row.get("created_by") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def list_courses(
    published_only: bool = False, conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    where_sql = "WHERE is_published = 1 " if published_only else ""
    course_rows = query_all(
        f"SELECT * FROM courses {where_sql}ORDER BY sort_order ASC, created_at ASC",
        conn=conn,
    )
    if not course_rows:
        return []
    batch_rows = query_all(
        "SELECT course_id, batch_timing FROM course_batch_timings ORDER BY sort_order ASC, id ASC",
        conn=conn,
    )
    batches_by_course: Dict[str, List[str]] = {}
    for b in batch_rows:
        batches_by_course.setdefault(b["course_id"], []).append(b["batch_timing"])
    return [
        m
        for c in course_rows
        if (m := map_course_row(c, batches_by_course.get(c["id"], []))) is not None
    ]


def create_course(
    slug: str,
    title: str,
    category: str = "Full Stack",
    description: str = "",
    level: str = "Beginner to Pro",
    duration: str = "12 Weeks",
    batch_timings: Optional[List[str]] = None,
    order: int = 10,
    is_published: bool = True,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    with transaction(conn) as tx:
        cid = new_record_id()
        clean_slug = str(slug).lower().strip()
        execute(
            """INSERT INTO courses (id, slug, title, category, description, level, duration, is_published, sort_order)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                cid,
                clean_slug,
                str(title).strip(),
                str(category or "Full Stack"),
                str(description or ""),
                str(level or "Beginner to Pro"),
                str(duration or "12 Weeks"),
                1 if is_published else 0,
                int(order or 10),
            ),
            conn=tx,
        )
        batches = dedupe_strings_ci(batch_timings or ["Morning", "Evening", "Weekend"])
        for idx, batch in enumerate(batches):
            execute(
                "INSERT IGNORE INTO course_batch_timings (course_id, batch_timing, sort_order) VALUES (%s, %s, %s)",
                (cid, batch[:80], idx),
                conn=tx,
            )
        row = query_one("SELECT * FROM courses WHERE id = %s LIMIT 1", (cid,), conn=tx)
        return map_course_row(row, batches)


def delete_course_by_id(course_id: Optional[str], conn: Optional[Connection] = None) -> int:
    cid = to_id_str(course_id)
    if not cid:
        return 0
    return execute("DELETE FROM courses WHERE id = %s", (cid,), conn=conn)


def list_subjects_with_topics_summary(conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    subject_rows = query_all("SELECT * FROM subjects ORDER BY sort_order ASC, created_at ASC", conn=conn)
    lesson_rows = query_all(
        "SELECT id, subject_id, slug, title, difficulty, read_time FROM lessons ORDER BY sort_order ASC",
        conn=conn,
    )
    by_subject: Dict[str, List[Dict[str, Any]]] = {}
    for l in lesson_rows:
        by_subject.setdefault(l["subject_id"], []).append(
            {
                "id": l["id"],
                "slug": l["slug"],
                "title": l["title"],
                "difficulty": l.get("difficulty") or "Beginner",
                "readTime": l.get("read_time") or "10 min read",
            }
        )
    out: List[Dict[str, Any]] = []
    for s in subject_rows:
        mapped = map_subject_row(s)
        if not mapped:
            continue
        topics = by_subject.get(s["id"], [])
        mapped["_count"] = {"topics": len(topics)}
        mapped["topics"] = topics
        out.append(mapped)
    return out


def find_subject_by_slug(slug: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(slug)
    if not clean:
        return None
    row = query_one("SELECT * FROM subjects WHERE slug = %s LIMIT 1", (clean.lower(),), conn=conn)
    return map_subject_row(row)


def find_subject_by_id(subject_id: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    sid = to_id_str(subject_id)
    if not sid:
        return None
    row = query_one("SELECT * FROM subjects WHERE id = %s LIMIT 1", (sid,), conn=conn)
    return map_subject_row(row)


def count_subjects(conn: Optional[Connection] = None) -> int:
    row = query_one("SELECT COUNT(*) AS cnt FROM subjects", conn=conn)
    return int((row or {}).get("cnt") or 0)


def create_subject(
    slug: str,
    name: str,
    course_id: Optional[str] = None,
    category: str = "Languages",
    description: str = "",
    icon: str = "Code2",
    color: str = "#6366f1",
    order: Optional[int] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    sid = new_record_id()
    next_order = int(order) if order is not None else count_subjects(conn=conn) + 1
    clean_name = str(name).strip()
    execute(
        """INSERT INTO subjects (id, course_id, slug, name, category, description, icon, color, sort_order)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            sid,
            to_id_str(course_id),
            str(slug).lower().strip(),
            clean_name,
            str(category or "Languages"),
            str(description or f"{clean_name} structured curriculum notes."),
            str(icon or "Code2"),
            str(color or "#6366f1"),
            next_order,
        ),
        conn=conn,
    )
    return find_subject_by_id(sid, conn=conn)


def delete_subject_cascade(subject_id: Optional[str], conn: Optional[Connection] = None) -> int:
    sid = to_id_str(subject_id)
    if not sid:
        return 0
    with transaction(conn) as tx:
        execute("DELETE FROM lessons WHERE subject_id = %s", (sid,), conn=tx)
        return execute("DELETE FROM subjects WHERE id = %s", (sid,), conn=tx)


def list_lessons_summary_by_subject_id(
    subject_id: Optional[str], conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    sid = to_id_str(subject_id)
    if not sid:
        return []
    rows = query_all(
        """SELECT id, slug, title, difficulty, read_time, summary, language, sort_order
           FROM lessons WHERE subject_id = %s ORDER BY sort_order ASC""",
        (sid,),
        conn=conn,
    )
    return [
        {
            "id": r["id"],
            "slug": r["slug"],
            "title": r["title"],
            "difficulty": r.get("difficulty") or "Beginner",
            "readTime": r.get("read_time") or "10 min read",
            "summary": r.get("summary") or "",
            "language": r.get("language") or "javascript",
            "order": int(r.get("sort_order") or 0),
        }
        for r in rows
    ]


def list_lesson_siblings_by_subject_id(
    subject_id: Optional[str], conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    sid = to_id_str(subject_id)
    if not sid:
        return []
    rows = query_all(
        "SELECT id, slug, title, sort_order FROM lessons WHERE subject_id = %s ORDER BY sort_order ASC",
        (sid,),
        conn=conn,
    )
    return [
        {
            "id": r["id"],
            "slug": r["slug"],
            "title": r["title"],
            "order": int(r.get("sort_order") or 0),
        }
        for r in rows
    ]


def find_lesson_by_subject_and_slug(
    subject_id: Optional[str], topic_slug: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    sid = to_id_str(subject_id)
    slug = empty_to_null(topic_slug)
    if not sid or not slug:
        return None
    row = query_one(
        "SELECT * FROM lessons WHERE subject_id = %s AND slug = %s LIMIT 1",
        (sid, slug.lower()),
        conn=conn,
    )
    return map_lesson_row(row)


def find_lesson_by_id(lesson_id: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    lid = to_id_str(lesson_id)
    if not lid:
        return None
    row = query_one("SELECT * FROM lessons WHERE id = %s LIMIT 1", (lid,), conn=conn)
    return map_lesson_row(row)


def find_lesson_id_by_slugs(
    subject_slug: Optional[str], topic_slug: Optional[str], conn: Optional[Connection] = None
) -> Optional[str]:
    subj = empty_to_null(subject_slug)
    topic = empty_to_null(topic_slug)
    if not subj or not topic:
        return None
    row = query_one(
        "SELECT id FROM lessons WHERE subject_slug = %s AND slug = %s LIMIT 1",
        (subj.lower(), topic.lower()),
        conn=conn,
    )
    return (row or {}).get("id")


def count_lessons_by_subject_id(subject_id: str, conn: Optional[Connection] = None) -> int:
    row = query_one(
        "SELECT COUNT(*) AS cnt FROM lessons WHERE subject_id = %s",
        (to_id_str(subject_id),),
        conn=conn,
    )
    return int((row or {}).get("cnt") or 0)


def create_lesson(
    subject_id: str,
    subject_slug: str,
    slug: str,
    title: str,
    content_markdown: str,
    course_id: Optional[str] = None,
    difficulty: str = "Beginner",
    read_time: str = "10 min read",
    summary: str = "",
    code_example: str = "// Practice in CodeLab",
    language: str = "javascript",
    order: Optional[int] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    lid = new_record_id()
    sid = to_id_str(subject_id)
    next_order = (
        int(order)
        if order is not None
        else count_lessons_by_subject_id(sid, conn=conn) + 1
    )
    execute(
        """INSERT INTO lessons (
             id, course_id, subject_id, subject_slug, slug, title, difficulty, read_time,
             summary, content_markdown, code_example, language, sort_order
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            lid,
            to_id_str(course_id),
            sid,
            str(subject_slug).lower().strip(),
            str(slug).lower().strip(),
            str(title).strip(),
            str(difficulty or "Beginner"),
            str(read_time or "10 min read"),
            str(summary or title),
            str(content_markdown),
            str(code_example or "// Practice in CodeLab"),
            str(language or "javascript"),
            next_order,
        ),
        conn=conn,
    )
    return find_lesson_by_id(lid, conn=conn)


def update_lesson_by_id(
    lesson_id: Optional[str], updates: Dict[str, Any], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    lid = to_id_str(lesson_id)
    if not lid:
        return None
    sets = []
    params = []
    if "title" in updates and updates["title"] is not None:
        sets.append("title = %s")
        params.append(str(updates["title"]).strip())
    if "difficulty" in updates and updates["difficulty"] is not None:
        sets.append("difficulty = %s")
        params.append(str(updates["difficulty"]))
    if "summary" in updates and updates["summary"] is not None:
        sets.append("summary = %s")
        params.append(str(updates["summary"]))
    if "contentMarkdown" in updates and updates["contentMarkdown"] is not None:
        sets.append("content_markdown = %s")
        params.append(str(updates["contentMarkdown"]))
    if "codeExample" in updates and updates["codeExample"] is not None:
        sets.append("code_example = %s")
        params.append(str(updates["codeExample"]))
    if sets:
        params.append(lid)
        execute(f"UPDATE lessons SET {', '.join(sets)} WHERE id = %s", tuple(params), conn=conn)
    return find_lesson_by_id(lid, conn=conn)


def delete_lesson_by_id(lesson_id: Optional[str], conn: Optional[Connection] = None) -> int:
    lid = to_id_str(lesson_id)
    if not lid:
        return 0
    return execute("DELETE FROM lessons WHERE id = %s", (lid,), conn=conn)


def search_lessons(query_text: str, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    q = str(query_text or "").strip()
    if not q:
        return []
    pattern = f"%{escape_like_pattern(q.lower())}%"
    rows = query_all(
        r"""SELECT l.id, l.slug, l.title, l.difficulty, l.subject_slug,
                   s.slug AS s_slug, s.name AS s_name
            FROM lessons l
            LEFT JOIN subjects s ON s.id = l.subject_id
            WHERE LOWER(l.title) LIKE %s ESCAPE '\\'
               OR LOWER(COALESCE(l.summary, '')) LIKE %s ESCAPE '\\'
            ORDER BY l.sort_order ASC
            LIMIT 25""",
        (pattern, pattern),
        conn=conn,
    )
    return [
        {
            "id": r["id"],
            "slug": r["slug"],
            "title": r["title"],
            "difficulty": r.get("difficulty") or "Beginner",
            "subject": (
                {"slug": r["s_slug"], "name": r["s_name"]}
                if r.get("s_slug")
                else {"slug": r["subject_slug"], "name": r["subject_slug"]}
            ),
        }
        for r in rows
    ]


def list_assignments(include_all: bool = False, conn: Optional[Connection] = None) -> List[Dict[str, Any]]:
    if include_all:
        rows = query_all(
            "SELECT * FROM assignments ORDER BY sort_order ASC, created_at DESC",
            conn=conn,
        )
    else:
        rows = query_all(
            "SELECT * FROM assignments WHERE is_coding_challenge = 0 ORDER BY sort_order ASC, created_at DESC",
            conn=conn,
        )
    return [m for r in rows if (m := map_assignment_row(r)) is not None]


def list_coding_problems(
    difficulty: Optional[str] = None,
    category: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> List[Dict[str, Any]]:
    conditions = ["is_coding_challenge = 1"]
    params: List[Any] = []
    if difficulty and difficulty != "All":
        conditions.append("difficulty = %s")
        params.append(str(difficulty))
    if category and category != "All":
        conditions.append("category = %s")
        params.append(str(category))

    rows = query_all(
        f"SELECT * FROM assignments WHERE {' AND '.join(conditions)} ORDER BY sort_order ASC, created_at ASC",
        tuple(params),
        conn=conn,
    )
    return [m for r in rows if (m := map_assignment_row(r)) is not None]


def find_assignment_by_id(
    assignment_id: Optional[str], conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    aid = to_id_str(assignment_id)
    if not aid:
        return None
    row = query_one("SELECT * FROM assignments WHERE id = %s LIMIT 1", (aid,), conn=conn)
    return map_assignment_row(row)


def find_assignment_by_slug(
    slug: Optional[str],
    is_coding_challenge: Optional[bool] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(slug)
    if not clean:
        return None
    if is_coding_challenge is True:
        row = query_one(
            "SELECT * FROM assignments WHERE slug = %s AND is_coding_challenge = 1 LIMIT 1",
            (clean.lower(),),
            conn=conn,
        )
    else:
        row = query_one(
            "SELECT * FROM assignments WHERE slug = %s LIMIT 1",
            (clean.lower(),),
            conn=conn,
        )
    return map_assignment_row(row)


def create_assignment(
    slug: str,
    title: str,
    description: str,
    instructions: str = "",
    difficulty: str = "Medium",
    category: str = "Coursework",
    due_date: Any = None,
    max_marks: int = 100,
    is_coding_challenge: bool = False,
    created_by: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    aid = new_record_id()
    execute(
        """INSERT INTO assignments (
             id, slug, title, difficulty, category, description, instructions,
             due_date, max_marks, is_coding_challenge, created_by
           ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            aid,
            str(slug).lower().strip(),
            str(title).strip(),
            str(difficulty or "Medium"),
            str(category or "Coursework"),
            str(description).strip(),
            str(instructions or ""),
            to_dt_or_none(due_date),
            int(max_marks or 100),
            1 if is_coding_challenge else 0,
            to_id_str(created_by),
        ),
        conn=conn,
    )
    return find_assignment_by_id(aid, conn=conn)


def delete_assignment_cascade(assignment_id: Optional[str], conn: Optional[Connection] = None) -> int:
    aid = to_id_str(assignment_id)
    if not aid:
        return 0
    with transaction(conn) as tx:
        execute("DELETE FROM submissions WHERE assignment_id = %s", (aid,), conn=tx)
        return execute("DELETE FROM assignments WHERE id = %s", (aid,), conn=tx)
