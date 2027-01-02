"""Notes, courses, subjects, lessons, and assignments blueprint."""

import re
import time
from flask import Blueprint, g, jsonify, request

from ..db import get_connection_status, is_duplicate_entry_error, transaction
from ..repositories import curriculum_repo, submission_repo
from ..utils.auth_middleware import authenticate_token, require_admin
from ..utils.ids import is_valid_record_id
from ..utils.notification_helpers import create_assignment_notification
from ..utils.student_helpers import ensure_default_courses

notes_bp = Blueprint("notes", __name__)


def _slugify(raw: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")


@notes_bp.get("/api/notes/health")
def notes_health():
    return jsonify({"status": "ok", "service": "notes-service", "database": get_connection_status()})


@notes_bp.get("/api/notes/courses")
@authenticate_token
def list_courses():
    published_only = str(
        request.args.get("publishedOnly") or request.args.get("published") or ""
    ).strip().lower() in ("1", "true")
    if not curriculum_repo.list_courses():
        ensure_default_courses()
    return jsonify({"courses": curriculum_repo.list_courses(published_only=published_only)})


@notes_bp.get("/api/notes/subjects")
def list_subjects():
    return jsonify({"subjects": curriculum_repo.list_subjects_with_topics_summary()})


@notes_bp.get("/api/notes/subjects/<subject_slug>")
@authenticate_token
def get_subject(subject_slug: str):
    subject = curriculum_repo.find_subject_by_slug(subject_slug)
    if not subject:
        return jsonify({"error": "Subject not found"}), 404
    topics = curriculum_repo.list_lessons_summary_by_subject_id(subject["id"])
    return jsonify({"subject": {**subject, "topics": topics}})


@notes_bp.get("/api/notes/subjects/<subject_slug>/<topic_slug>")
@authenticate_token
def get_topic(subject_slug: str, topic_slug: str):
    subject = curriculum_repo.find_subject_by_slug(subject_slug)
    if not subject:
        return jsonify({"error": "Subject not found"}), 404

    topic = curriculum_repo.find_lesson_by_subject_and_slug(subject["id"], topic_slug)
    if not topic:
        return jsonify({"error": "Topic not found"}), 404

    siblings = curriculum_repo.list_lesson_siblings_by_subject_id(subject["id"])
    idx = next((i for i, s in enumerate(siblings) if s["slug"] == topic["slug"]), -1)
    prev_topic = siblings[idx - 1] if idx > 0 else None
    next_topic = siblings[idx + 1] if 0 <= idx < len(siblings) - 1 else None

    return jsonify(
        {
            "topic": {**topic, "subject": subject},
            "siblings": siblings,
            "prevTopic": prev_topic,
            "nextTopic": next_topic,
        }
    )


@notes_bp.get("/api/notes/search")
@authenticate_token
def search_notes():
    q = str(request.args.get("q") or "").strip()
    if not q:
        return jsonify({"topics": []})
    return jsonify({"topics": curriculum_repo.search_lessons(q)})


@notes_bp.get("/api/notes/assignments")
@authenticate_token
def list_assignments():
    include_all = str(request.args.get("all") or "").lower() == "true"
    items = curriculum_repo.list_assignments(include_all=include_all)
    user_subs = submission_repo.find_latest_submissions_by_user_grouped(g.current_user["userId"])
    enriched = [
        {**a, "mySubmission": user_subs.get(a["id"])}
        for a in items
    ]
    return jsonify({"assignments": enriched})


@notes_bp.post("/api/notes/assignments/<assignment_id>/submit")
@authenticate_token
def submit_assignment(assignment_id: str):
    if not is_valid_record_id(assignment_id):
        return jsonify({"error": "Invalid assignment ID"}), 400
    assignment = curriculum_repo.find_assignment_by_id(assignment_id)
    if not assignment:
        return jsonify({"error": "Assignment not found"}), 404

    body = request.get_json(silent=True) or {}
    notes = str(body.get("notes") or "").strip()
    code = str(body.get("code") or "").strip()
    attachment_url = str(body.get("attachmentUrl") or "").strip()
    if not notes and not code and not attachment_url:
        return jsonify({"error": "Provide solution notes, code, or attachment link"}), 400

    submission = submission_repo.create_submission(
        user_id=g.current_user["userId"],
        assignment_id=assignment["id"],
        problem_slug=assignment["slug"],
        language=str(body.get("language") or "javascript"),
        code=code,
        notes=notes,
        attachment_url=attachment_url,
        status="SUBMITTED",
    )
    return jsonify({"submission": submission}), 201


@notes_bp.post("/api/notes/admin/courses")
@authenticate_token
@require_admin
def admin_create_course():
    body = request.get_json(silent=True)
    if body is None:
        body = {}
    if not isinstance(body, dict):
        return jsonify({"error": "Invalid JSON request body."}), 400
    title = str(body.get("title") or "").strip()
    slug = str(body.get("slug") or _slugify(title)).strip()
    if not title or not slug:
        return jsonify({"error": "Course title is required"}), 400
    if "isPublished" in body:
        raw_is_published = body["isPublished"]
        if not isinstance(raw_is_published, bool):
            return jsonify({"error": "isPublished must be a boolean (true or false)."}), 400
        is_published = raw_is_published
    else:
        is_published = True
    try:
        batches = body.get("batchTimings")
        course = curriculum_repo.create_course(
            slug=slug,
            title=title,
            category=str(body.get("category") or "Full Stack"),
            description=str(body.get("description") or ""),
            level=str(body.get("level") or "Beginner to Pro"),
            duration=str(body.get("duration") or "12 Weeks"),
            batch_timings=batches if isinstance(batches, list) else ["Morning", "Evening", "Weekend"],
            order=int(body.get("order") or 10),
            is_published=is_published,
        )
        return jsonify({"course": course}), 201
    except Exception as exc:
        msg = "Course slug already exists" if is_duplicate_entry_error(exc) else (str(exc) or "Failed to create course")
        return jsonify({"error": msg}), 400


@notes_bp.delete("/api/notes/admin/courses/<course_id>")
@authenticate_token
@require_admin
def admin_delete_course(course_id: str):
    if not is_valid_record_id(course_id):
        return jsonify({"error": "Invalid course ID"}), 400
    curriculum_repo.delete_course_by_id(course_id)
    return jsonify({"deleted": True})


@notes_bp.post("/api/notes/admin/subjects")
@authenticate_token
@require_admin
def admin_create_subject():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name") or "").strip()
    slug = str(body.get("slug") or _slugify(name)).strip()
    if not name or not slug:
        return jsonify({"error": "Subject name is required"}), 400
    try:
        raw_order = body.get("order")
        subject = curriculum_repo.create_subject(
            slug=slug,
            name=name,
            course_id=body.get("courseId"),
            category=str(body.get("category") or "Languages"),
            description=str(body.get("description") or f"{name} structured curriculum notes."),
            icon=str(body.get("icon") or "Code2"),
            color=str(body.get("color") or "#6366f1"),
            order=int(raw_order) if raw_order is not None else None,
        )
        return jsonify({"subject": subject}), 201
    except Exception as exc:
        msg = "Subject slug already exists" if is_duplicate_entry_error(exc) else (str(exc) or "Failed to create subject")
        return jsonify({"error": msg}), 400


@notes_bp.delete("/api/notes/admin/subjects/<subject_id>")
@authenticate_token
@require_admin
def admin_delete_subject(subject_id: str):
    if not is_valid_record_id(subject_id):
        return jsonify({"error": "Invalid subject ID"}), 400
    subj = curriculum_repo.find_subject_by_id(subject_id)
    if not subj:
        return jsonify({"error": "Subject not found"}), 404
    curriculum_repo.delete_subject_cascade(subj["id"])
    return jsonify({"deleted": True})


@notes_bp.post("/api/notes/admin/lessons")
@authenticate_token
@require_admin
def admin_create_lesson():
    body = request.get_json(silent=True) or {}
    subject_slug = str(body.get("subjectSlug") or "").strip().lower()
    title = str(body.get("title") or "").strip()
    slug = str(body.get("slug") or _slugify(title)).strip()
    content_md = str(body.get("contentMarkdown") or "").strip()
    if not subject_slug or not title or not slug or not content_md:
        return jsonify({"error": "subjectSlug, title, and contentMarkdown are required"}), 400

    subject = curriculum_repo.find_subject_by_slug(subject_slug)
    if not subject:
        return jsonify({"error": "Subject not found"}), 404

    try:
        raw_order = body.get("order")
        lesson = curriculum_repo.create_lesson(
            subject_id=subject["id"],
            subject_slug=subject["slug"],
            course_id=subject.get("courseId"),
            slug=slug,
            title=title,
            difficulty=str(body.get("difficulty") or "Beginner"),
            read_time=str(body.get("readTime") or "10 min read"),
            summary=str(body.get("summary") or title),
            content_markdown=content_md,
            code_example=str(body.get("codeExample") or "// Practice in CodeLab"),
            language=str(body.get("language") or "javascript"),
            order=int(raw_order) if raw_order is not None else None,
        )
        return jsonify({"lesson": lesson}), 201
    except Exception as exc:
        msg = (
            "Lesson slug already exists for this subject"
            if is_duplicate_entry_error(exc)
            else (str(exc) or "Failed to create lesson note")
        )
        return jsonify({"error": msg}), 400


@notes_bp.patch("/api/notes/admin/lessons/<lesson_id>")
@authenticate_token
@require_admin
def admin_update_lesson(lesson_id: str):
    if not is_valid_record_id(lesson_id):
        return jsonify({"error": "Invalid lesson ID"}), 400
    existing = curriculum_repo.find_lesson_by_id(lesson_id)
    if not existing:
        return jsonify({"error": "Lesson not found"}), 404

    body = request.get_json(silent=True) or {}
    updates = {}
    for key in ("title", "difficulty", "summary", "contentMarkdown", "codeExample"):
        if key in body and body[key] is not None:
            updates[key] = str(body[key]).strip() if key == "title" else str(body[key])
    updated = curriculum_repo.update_lesson_by_id(lesson_id, updates)
    return jsonify({"lesson": updated})


@notes_bp.delete("/api/notes/admin/lessons/<lesson_id>")
@authenticate_token
@require_admin
def admin_delete_lesson(lesson_id: str):
    if not is_valid_record_id(lesson_id):
        return jsonify({"error": "Invalid lesson ID"}), 400
    curriculum_repo.delete_lesson_by_id(lesson_id)
    return jsonify({"deleted": True})


@notes_bp.post("/api/notes/admin/assignments")
@authenticate_token
@require_admin
def admin_create_assignment():
    body = request.get_json(silent=True) or {}
    title = str(body.get("title") or "").strip()
    base_slug = _slugify(title)
    slug = str(body.get("slug") or f"{base_slug}-{int(time.time() * 1000):x}").strip()
    description = str(body.get("description") or "").strip()
    if not title or not description:
        return jsonify({"error": "Assignment title and description are required"}), 400

    try:
        with transaction() as conn:
            created = curriculum_repo.create_assignment(
                slug=slug,
                title=title,
                description=description,
                instructions=str(body.get("instructions") or ""),
                difficulty=str(body.get("difficulty") or "Medium"),
                category=str(body.get("category") or "Coursework"),
                due_date=body.get("dueDate"),
                max_marks=int(body.get("maxMarks") or 100),
                is_coding_challenge=bool(body.get("isCodingChallenge")),
                created_by=g.current_user["userId"],
                conn=conn,
            )
            if created and not created.get("isCodingChallenge"):
                create_assignment_notification(created, g.current_user["userId"], conn=conn)
        return jsonify({"assignment": created}), 201
    except Exception as exc:
        return jsonify({"error": str(exc) or "Failed to create assignment"}), 400


@notes_bp.delete("/api/notes/admin/assignments/<assignment_id>")
@authenticate_token
@require_admin
def admin_delete_assignment(assignment_id: str):
    if not is_valid_record_id(assignment_id):
        return jsonify({"error": "Invalid assignment ID"}), 400
    curriculum_repo.delete_assignment_cascade(assignment_id)
    return jsonify({"deleted": True})
