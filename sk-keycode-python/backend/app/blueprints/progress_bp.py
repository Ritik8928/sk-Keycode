"""Student learning progress, streak, XP, and completion certificate blueprint."""

from datetime import datetime, timezone
import os
from typing import Any, Dict, Optional
from flask import Blueprint, g, jsonify, request

from ..db import get_connection_status, transaction
from ..repositories import progress_repo, submission_repo, user_repo
from ..repositories.progress_repo import AcceptedSubmissionRequiredError
from ..utils.auth_middleware import authenticate_token, is_owner_or_admin, require_admin
from ..utils.ids import is_valid_record_id

progress_bp = Blueprint("progress", __name__)


def _resolve_target_user_id(param_id: str) -> Optional[str]:
    cleaned = str(param_id or "").strip()
    if not cleaned:
        return None
    if not is_valid_record_id(cleaned):
        u = user_repo.find_by_any_student_id(cleaned)
        return u["id"] if u else None
    return cleaned


def _format_progress_response(
    doc: Dict[str, Any], challenge_certificate: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    activities = list(doc.get("activities") or [])
    activities.sort(key=lambda a: str(a.get("createdAt") or ""), reverse=True)
    trimmed_activities = [
        {
            "id": a.get("id") or f"{a.get('type')}-{a.get('title')}",
            "type": a.get("type"),
            "title": a.get("title"),
            "xpEarned": a.get("xpEarned"),
            "createdAt": a.get("createdAt"),
        }
        for a in activities[:20]
    ]
    return {
        "stats": {
            "userId": doc["userId"],
            "streakDays": doc["streakDays"],
            "lastActiveDate": doc["lastActiveDate"],
            "totalSolved": doc["totalSolved"],
            "totalNotesRead": doc["totalNotesRead"],
            "xp": doc["xp"],
        },
        "completedTopics": doc.get("completedLessons") or [],
        "solvedProblems": doc.get("solvedProblems") or [],
        "activities": trimmed_activities,
        "challengeCertificate": challenge_certificate,
    }


def _get_unique_solved_count(
    user_id: str, progress_doc: Optional[Dict[str, Any]], conn=None
) -> int:
    solved_set = {
        p["problemSlug"]
        for p in (progress_doc or {}).get("solvedProblems", [])
        if p.get("problemSlug")
    }
    for slug in submission_repo.find_accepted_problem_slugs_by_user(user_id, conn=conn):
        solved_set.add(slug)
    unique_count = len(solved_set)
    if progress_doc is not None and unique_count > int(progress_doc.get("totalSolved") or 0):
        progress_doc["totalSolved"] = unique_count
        progress_repo.update_total_solved(user_id, unique_count, conn=conn)
    return max(unique_count, int((progress_doc or {}).get("totalSolved") or 0))


def _ensure_challenge_certificate_if_eligible(
    user_id: str, progress_doc: Optional[Dict[str, Any]]
) -> Dict[str, Any]:
    with transaction() as conn:
        solved_count = _get_unique_solved_count(user_id, progress_doc, conn=conn)
        if solved_count < 10:
            return {
                "eligible": False,
                "solvedCount": solved_count,
                "certificate": None,
                "newlyUnlocked": False,
            }

        user_doc = user_repo.find_by_id(user_id, conn=conn)
        profile_doc = user_repo.find_profile_by_user_id(user_id, conn=conn)
        portfolio_doc = user_repo.get_portfolio_by_user_id(user_id, conn=conn, lock=True)

        if not user_doc or not portfolio_doc:
            return {
                "eligible": True,
                "solvedCount": solved_count,
                "certificate": None,
                "newlyUnlocked": False,
            }

        existing = next(
            (
                c
                for c in (portfolio_doc.get("certificates") or [])
                if str(c.get("certificateUuid") or "").startswith("SKC-CERT-")
            ),
            None,
        )
        newly_unlocked = False
        if not existing:
            year = datetime.now(timezone.utc).year
            cert_uuid = f"SKC-CERT-{year}-{os.urandom(4).hex().upper()}"
            existing = user_repo.add_portfolio_certificate(
                portfolio_doc["id"],
                {
                    "certificateUuid": cert_uuid,
                    "title": "10 Coding Challenges Completion Certificate",
                    "issuer": "SK Classes",
                    "courseName": "10 Coding Challenges Mastery Program",
                    "teacherName": "Sahil Khan",
                    "issueDate": progress_repo.today_str(),
                    "solvedCount": solved_count,
                    "credentialUrl": f"/portfolio/{user_doc['studentId']}#certificate",
                },
                conn=conn,
            )
            newly_unlocked = True

        cert_obj = {
            "certificateUuid": existing["certificateUuid"],
            "title": existing["title"],
            "issuer": existing.get("issuer") or "SK Classes",
            "courseName": existing.get("courseName") or "10 Coding Challenges Mastery Program",
            "teacherName": existing.get("teacherName") or "Sahil Khan",
            "issueDate": existing.get("issueDate") or progress_repo.today_str(),
            "solvedCount": max(solved_count, int(existing.get("solvedCount") or 10)),
            "studentName": user_doc["name"],
            "studentId": user_doc["studentId"],
            "enrolledCourse": (profile_doc or {}).get("course") or "Full Stack",
            "credentialUrl": existing.get("credentialUrl") or f"/portfolio/{user_doc['studentId']}#certificate",
        }
        return {
            "eligible": True,
            "solvedCount": solved_count,
            "certificate": cert_obj,
            "newlyUnlocked": newly_unlocked,
        }


@progress_bp.get("/api/progress/health")
def progress_health():
    return jsonify({"status": "ok", "service": "progress-service", "database": get_connection_status()})


@progress_bp.get("/api/progress/me")
@authenticate_token
def progress_me():
    doc = progress_repo.load_progress_bundle(g.current_user["userId"])
    if not doc:
        return jsonify({"error": "Failed to load progress"}), 500
    cert_state = _ensure_challenge_certificate_if_eligible(g.current_user["userId"], doc)
    return jsonify(_format_progress_response(doc, cert_state["certificate"]))


@progress_bp.post("/api/progress/certificate/claim")
@authenticate_token
def claim_certificate():
    doc = progress_repo.load_progress_bundle(g.current_user["userId"])
    cert_state = _ensure_challenge_certificate_if_eligible(g.current_user["userId"], doc)
    if not cert_state["eligible"] or not cert_state["certificate"]:
        solved_count = cert_state["solvedCount"]
        return jsonify(
            {
                "error": f"Solve at least 10 coding challenges to unlock your SK Classes Certificate ({solved_count}/10 completed).",
                "solvedCount": solved_count,
                "requiredCount": 10,
            }
        ), 403
    return jsonify(
        {
            "unlocked": True,
            "solvedCount": cert_state["solvedCount"],
            "certificate": cert_state["certificate"],
        }
    )


@progress_bp.get("/api/progress/admin/overview")
@authenticate_token
@require_admin
def admin_progress_overview():
    return jsonify({"progressRecords": progress_repo.list_all_progress_overview()})


@progress_bp.get("/api/progress/<user_id>")
@authenticate_token
def get_progress_by_user(user_id: str):
    raw_param = user_id.strip()
    target_user_id = (
        g.current_user["userId"] if raw_param == "me" else _resolve_target_user_id(raw_param)
    )
    if not target_user_id or not is_owner_or_admin(g.current_user, target_user_id):
        return jsonify({"error": "Forbidden: You can only view your own learning progress."}), 403

    doc = progress_repo.load_progress_bundle(target_user_id)
    if not doc:
        return jsonify({"error": "Failed to load progress"}), 500
    cert_state = _ensure_challenge_certificate_if_eligible(target_user_id, doc)
    return jsonify(_format_progress_response(doc, cert_state["certificate"]))


@progress_bp.post("/api/progress/note-complete")
@authenticate_token
def note_complete():
    body = request.get_json(silent=True) or {}
    subject_slug = str(body.get("subjectSlug") or "").strip()
    topic_slug = str(body.get("topicSlug") or "").strip()
    if not subject_slug or not topic_slug:
        return jsonify({"error": "subjectSlug and topicSlug are required"}), 400

    res = progress_repo.record_note_completion_tx(
        user_id=g.current_user["userId"],
        subject_slug=subject_slug,
        topic_slug=topic_slug,
        topic_title=body.get("topicTitle"),
    )
    status_code = 200 if res["alreadyCompleted"] else 201
    return jsonify(
        {
            "alreadyCompleted": res["alreadyCompleted"],
            "stats": _format_progress_response(res["bundle"])["stats"],
        }
    ), status_code


@progress_bp.post("/api/progress/problem-solved")
@authenticate_token
def problem_solved():
    body = request.get_json(silent=True) or {}
    problem_slug = str(body.get("problemSlug") or "").strip()
    if not problem_slug:
        return jsonify({"error": "problemSlug is required"}), 400

    try:
        res = progress_repo.record_problem_solved_tx(
            user_id=g.current_user["userId"],
            problem_slug=problem_slug,
            problem_title=body.get("problemTitle"),
            difficulty=str(body.get("difficulty") or "Medium"),
        )
    except AcceptedSubmissionRequiredError as exc:
        return jsonify({"error": str(exc)}), 403

    cert_state = _ensure_challenge_certificate_if_eligible(g.current_user["userId"], res["bundle"])
    formatted = _format_progress_response(res["bundle"], cert_state["certificate"])
    status_code = 200 if res["alreadySolved"] else 201
    return jsonify(
        {
            "alreadySolved": res["alreadySolved"],
            **formatted,
            "newlyUnlocked": cert_state["newlyUnlocked"],
        }
    ), status_code
