"""JWT session cookies, Bearer auth, bcrypt password hashing, and RBAC decorators."""

from datetime import datetime, timedelta, timezone
from functools import wraps
import hashlib
import uuid
from typing import Any, Callable, Dict, Optional
import bcrypt
from flask import Response, current_app, g, jsonify, request
import jwt

from ..repositories import session_repo, user_repo
from ..utils.ids import to_dt_or_none, to_id_str, utc_now_naive

SESSION_COOKIE_NAME = "sk_session"
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
REMEMBER_TTL_SECONDS = 30 * 24 * 60 * 60


class AccountStatusError(PermissionError):
    """Raised when an authenticated user account is INACTIVE or SUSPENDED."""


class SessionServiceUnavailableError(RuntimeError):
    """Raised when MySQL is unreachable during session verification."""


def get_session_secret() -> str:
    settings = current_app.config["SETTINGS"]
    secret = (settings.session_secret or "").strip()
    if secret:
        return secret
    if settings.is_prod:
        raise RuntimeError("SESSION_SECRET (or JWT_SECRET) must be set in production")
    return "sk-classes-super-secret-jwt-key-2026"


def hash_password(plain: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(str(plain).encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: Optional[str]) -> bool:
    if not plain or not hashed:
        return False
    try:
        return bcrypt.checkpw(str(plain).encode("utf-8"), str(hashed).encode("utf-8"))
    except ValueError:
        return False


def hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(str(raw_token).encode("utf-8")).hexdigest()


def extract_token() -> Optional[str]:
    cookie_token = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if token and token not in ("null", "undefined"):
            return token
    return None


def verify_request_session() -> Optional[Dict[str, Any]]:
    token = extract_token()
    if not token:
        return None
    try:
        decoded = jwt.decode(token, get_session_secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        return None

    try:
        user_id = to_id_str(decoded.get("userId") or decoded.get("id") or decoded.get("sub"))
        jti = decoded.get("jti")
        if not user_id or not jti:
            return None

        session = session_repo.find_session_by_jti(jti)
        if not session or session.get("revokedAt"):
            return None
        expires_at = to_dt_or_none(session.get("expiresAt"))
        if expires_at is None or expires_at <= utc_now_naive():
            return None

        user = user_repo.find_by_id(user_id)
        if not user:
            return None
        if user.get("status") != "ACTIVE":
            raise AccountStatusError(
                "Account is inactive or suspended. Contact SK Classes Admin."
            )

        return {
            "id": user["id"],
            "userId": user["id"],
            "legacyId": user.get("legacyId") or None,
            "studentId": user["studentId"],
            "registrationId": user.get("registrationId") or None,
            "officialStudentId": user.get("officialStudentId") or None,
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "isSelfRegistered": bool(user.get("isSelfRegistered")),
            "isOfficialStudent": bool(user.get("isOfficialStudent")),
            "hasPassword": user.get("hasPassword") is not False,
            "status": user["status"],
            "jti": jti,
        }
    except AccountStatusError:
        raise
    except Exception as exc:
        raise SessionServiceUnavailableError("Session verification temporarily unavailable") from exc


_PASSWORD_SETUP_ALLOWED_ENDPOINTS = frozenset(
    {
        "auth.get_me",
        "auth.set_password",
        "auth.logout",
        "auth.get_session",
    }
)


def needs_password_setup(auth_user: Optional[Dict[str, Any]]) -> bool:
    """Return True only when an authenticated user explicitly has hasPassword=False."""
    return bool(auth_user and auth_user.get("hasPassword") is False)


def password_setup_required_response():
    return (
        jsonify(
            {
                "error": "Please set a new password to complete your account setup before continuing.",
                "needsPasswordSetup": True,
                "redirectTo": "/auth/set-password",
            }
        ),
        403,
    )


def authenticate_token(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            auth_user = verify_request_session()
        except AccountStatusError as exc:
            return jsonify({"error": str(exc)}), 403
        except SessionServiceUnavailableError as exc:
            return jsonify({"error": str(exc)}), 503
        if not auth_user:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        if needs_password_setup(auth_user) and request.endpoint not in _PASSWORD_SETUP_ALLOWED_ENDPOINTS:
            return password_setup_required_response()
        g.current_user = auth_user
        return fn(*args, **kwargs)

    return wrapper


def optional_auth(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            g.current_user = verify_request_session()
        except Exception:
            g.current_user = None
        return fn(*args, **kwargs)

    return wrapper


def require_admin(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = getattr(g, "current_user", None)
        if not user or user.get("role") != "ADMIN":
            return jsonify({"error": "Admin access required"}), 403
        return fn(*args, **kwargs)

    return wrapper


def is_owner_or_admin(req_user: Optional[Dict[str, Any]], target_id: Any) -> bool:
    if not req_user:
        return False
    if req_user.get("role") == "ADMIN":
        return True
    if not target_id:
        return False
    target = str(target_id).strip()
    if target == "me":
        return True
    upper_target = target.upper()
    return (
        target == req_user.get("userId")
        or target == req_user.get("id")
        or bool(req_user.get("legacyId") and target == req_user.get("legacyId"))
        or upper_target == str(req_user.get("studentId") or "").upper()
        or bool(req_user.get("registrationId") and upper_target == str(req_user.get("registrationId")).upper())
        or bool(req_user.get("officialStudentId") and upper_target == str(req_user.get("officialStudentId")).upper())
    )


def create_session_for_user(
    user: Dict[str, Any],
    response: Optional[Response] = None,
    remember_me: bool = False,
) -> str:
    ttl_seconds = REMEMBER_TTL_SECONDS if remember_me else SESSION_TTL_SECONDS
    jti = uuid.uuid4().hex
    now_utc = datetime.now(timezone.utc)
    expires_at_dt = (now_utc + timedelta(seconds=ttl_seconds)).replace(tzinfo=None)
    user_id_str = to_id_str(user.get("id") or user.get("_id")) or ""

    session_repo.create_session(
        jti=jti,
        user_id=user_id_str,
        user_agent=str(request.headers.get("User-Agent") or "")[:240],
        expires_at=expires_at_dt,
    )

    token = jwt.encode(
        {
            "sub": user_id_str,
            "userId": user_id_str,
            "id": user_id_str,
            "studentId": user["studentId"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "jti": jti,
            "iat": int(now_utc.timestamp()),
            "exp": int((now_utc + timedelta(seconds=ttl_seconds)).timestamp()),
        },
        get_session_secret(),
        algorithm="HS256",
    )

    if response is not None:
        is_https = request.is_secure or request.headers.get("X-Forwarded-Proto", "").lower() == "https"
        is_prod = current_app.config["SETTINGS"].is_prod
        response.set_cookie(
            SESSION_COOKIE_NAME,
            token,
            max_age=ttl_seconds,
            httponly=True,
            samesite="Lax",
            secure=bool(is_https and is_prod),
            path="/",
        )
    return token


def revoke_session_from_request(response: Optional[Response] = None) -> None:
    token = extract_token()
    if token:
        try:
            decoded = jwt.decode(token, get_session_secret(), algorithms=["HS256"])
            jti = decoded.get("jti")
            if jti:
                session_repo.revoke_session_by_jti(jti)
        except Exception:
            pass
    if response is not None:
        response.delete_cookie(SESSION_COOKIE_NAME, path="/")
