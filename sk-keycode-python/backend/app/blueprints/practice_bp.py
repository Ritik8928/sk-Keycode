"""Coding challenges catalog, verified submission recording, and history blueprint."""

import json
from typing import Any, Dict, List, Optional
from flask import Blueprint, current_app, g, jsonify, request
import requests

from ..db import get_connection_status
from ..repositories import curriculum_repo, submission_repo, user_repo
from ..utils.auth_middleware import authenticate_token, is_owner_or_admin
from ..utils.ids import is_valid_record_id, parse_json_safe

practice_bp = Blueprint("practice", __name__)

ALLOWED_LANGUAGES = ("javascript", "python", "cpp")


def _deep_equal_json(actual_raw: Any, expected: Any) -> bool:
    try:
        actual = json.loads(actual_raw) if isinstance(actual_raw, str) else actual_raw
        return json.dumps(actual, sort_keys=True) == json.dumps(expected, sort_keys=True)
    except Exception:
        return False


def _validate_client_evaluation(
    client_eval: Dict[str, Any], test_cases: List[Dict[str, Any]]
) -> Optional[Dict[str, Any]]:
    """Verify structure and case-by-case expected outputs from browser Web Worker execution."""
    raw_results = client_eval.get("results")
    if not isinstance(raw_results, list) or len(raw_results) != len(test_cases):
        return None
    if not test_cases:
        return None

    verified_results: List[Dict[str, Any]] = []
    passed_count = 0
    for idx, tc in enumerate(test_cases):
        item = raw_results[idx]
        if not isinstance(item, dict):
            return None
        actual_raw = item.get("actual")
        is_error = isinstance(actual_raw, str) and actual_raw.startswith("Error:")
        passed = False if is_error else _deep_equal_json(actual_raw, tc.get("expected"))
        if passed:
            passed_count += 1
        verified_results.append(
            {
                "caseIndex": idx + 1,
                "passed": passed,
                "input": json.dumps(tc.get("args")),
                "expected": json.dumps(tc.get("expected")),
                "actual": actual_raw if isinstance(actual_raw, str) else json.dumps(actual_raw),
            }
        )

    runtime_raw = client_eval.get("runtimeMs")
    runtime_ms = int(runtime_raw) if isinstance(runtime_raw, (int, float)) and runtime_raw >= 0 else 0
    return {
        "passedCount": passed_count,
        "totalCount": len(test_cases),
        "status": "ACCEPTED" if passed_count == len(test_cases) else "WRONG_ANSWER",
        "runtimeMs": runtime_ms,
        "results": verified_results,
    }


@practice_bp.get("/api/practice/health")
def practice_health():
    settings = current_app.config["SETTINGS"]
    return jsonify(
        {
            "status": "ok",
            "service": "practice-service",
            "database": get_connection_status(),
            "externalSandboxConfigured": bool(settings.sandbox_runner_url),
        }
    )


@practice_bp.get("/api/practice/problems")
def list_problems():
    difficulty = request.args.get("difficulty")
    category = request.args.get("category")
    problems = curriculum_repo.list_coding_problems(
        difficulty=str(difficulty) if difficulty else None,
        category=str(category) if category else None,
    )
    return jsonify(
        {
            "problems": [
                {
                    **p,
                    "examples": parse_json_safe(p.get("examplesJson"), []),
                    "starterCode": parse_json_safe(p.get("starterCodeJson"), {}),
                    "testCases": parse_json_safe(p.get("testCasesJson"), []),
                }
                for p in problems
            ]
        }
    )


@practice_bp.get("/api/practice/problems/<slug>")
@authenticate_token
def get_problem(slug: str):
    p = curriculum_repo.find_assignment_by_slug(slug, is_coding_challenge=True)
    if not p:
        return jsonify({"error": "Problem not found"}), 404
    return jsonify(
        {
            "problem": {
                **p,
                "examples": parse_json_safe(p.get("examplesJson"), []),
                "starterCode": parse_json_safe(p.get("starterCodeJson"), {}),
                "testCases": parse_json_safe(p.get("testCasesJson"), []),
            }
        }
    )


