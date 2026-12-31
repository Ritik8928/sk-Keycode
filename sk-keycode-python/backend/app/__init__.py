"""Flask application factory, Passenger/alias middleware, security headers, and health checks."""

from datetime import date, datetime, timezone
from decimal import Decimal
import re
from typing import Any, Dict, Optional
from flask import Flask, g, jsonify, make_response, request
from flask.json.provider import DefaultJSONProvider
import pymysql
from werkzeug.middleware.proxy_fix import ProxyFix

from .config import Settings, load_settings
from .db import close_db, get_connection_status, ping_db
from .utils.auth_middleware import SESSION_COOKIE_NAME

_SVC_HEALTH_RE = re.compile(r"^/svc/([a-z0-9_-]+)/health/?$")
_SVC_API_RE = re.compile(r"^/svc/[a-z0-9_-]+(/api/.*)$")


class IsoJsonProvider(DefaultJSONProvider):
    """Serialize naive UTC datetimes as ISO-8601 UTC strings ending in 'Z'."""

    def default(self, o: Any) -> Any:
        if isinstance(o, datetime):
            dt = o if o.tzinfo is None else o.astimezone(timezone.utc).replace(tzinfo=None)
            return f"{dt.strftime('%Y-%m-%dT%H:%M:%S')}.{dt.microsecond // 1000:03d}Z"
        if isinstance(o, date):
            return o.isoformat()
        if isinstance(o, Decimal):
            return float(o)
        return super().default(o)


class SubmountAndServiceAliasMiddleware:
    """Normalize cPanel Passenger /api submount SCRIPT_NAME and legacy /svc/<service>/api/* paths."""

    def __init__(self, wsgi_app: Any) -> None:
        self.wsgi_app = wsgi_app

    def __call__(self, environ: Dict[str, Any], start_response: Any) -> Any:
        path = environ.get("PATH_INFO") or "/"
        script_name = (environ.get("SCRIPT_NAME") or "").rstrip("/")

        # Legacy gateway compatibility: /svc/<service>/api/... or /svc/<service>/health
        m_health = _SVC_HEALTH_RE.match(path)
        if m_health:
            path = f"/api/{m_health.group(1)}/health"
        else:
            m_api = _SVC_API_RE.match(path)
            if m_api:
                path = m_api.group(1)

        # Passenger submount compatibility (e.g. Application URL = /api in cPanel)
        if script_name == "/api" and not path.startswith("/api/") and path not in ("/livez", "/readyz"):
            path = "/api" + (path if path.startswith("/") else f"/{path}")
            environ["SCRIPT_NAME"] = ""

        environ["PATH_INFO"] = path
        return self.wsgi_app(environ, start_response)


def create_app(test_settings: Optional[Settings] = None) -> Flask:
    app = Flask(__name__)
    settings = test_settings or load_settings()

    if settings.is_prod and not settings.session_secret:
        raise RuntimeError("SESSION_SECRET or JWT_SECRET must be set when running in production mode.")

    app.config["SETTINGS"] = settings
    app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024  # 2 MB safe cap
    app.json = IsoJsonProvider(app)

    app.wsgi_app = SubmountAndServiceAliasMiddleware(app.wsgi_app)  # type: ignore[method-assign]
    if settings.trust_proxy:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)  # type: ignore[method-assign]

    app.teardown_appcontext(close_db)

    @app.before_request
    def handle_preflight_and_csrf():
        if request.method == "OPTIONS":
            resp = make_response("", 204)
            return _apply_cors_headers(resp, settings)

        # Enforce Origin/Referer match for cookie-authenticated state changes in browsers
        if request.method in ("POST", "PUT", "PATCH", "DELETE") and request.cookies.get(SESSION_COOKIE_NAME):
            origin = (request.headers.get("Origin") or "").strip().rstrip("/")
            if origin:
                allowed = set(settings.cors_origins)
                host_origin = request.host_url.rstrip("/")
                allowed.add(host_origin)
                if origin not in allowed:
                    return jsonify({"error": "Cross-origin request rejected"}), 403
        return None

    @app.after_request
    def apply_security_and_cors(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.is_secure and settings.is_prod:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return _apply_cors_headers(response, settings)

    # Register all 8 service blueprints
    from .blueprints.admission_bp import admission_bp
    from .blueprints.auth_bp import auth_bp
    from .blueprints.chatbot_bp import chatbot_bp
    from .blueprints.contact_bp import contact_bp
    from .blueprints.editor_bp import editor_bp
    from .blueprints.notes_bp import notes_bp
    from .blueprints.portal_bp import portal_bp
    from .blueprints.practice_bp import practice_bp
    from .blueprints.progress_bp import progress_bp

    for bp in (
        auth_bp,
        portal_bp,
        notes_bp,
        editor_bp,
        progress_bp,
        practice_bp,
        contact_bp,
        chatbot_bp,
        admission_bp,
    ):
        app.register_blueprint(bp)

    from .frontend_static import register_frontend

    register_frontend(app)

    @app.get("/livez")
    @app.get("/api/livez")
    def livez():
        return jsonify({"status": "ok", "runtime": "flask-passenger"})

    @app.get("/readyz")
    @app.get("/api/readyz")
    @app.get("/health")
    @app.get("/api/health")
    def readyz():
        ok, err_msg = ping_db()
        db_status = get_connection_status()
        status_code = 200 if ok else 503
        return jsonify(
            {
                "status": "ok" if ok else "unavailable",
                "ready": ok,
                "service": "sk-keycode-flask",
                "database": db_status,
                **({"error": err_msg} if err_msg else {}),
            }
        ), status_code

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_err):
        return jsonify({"error": "Method not allowed"}), 405

    @app.errorhandler(pymysql.Error)
    def handle_mysql_error(err):
        return jsonify({"error": "Database operation failed", "detail": str(err.__class__.__name__)}), 503

    @app.errorhandler(Exception)
    def handle_unexpected_error(err):
        app.logger.exception("Unhandled server error: %s", err)
        return jsonify({"error": "Internal server error"}), 500

    return app


def _apply_cors_headers(response, settings: Settings):
    origin = (request.headers.get("Origin") or "").strip().rstrip("/")
    allowed = set(settings.cors_origins)
    host_origin = request.host_url.rstrip("/")
    allowed.add(host_origin)

    if origin and (origin in allowed or not settings.is_prod):
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response
