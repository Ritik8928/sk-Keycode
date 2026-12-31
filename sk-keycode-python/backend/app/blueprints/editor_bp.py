"""CodeLab snippets CRUD and safe external/browser-worker execution routing."""

from flask import Blueprint, current_app, g, jsonify, request
import requests

from ..db import get_connection_status
from ..repositories import snippet_repo
from ..utils.auth_middleware import authenticate_token
from ..utils.ids import is_valid_record_id

editor_bp = Blueprint("editor", __name__)

ALLOWED_LANGUAGES = ("javascript", "python", "cpp", "c", "java", "sql")

CLIENT_ENGINE_INFO = {
    "sql": {
        "engine": "sql.js",
        "label": "SQLite 3 WASM (sql.js in Browser Web Worker)",
        "fullSupport": True,
    },
    "javascript": {
        "engine": "web-worker-js",
        "label": "JavaScript Browser Web Worker",
        "fullSupport": True,
    },
    "python": {
        "engine": "pyodide-skulpt",
        "label": "Python 3 WASM (Pyodide/Skulpt in Browser Web Worker)",
        "fullSupport": True,
    },
    "cpp": {
        "engine": "jscpp-subset",
        "label": "C++ Fallback Subset (JSCPP — no g++/GCC STL)",
        "fullSupport": False,
        "notice": (
            "Shared cPanel Starter does not provide a g++ compiler. "
            "Basic C++ syntax runs in the browser via JSCPP subset interpreter; STL headers and std:: prefixes are restricted."
        ),
    },
    "c": {
        "engine": "jscpp-subset",
        "label": "C Fallback Subset (JSCPP — no gcc)",
        "fullSupport": False,
        "notice": (
            "Shared cPanel Starter does not provide a gcc compiler. "
            "Standard C fundamentals run in the browser via JSCPP subset interpreter."
        ),
    },
}


@editor_bp.get("/api/editor/health")
def editor_health():
    settings = current_app.config["SETTINGS"]
    has_external = bool(settings.sandbox_runner_url)
    return jsonify(
        {
            "status": "ok",
            "service": "editor-service",
            "database": get_connection_status(),
            "externalSandboxConfigured": has_external,
            "executionMode": "external-sandbox" if has_external else "browser-wasm-worker",
            "clientSupportedLanguages": list(CLIENT_ENGINE_INFO.keys()),
            "serverSupportedLanguages": list(ALLOWED_LANGUAGES) if has_external else [],
        }
    )


@editor_bp.post("/api/editor/run")
@authenticate_token
def run_code():
    body = request.get_json(silent=True) or {}
    language = str(body.get("language") or "").strip().lower()
    code = str(body.get("code") or "")
    stdin = str(body.get("stdin") or "")

    if language not in ALLOWED_LANGUAGES:
        return jsonify({"error": f"Unsupported language: {language or 'empty'}"}), 400
    if not code.strip():
        return jsonify({"error": "Code cannot be empty"}), 400
    if len(code) > 50000:
        return jsonify({"error": "Code exceeds maximum length of 50000 characters"}), 400

    settings = current_app.config["SETTINGS"]
    if settings.sandbox_runner_url:
        headers = {"Content-Type": "application/json"}
        if settings.sandbox_runner_secret:
            headers["X-Sandbox-Secret"] = settings.sandbox_runner_secret
        try:
            resp = requests.post(
                f"{settings.sandbox_runner_url}/editor/run",
                json={"language": language, "code": code, "stdin": stdin},
                headers=headers,
                timeout=10,
            )
            data = resp.json() if resp.content else {}
            if resp.ok:
                return jsonify(data), 200
            return jsonify({"error": data.get("error") or "External sandbox execution failed"}), resp.status_code
        except requests.RequestException as exc:
            return jsonify({"error": f"External sandbox runner unavailable: {exc}"}), 503

    # Shared cPanel Passenger WSGI MUST NEVER execute untrusted user code locally.
    if language == "java":
        java_reason = (
            "Java execution is unsupported on GoDaddy cPanel Starter hosting because a JDK "
            "(javac/java) is not available and no external sandbox runner (SANDBOX_RUNNER_URL) is configured."
        )
        return jsonify(
            {
                "executed": False,
                "executionTarget": "unsupported",
                "error": java_reason,
                "stdout": "",
                "stderr": java_reason,
                "exitCode": 1,
                "executionTimeMs": 0,
                "runtime": "JDK Unavailable",
            }
        ), 200

    info = CLIENT_ENGINE_INFO[language]
    return jsonify(
        {
            "executed": False,
            "executionTarget": "browser-worker",
            "clientEngine": info["engine"],
            "fullSupport": info["fullSupport"],
            "notice": info.get("notice")
            or "Execute safely inside the client Browser Web Worker runtime; cPanel WSGI never runs untrusted code server-side.",
            "stdout": "",
            "stderr": (
                "Server-side execution is disabled on shared cPanel hosting; "
                f"run this {language.upper()} snippet in the browser {info['label']} worker or configure SANDBOX_RUNNER_URL."
            ),
            "exitCode": 1,
            "executionTimeMs": 0,
            "runtime": info["label"],
        }
    ), 200


@editor_bp.get("/api/editor/snippets")
@authenticate_token
def list_snippets():
    req_user = g.current_user
    target_user_id = (
        str(request.args.get("userId"))
        if req_user["role"] == "ADMIN" and request.args.get("userId")
        else req_user["userId"]
    )
    return jsonify({"snippets": snippet_repo.list_snippets_by_user_id(target_user_id, limit=30)})


@editor_bp.post("/api/editor/snippets")
@authenticate_token
def create_snippet():
    body = request.get_json(silent=True) or {}
    title = str(body.get("title") or "").strip()
    language = str(body.get("language") or "").strip()
    code = str(body.get("code") or "")
    if not title or len(title) > 120:
        return jsonify({"error": "Snippet title must be 1 to 120 characters"}), 400
    if not language:
        return jsonify({"error": "Language is required"}), 400
    if not code.strip():
        return jsonify({"error": "Code is required"}), 400

    exec_ms = body.get("executionTimeMs")
    parsed_ms = int(exec_ms) if isinstance(exec_ms, (int, float)) and not isinstance(exec_ms, bool) else None

    snippet = snippet_repo.create_snippet(
        user_id=g.current_user["userId"],
        title=title,
        language=language,
        code=code,
        stdin=body.get("stdin"),
        output=body.get("output"),
        execution_time_ms=parsed_ms,
    )
    return jsonify({"snippet": snippet}), 201


@editor_bp.delete("/api/editor/snippets/<snippet_id>")
@authenticate_token
def delete_snippet(snippet_id: str):
    if not is_valid_record_id(snippet_id):
        return jsonify({"error": "Invalid snippet ID"}), 400
    existing = snippet_repo.find_snippet_by_id(snippet_id)
    if not existing:
        return jsonify({"error": "Snippet not found"}), 404
    if existing["userId"] != g.current_user["userId"] and g.current_user["role"] != "ADMIN":
        return jsonify({"error": "Forbidden: You can only delete your own snippets."}), 403
    snippet_repo.delete_snippet_by_id(existing["id"])
    return jsonify({"deleted": True})