@practice_bp.post("/api/practice/submit")
@authenticate_token
def submit_solution():
    body = request.get_json(silent=True) or {}
    problem_slug = str(body.get("problemSlug") or "").strip()
    language = str(body.get("language") or "").strip().lower()
    code = str(body.get("code") or "")

    if not problem_slug:
        return jsonify({"error": "problemSlug is required"}), 400
    if language not in ALLOWED_LANGUAGES:
        return jsonify({"error": "Unsupported language"}), 400
    if not code.strip():
        return jsonify({"error": "Code is required"}), 400

    problem = curriculum_repo.find_assignment_by_slug(problem_slug)
    if not problem:
        return jsonify({"error": "Problem not found"}), 404

    test_cases = parse_json_safe(problem.get("testCasesJson"), [])
    settings = current_app.config["SETTINGS"]
    eval_result: Optional[Dict[str, Any]] = None

    if settings.sandbox_runner_url:
        headers = {"Content-Type": "application/json"}
        if settings.sandbox_runner_secret:
            headers["X-Sandbox-Secret"] = settings.sandbox_runner_secret
        try:
            resp = requests.post(
                f"{settings.sandbox_runner_url}/practice/evaluate",
                json={
                    "language": language,
                    "code": code,
                    "functionName": problem.get("functionName") or "solve",
                    "testCases": test_cases,
                },
                headers=headers,
                timeout=12,
            )
            if not resp.ok:
                err_data = resp.json() if resp.content else {}
                return jsonify({"error": err_data.get("error") or "Sandbox grading failed"}), resp.status_code
            eval_result = resp.json()
        except requests.RequestException as exc:
            return jsonify({"error": f"External challenge sandbox unavailable: {exc}"}), 503
    else:
        if language == "cpp":
            return jsonify(
                {
                    "error": "Live C++ challenge grading requires a C++ compiler on an external sandbox runner. Please submit in JavaScript or Python for browser Web Worker grading.",
                }
            ), 400

        client_eval = body.get("clientEvaluation")
        if not isinstance(client_eval, dict):
            return jsonify(
                {
                    "error": (
                        "Server-side code execution is disabled on shared cPanel hosting. "
                        "Submit test outputs via the browser Web Worker runner (clientEvaluation) or configure SANDBOX_RUNNER_URL."
                    ),
                }
            ), 400

        eval_result = _validate_client_evaluation(client_eval, test_cases)
        if eval_result is None:
            return jsonify({"error": "Invalid or incomplete browser test evaluation payload"}), 400

    submission = submission_repo.create_submission(
        user_id=g.current_user["userId"],
        assignment_id=problem["id"],
        problem_slug=problem["slug"],
        language=language,
        code=code,
        status=eval_result["status"],
        passed_count=eval_result["passedCount"],
        total_count=eval_result["totalCount"],
        runtime_ms=eval_result["runtimeMs"],
    )
    return jsonify({"submission": submission, **eval_result}), 201


@practice_bp.get("/api/practice/submissions/<user_id>")
@authenticate_token
def list_submissions(user_id: str):
    raw_param = user_id.strip()
    target_user_id = g.current_user["userId"] if raw_param == "me" else raw_param
    if not is_valid_record_id(target_user_id):
        u = user_repo.find_by_any_student_id(target_user_id)
        target_user_id = u["id"] if u else ""

    if not target_user_id or not is_owner_or_admin(g.current_user, target_user_id):
        return jsonify({"error": "Forbidden: You can only view your own submissions."}), 403

    submissions = submission_repo.find_submissions_by_user_with_assignment(target_user_id, limit=30)
    return jsonify({"submissions": submissions})
