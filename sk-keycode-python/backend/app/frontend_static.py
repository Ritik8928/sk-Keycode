"""Serve the static SK KeyCode site from public_html when Passenger owns the domain root.

Apache can still serve these files directly. This module is the fallback so a
Flask-only process returns the real homepage instead of a JSON 404.
"""

import os
from typing import Optional
from urllib.parse import quote, unquote

from flask import Flask, Response, current_app, jsonify, redirect, request, send_from_directory

from .utils.auth_middleware import SESSION_COOKIE_NAME, needs_password_setup, verify_request_session

_API_PREFIXES = ("api", "svc")
_API_EXACT = {"api", "svc", "livez", "readyz", "health"}
_INDEX_DIRS = {"", "notes", "portfolio", "admin", "auth", "admission"}
_PASSWORD_SETUP_EXEMPT_REL = frozenset(
    {
        "auth/set-password.html",
        "auth/login.html",
        "auth/register.html",
        "auth/forgot-password.html",
        "auth/reset-password.html",
        "404.html",
    }
)


def public_html_dir() -> str:
    override = os.environ.get("PUBLIC_HTML_DIR", "").strip()
    if override:
        return os.path.abspath(override)
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.abspath(os.path.join(backend_dir, "..", "public_html"))


def _safe_parts(req_path: str) -> Optional[list]:
    raw = unquote(req_path or "").replace("\\", "/").strip()
    if "\x00" in raw:
        return None
    parts = []
    for part in raw.split("/"):
        if part in ("", "."):
            continue
        if part == ".." or part.startswith("."):
            return None
        parts.append(part)
    return parts


def _is_file(root: str, rel: str) -> bool:
    full = os.path.normpath(os.path.join(root, *rel.split("/")))
    root_norm = os.path.normpath(root)
    return full.startswith(root_norm) and os.path.isfile(full)


def resolve_public_rel(req_path: str) -> Optional[str]:
    """Map a URL path to a file inside public_html, including clean-URL rewrites."""
    parts = _safe_parts(req_path)
    if parts is None:
        return None
    root = public_html_dir()
    if not os.path.isdir(root):
        return None

    if parts and parts[0] in _API_PREFIXES:
        return None

    rel = "/".join(parts)

    if rel == "" or (len(parts) == 1 and parts[0] in _INDEX_DIRS and os.path.isdir(os.path.join(root, parts[0] if parts else ""))):
        index_rel = "index.html" if not parts else f"{parts[0]}/index.html"
        if _is_file(root, index_rel):
            return index_rel

    if parts and os.path.isdir(os.path.join(root, *parts)):
        index_rel = "/".join(parts + ["index.html"])
        if _is_file(root, index_rel):
            return index_rel

    if _is_file(root, rel):
        return rel

    html_rel = f"{rel}.html" if rel else "index.html"
    if rel and _is_file(root, html_rel):
        return html_rel

    if len(parts) == 2 and parts[0] == "portfolio" and parts[1] not in ("index.html", "view.html"):
        if _is_file(root, "portfolio/view.html"):
            return "portfolio/view.html"

    if len(parts) == 2 and parts[0] == "notes" and parts[1] not in ("index.html", "subject.html", "topic.html"):
        if _is_file(root, "notes/subject.html"):
            return "notes/subject.html"

    if len(parts) == 3 and parts[0] == "notes":
        if _is_file(root, "notes/topic.html"):
            return "notes/topic.html"

    return None


def register_frontend(app: Flask) -> None:
    @app.route("/", defaults={"req_path": ""}, methods=["GET", "HEAD"])
    @app.route("/<path:req_path>", methods=["GET", "HEAD"])
    def serve_public_html(req_path: str):
        parts = _safe_parts(req_path)
        if parts is None:
            return _html_404()
        if (parts and parts[0] in _API_PREFIXES) or (len(parts) == 1 and parts[0] in _API_EXACT):
            return jsonify({"error": "Endpoint not found"}), 404

        rel = resolve_public_rel(req_path)
        if not rel:
            return _html_404()

        if (
            rel.endswith(".html")
            and rel not in _PASSWORD_SETUP_EXEMPT_REL
            and request.cookies.get(SESSION_COOKIE_NAME)
        ):
            try:
                auth_user = verify_request_session()
            except Exception:
                auth_user = None
            if needs_password_setup(auth_user):
                cur_path = request.path or "/"
                if request.query_string:
                    qs = request.query_string.decode("utf-8", errors="ignore")
                    if qs:
                        cur_path = f"{cur_path}?{qs}"
                safe_next = (
                    cur_path
                    if cur_path.startswith("/") and not cur_path.startswith("//")
                    else ""
                )
                dest = (
                    f"/auth/set-password?next={quote(safe_next, safe='/')}"
                    if safe_next and safe_next != "/"
                    else "/auth/set-password"
                )
                resp = redirect(dest, code=302)
                resp.headers["Cache-Control"] = "no-store"
                return resp

        response = send_from_directory(public_html_dir(), rel)
        settings = current_app.config.get("SETTINGS")
        is_dev = settings is not None and not settings.is_prod
        if rel.endswith(".html") or (is_dev and rel.endswith((".css", ".js"))):
            response.headers["Cache-Control"] = "no-cache"
        return response


def _html_404() -> Response:
    root = public_html_dir()
    page = os.path.join(root, "404.html")
    if os.path.isfile(page):
        response = send_from_directory(root, "404.html")
        response.status_code = 404
        response.headers["Cache-Control"] = "no-cache"
        return response
    return Response("Not found", status=404, mimetype="text/plain")
