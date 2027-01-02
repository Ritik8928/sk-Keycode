"""Authentication, OTP registration, password recovery, Google OAuth, and session blueprint."""

import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
from typing import Any, Dict, Optional, Tuple
from urllib.parse import urlencode
from flask import Blueprint, current_app, g, jsonify, make_response, redirect, request
import requests

from ..db import get_connection_status, is_duplicate_entry_error, transaction
from ..repositories import activity_repo, portfolio_repo, session_repo, user_repo
from ..utils.auth_middleware import (
    SESSION_COOKIE_NAME,
    authenticate_token,
    create_session_for_user,
    get_session_secret,
    hash_password,
    hash_reset_token,
    optional_auth,
    require_admin,
    revoke_session_from_request,
    verify_password,
)
from ..utils.brevo_mailer import escape_html, mask_email, send_brevo_email
from ..utils.ids import to_dt_or_none, utc_now_naive
from ..utils.rate_limit import SlidingWindowLimiter
from ..utils.student_helpers import (
    ensure_companion_docs,
    ensure_default_courses,
    generate_next_registration_id,
    load_full_user_by_id,
)

logger = logging.getLogger(__name__)

auth_bp = Blueprint("auth", __name__)

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _target_from_json(*keys: str) -> str:
    body = request.get_json(silent=True) or {}
    for k in keys:
        if body.get(k):
            return str(body[k])
    return "anon"


_login_limiter = SlidingWindowLimiter(
    key_prefix="login",
    window_seconds=15 * 60,
    max_per_ip=60,
    max_per_target=10,
    target_fn=lambda: _target_from_json("identifier", "email"),
    message="Too many login attempts. Please wait 15 minutes before trying again.",
)

_forgot_pw_limiter = SlidingWindowLimiter(
    key_prefix="forgot_pw",
    window_seconds=15 * 60,
    max_per_ip=30,
    max_per_target=5,
    target_fn=lambda: _target_from_json("email", "identifier"),
    message="Too many password recovery attempts. Please wait 15 minutes before trying again.",
)

_register_limiter = SlidingWindowLimiter(
    key_prefix="register",
    window_seconds=15 * 60,
    max_per_ip=25,
    max_per_target=8,
    target_fn=lambda: _target_from_json("email"),
    message="Too many signup verification attempts. Please wait 15 minutes before trying again.",
)


def normalize_phone(raw_phone: Any) -> Optional[str]:
    if not raw_phone:
        return None
    digits = re.sub(r"\D", "", str(raw_phone))
    if not digits:
        return None
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    return digits


def validate_strong_admin_password(pw: Any) -> Optional[str]:
    if not isinstance(pw, str) or len(pw) < 8 or len(pw) > 128:
        return "Password must be between 8 and 128 characters."
    if not (re.search(r"[A-Z]", pw) and re.search(r"[a-z]", pw) and re.search(r"[0-9]", pw)):
        return "Password must contain uppercase, lowercase, and numeric characters."
    return None


_OAUTH_STATE_COOKIE = "sk_oauth_state"
_OAUTH_STATE_TTL_SECONDS = 600


def resolve_safe_frontend_origin(candidate_origin: Optional[str] = None) -> str:
    settings = current_app.config["SETTINGS"]
    default_origin = (settings.frontend_url or "http://127.0.0.1:5000").rstrip("/")
    req_origin = (request.host_url or "").rstrip("/")
    allowed = {
        default_origin,
        *([req_origin] if req_origin.startswith(("http://", "https://")) else []),
        "http://127.0.0.1:5000",
        "http://localhost:5000",
        *(o.rstrip("/") for o in settings.cors_origins),
    }
    raw = str(candidate_origin or request.headers.get("Origin") or "").strip().rstrip("/")
    if raw and raw in allowed:
        return raw
    if not str(candidate_origin or "").strip() and req_origin and req_origin in allowed:
        return req_origin
    return default_origin


def _sign_google_oauth_state(state_data: Dict[str, str]) -> Tuple[str, str]:
    nonce = secrets.token_urlsafe(24)
    payload_dict = dict(state_data)
    payload_dict["nonce"] = nonce
    payload_dict["iat"] = str(int(time.time()))
    raw_json = json.dumps(payload_dict, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw_json).decode("ascii").rstrip("=")
    sig = hmac.new(get_session_secret().encode("utf-8"), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}", hash_reset_token(nonce)


def _verify_google_oauth_state(
    raw_state: Optional[str], cookie_nonce_hash: Optional[str]
) -> Optional[Dict[str, str]]:
    if not raw_state or "." not in str(raw_state):
        return None
    b64, sig = str(raw_state).rsplit(".", 1)
    expected_sig = hmac.new(
        get_session_secret().encode("utf-8"), b64.encode("ascii"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected_sig, sig):
        return None
    try:
        padded = b64 + "=" * (-len(b64) % 4)
        decoded = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
    except Exception:
        return None
    if not isinstance(decoded, dict):
        return None
    nonce = str(decoded.get("nonce") or "")
    try:
        iat = int(decoded.get("iat") or 0)
    except (TypeError, ValueError):
        return None
    now_ts = int(time.time())
    if not nonce or iat <= 0 or abs(now_ts - iat) > _OAUTH_STATE_TTL_SECONDS:
        return None
    if not cookie_nonce_hash or not hmac.compare_digest(str(cookie_nonce_hash), hash_reset_token(nonce)):
        return None
    return {k: str(v or "") for k, v in decoded.items() if k not in ("nonce", "iat")}


def split_name_parts(full_name: str, explicit: Optional[Dict[str, Any]] = None) -> Tuple[str, Optional[str], Optional[str]]:
    ex = explicit or {}
    clean_full = str(full_name or "").strip()
    tokens = [t for t in clean_full.split() if t]
    first = str(ex["firstName"]).strip() if ex.get("firstName") and str(ex["firstName"]).strip() else (tokens[0] if tokens else clean_full)
    last = (
        str(ex["lastName"]).strip()
        if ex.get("lastName") and str(ex["lastName"]).strip()
        else (tokens[-1] if len(tokens) > 1 else None)
    )
    middle = (
        str(ex["middleName"]).strip()
        if ex.get("middleName") and str(ex["middleName"]).strip()
        else (" ".join(tokens[1:-1]) if len(tokens) > 2 else None)
    )
    return first, middle, last


def validate_register_payload(body: Dict[str, Any], require_public_fields: bool = False) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    password = body.get("password")
    confirm_password = body.get("confirmPassword")

    if len(name) < 2 or len(name) > 120:
        return None, "Name must be at least 2 characters"
    if not _EMAIL_RE.match(email):
        return None, "Invalid email address"
    if not isinstance(password, str) or len(password) < 6 or len(password) > 128:
        return None, "Password must be between 6 and 128 characters"
    if confirm_password is not None and confirm_password != password:
        return None, "Passwords do not match"

    dob_raw = body.get("dob")
    if dob_raw is not None and str(dob_raw).strip() != "":
        dob_dt = to_dt_or_none(dob_raw)
        if dob_dt is None or dob_dt > utc_now_naive():
            return None, "Please enter a valid date of birth"

    if require_public_fields:
        norm_phone = normalize_phone(body.get("phone"))
        if not body.get("phone") or not norm_phone or not (10 <= len(norm_phone) <= 15):
            return None, "Please enter a valid 10-digit mobile number"

    cleaned = dict(body)
    cleaned["name"] = name
    cleaned["email"] = email
    return cleaned, None


def ensure_dedicated_admin_account() -> None:
    settings = current_app.config["SETTINGS"]
    fixed_id = settings.admin_user_id or "AdminSK4679"
    verified_email = (settings.admin_email or "skclassess1@gmail.com").lower().strip()
    initial_pw = (settings.admin_initial_password or "").strip()

    admin_doc = user_repo.find_admin_account(fixed_id)
    if not admin_doc:
        seed_pw = initial_pw or secrets.token_hex(24)
        admin_doc = user_repo.create_user(
            {
                "studentId": fixed_id,
                "adminUserId": fixed_id,
                "name": "Prof. Sahil Ibrahim Khan",
                "email": verified_email,
                "passwordHash": hash_password(seed_pw),
                "authProvider": "local",
                "hasPassword": True,
                "role": "ADMIN",
                "status": "ACTIVE",
            }
        )
    else:
        updates: Dict[str, Any] = {}
        is_legacy_admin = admin_doc["studentId"] == "ADM-2026-00001" or not admin_doc.get("adminUserId")
        if admin_doc["studentId"] != fixed_id:
            updates["studentId"] = fixed_id
        if admin_doc.get("adminUserId") != fixed_id:
            updates["adminUserId"] = fixed_id
        if admin_doc["email"] != verified_email:
            if not user_repo.exists_email(verified_email, exclude_user_id=admin_doc["id"]):
                updates["email"] = verified_email
        if is_legacy_admin and not admin_doc.get("passwordChangedAt") and initial_pw:
            updates["passwordHash"] = hash_password(initial_pw)
            updates["hasPassword"] = True
        if updates:
            admin_doc = user_repo.update_user_by_id(admin_doc["id"], updates)
            portfolio_repo.update_portfolio_and_profile_tx(
                admin_doc["id"],
                portfolio_updates={"studentId": admin_doc["studentId"], "email": admin_doc["email"]},
                profile_updates={"studentId": admin_doc["studentId"], "email": admin_doc["email"]},
            )

    if admin_doc:
        ensure_companion_docs(
            admin_doc,
            {
                "course": "Institute Administration",
                "batchTiming": "All Batches",
                "city": "Navi Mumbai",
                "state": "Maharashtra",
                "headline": "Founder & Professor @ SK Classes",
                "bio": "Managing admissions, student personal IDs, and student portfolios at SK Classes.",
                "skills": ["C++", "Java", "Python", "System Design"],
                "programmingLanguages": ["C++", "Java", "Python", "TypeScript"],
            },
        )


def should_seed_demo_accounts() -> bool:
    settings = current_app.config["SETTINGS"]
    if settings.is_prod or settings.disable_demo_seed:
        return False
    return True


def seed_default_accounts_if_empty() -> Dict[str, Any]:
    ensure_default_courses()
    ensure_dedicated_admin_account()
    if user_repo.count_students() > 0:
        return {"seededDemoAccounts": False, "reason": "existing_students"}
    if not should_seed_demo_accounts():
        settings = current_app.config["SETTINGS"]
        reason = "production_mode" if settings.is_prod else "disabled_by_env"
        logger.warning(
            "[auth-service] Demo student seeding skipped (%s): demo accounts never auto-seed in production.",
            reason,
        )
        return {"seededDemoAccounts": False, "reason": reason}

    student_hash = hash_password("Student@123")
    with transaction() as conn:
        aarav = user_repo.create_user(
            {
                "studentId": "SKS-000-001",
                "registrationId": "SK-00-001",
                "officialStudentId": "SKS-000-001",
                "isSelfRegistered": False,
                "isOfficialStudent": True,
                "officialRegisteredAt": utc_now_naive(),
                "firstName": "Aarav",
                "lastName": "Sharma",
                "name": "Aarav Sharma",
                "email": "aarav@skclasses.com",
                "passwordHash": student_hash,
                "role": "STUDENT",
                "status": "ACTIVE",
            },
            conn=conn,
        )
        ensure_companion_docs(
            aarav,
            {
                "applicationId": "APP00001",
                "registrationId": "SK-00-001",
                "officialStudentId": "SKS-000-001",
                "firstName": "Aarav",
                "lastName": "Sharma",
                "fatherName": "Rajesh Sharma",
                "motherName": "Sunita Sharma",
                "dob": "2004-05-14",
                "gender": "Male",
                "phone": "9876543210",
                "whatsapp": "9876543210",
                "address": "101 Vidya Bhavan Road, Shivajinagar",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411005",
                "course": "Full Stack Web Development",
                "batchTiming": "Evening",
                "education": "Graduate",
                "source": "Google",
                "headline": "Full Stack & DSA Student @ SK Classes",
                "bio": "Enrolled in Full Stack Evening Batch at SK Classes.",
                "skills": ["TypeScript", "React.js", "Node.js", "DSA", "SQL"],
                "programmingLanguages": ["JavaScript", "TypeScript", "Python", "C++"],
                "githubUrl": "https://github.com/aarav-sk",
                "linkedinUrl": "https://linkedin.com/in/aarav-sk",
            },
            conn=conn,
        )

        riya = user_repo.create_user(
            {
                "studentId": "SKS-000-002",
                "registrationId": "SK-00-002",
                "officialStudentId": "SKS-000-002",
                "isSelfRegistered": False,
                "isOfficialStudent": True,
                "officialRegisteredAt": utc_now_naive(),
                "firstName": "Riya",
                "lastName": "Verma",
                "name": "Riya Verma",
                "email": "riya@skclasses.com",
                "passwordHash": student_hash,
                "role": "STUDENT",
                "status": "ACTIVE",
            },
            conn=conn,
        )
        ensure_companion_docs(
            riya,
            {
                "applicationId": "APP00002",
                "registrationId": "SK-00-002",
                "officialStudentId": "SKS-000-002",
                "firstName": "Riya",
                "lastName": "Verma",
                "fatherName": "Suresh Verma",
                "motherName": "Meena Verma",
                "dob": "2004-06-15",
                "gender": "Female",
                "phone": "9822334455",
                "whatsapp": "9822334455",
                "address": "42 MG Road, Bandra West",
                "city": "Mumbai",
                "state": "Maharashtra",
                "pincode": "400050",
                "course": "Python & Machine Learning",
                "batchTiming": "Morning",
                "education": "Graduate",
                "source": "Friend",
                "headline": "Python & ML Scholar @ SK Classes",
                "bio": "Enrolled in Python & Machine Learning Morning Batch at SK Classes.",
                "skills": ["Python", "Machine Learning", "Data Science", "SQL", "MongoDB"],
                "programmingLanguages": ["Python", "SQL"],
                "githubUrl": "https://github.com/riya-ml",
            },
            conn=conn,
        )
    return {"seededDemoAccounts": True, "reason": "development_empty_db"}


def _check_registration_duplicates(d: Dict[str, Any]) -> Optional[Tuple[int, str]]:
    if user_repo.find_by_email(d["email"]):
        return 409, "An account with this email already exists"
    norm_phone = normalize_phone(d.get("phone"))
    if d.get("phone") and (not norm_phone or not (10 <= len(norm_phone) <= 15)):
        return 400, "Please enter a valid 10-digit mobile number"
    if norm_phone and user_repo.exists_phone(norm_phone):
        return 409, "An account with this mobile number already exists"
    return None


def _create_registered_student_account(d: Dict[str, Any]) -> Dict[str, Any]:
    norm_email = d["email"]
    norm_phone = normalize_phone(d.get("phone"))
    norm_wa = normalize_phone(d.get("whatsapp")) or norm_phone
    pw_hash = hash_password(d["password"])
    first_name, middle_name, last_name = split_name_parts(d["name"], d)

    user_doc = None
    for attempt in range(5):
        try:
            with transaction() as conn:
                reg_id = generate_next_registration_id(conn=conn)
                created = user_repo.create_user(
                    {
                        "studentId": reg_id,
                        "registrationId": reg_id,
                        "officialStudentId": None,
                        "isSelfRegistered": True,
                        "isOfficialStudent": False,
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "name": d["name"],
                        "email": norm_email,
                        "passwordHash": pw_hash,
                        "authProvider": "local",
                        "hasPassword": True,
                        "role": "STUDENT",
                        "status": "ACTIVE",
                        "lastLoginAt": utc_now_naive(),
                    },
                    conn=conn,
                )
                ensure_companion_docs(
                    created,
                    {
                        "registrationId": created["registrationId"],
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "applicationId": d.get("applicationId"),
                        "fatherName": d.get("fatherName"),
                        "motherName": d.get("motherName"),
                        "dob": d.get("dob"),
                        "gender": d.get("gender"),
                        "phone": norm_phone,
                        "whatsapp": norm_wa,
                        "address": d.get("address"),
                        "city": d.get("city"),
                        "state": d.get("state"),
                        "pincode": d.get("pincode"),
                        "course": None,
                        "batchTiming": None,
                        "education": d.get("education"),
                        "source": d.get("source"),
                        "admissionMessage": d.get("admissionMessage"),
                    },
                    conn=conn,
                )
                activity_repo.create_activity(
                    activity_type="STUDENT_REGISTERED",
                    description=f"{created['name']} created a user account ({created['registrationId']})",
                    related_record_id=created["id"],
                    actor_user_id=created["id"],
                    actor_role="STUDENT",
                    conn=conn,
                )
                user_doc = created
            break
        except Exception as exc:
            if is_duplicate_entry_error(exc) and "uq_users_email" not in str(exc) and attempt < 4:
                continue
            raise

    assert user_doc is not None
    return user_doc


@auth_bp.get("/api/auth/health")
def auth_health():
    return jsonify({"status": "ok", "service": "auth-service", "database": get_connection_status()})


@auth_bp.post("/api/auth/register/send-otp")
@_register_limiter.decorator()
def register_send_otp():
    body = request.get_json(silent=True) or {}
    d, err_msg = validate_register_payload(body, require_public_fields=True)
    if err_msg or not d:
        return jsonify({"error": err_msg or "Invalid registration data"}), 400

    dup = _check_registration_duplicates(d)
    if dup:
        return jsonify({"error": dup[1]}), dup[0]

    otp = str(secrets.randbelow(900000) + 100000)
    otp_hash = hash_reset_token(otp)
    expires_at = utc_now_naive() + timedelta(minutes=15)

    email_res = send_brevo_email(
        to_email=d["email"],
        to_name=d["name"],
        subject=f"{otp} is your SK Classes Sign-Up Verification OTP",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Verify Your Email</h2>
          <p style="color:#475569;font-size:14px;">Welcome <strong>{escape_html(d['name'])}</strong>!</p>
          <p style="color:#475569;font-size:14px;">Enter the 6-digit OTP below to verify your email address and activate your personal SK Classes Student ID:</p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#0f172a;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:8px;border-radius:10px;">
            {otp}
          </div>
          <p style="color:#64748b;font-size:12px;">This OTP expires in 15 minutes.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;" />
          <p style="color:#64748b;font-size:12px;margin:0;">SK Classes &bull; Prof. Sahil Ibrahim Khan &bull; Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai</p>
        </div>
        """,
        text_content=f"Welcome {d['name']}! Your SK Classes Sign-Up verification OTP is {otp}. Valid for 15 minutes.",
    )

    masked = mask_email(d["email"])
    if not email_res.get("sent"):
        reason = email_res.get("reason") or "Failed to deliver verification OTP email via Brevo."
        return jsonify(
            {
                "sent": False,
                "emailSent": False,
                "maskedEmail": masked,
                "error": f"Could not send verification OTP email: {reason}",
                "emailNotice": reason,
            }
        ), 502

    session_repo.upsert_signup_verification(d["email"], otp_hash, expires_at)
    return jsonify(
        {
            "sent": True,
            "emailSent": True,
            "maskedEmail": masked,
            "message": f"Verification OTP sent to {masked}.",
        }
    )


@auth_bp.post("/api/auth/register/verify-otp")
@_register_limiter.decorator()
def register_verify_otp():
    body = request.get_json(silent=True) or {}
    otp = str(body.get("otp") or "").strip()
    if not re.match(r"^\d{6}$", otp):
        return jsonify({"error": "Please enter the 6-digit verification OTP"}), 400

    d, err_msg = validate_register_payload(body, require_public_fields=True)
    if err_msg or not d:
        return jsonify({"error": err_msg or "Invalid registration data"}), 400

    dup = _check_registration_duplicates(d)
    if dup:
        return jsonify({"error": dup[1]}), dup[0]

    ver_doc = session_repo.find_signup_verification_by_email(d["email"])
    expires_at = to_dt_or_none(ver_doc.get("expiresAt")) if ver_doc else None
    if not ver_doc or expires_at is None or expires_at <= utc_now_naive():
        return jsonify(
            {"error": "Verification OTP expired or not found. Please request a new OTP."}
        ), 400
    if int(ver_doc.get("attempts") or 0) >= 5:
        return jsonify({"error": "Too many invalid OTP attempts. Please request a new OTP."}), 429
    if hash_reset_token(otp) != ver_doc["otpHash"]:
        session_repo.increment_signup_verification_attempts(ver_doc["id"])
        return jsonify(
            {"error": "Incorrect verification OTP. Please check your email and try again."}
        ), 400

    session_repo.delete_signup_verification_by_id(ver_doc["id"])
    try:
        user_doc = _create_registered_student_account(d)
    except Exception as exc:
        if is_duplicate_entry_error(exc) and "uq_users_email" in str(exc):
            return jsonify({"error": "An account with this email already exists"}), 409
        raise

    full_user = load_full_user_by_id(user_doc["id"])
    cookie_holder = make_response()
    token = create_session_for_user(user_doc, response=cookie_holder)
    out_resp = make_response(
        jsonify({"token": token, "user": full_user, "emailVerified": True}), 201
    )
    for sc in cookie_holder.headers.getlist("Set-Cookie"):
        out_resp.headers.add("Set-Cookie", sc)
    return out_resp


@auth_bp.post("/api/auth/register")
def register_disabled():
    return jsonify(
        {
            "error": "Email OTP verification is required to create a student account. Please complete signup via /auth/register.",
        }
    ), 400


@auth_bp.post("/api/auth/login")
@_login_limiter.decorator()
def login():
    body = request.get_json(silent=True) or {}
    raw_id = str(body.get("identifier") or body.get("email") or "").strip()
    password = body.get("password")
    login_type = body.get("loginType")
    remember_me = bool(body.get("rememberMe"))

    if not raw_id:
        return jsonify({"error": "Email or User ID is required"}), 400
    if not isinstance(password, str) or not password:
        return jsonify({"error": "Password is required"}), 400
    if login_type is not None and login_type not in ("STUDENT", "ADMIN"):
        return jsonify({"error": "Invalid loginType"}), 400

    user = user_repo.find_by_login_identifier(raw_id, login_type=login_type)
    if login_type == "STUDENT" and user and user["role"] == "ADMIN":
        return jsonify({"error": "Please use the Admin Login option to sign in as administrator."}), 403
    if not user:
        msg = "Invalid Admin User ID or password" if login_type == "ADMIN" else "Invalid credentials"
        return jsonify({"error": msg}), 401
    if user["status"] != "ACTIVE":
        return jsonify(
            {"error": f"Your account is {user['status'].lower()}. Please contact SK Classes Admin."}
        ), 403
    if user.get("hasPassword") is False:
        return jsonify(
            {"error": "This account uses Google Sign-In. Please sign in with Google and set a password first."}
        ), 401
    if not verify_password(password, user["passwordHash"]):
        return jsonify({"error": "Invalid credentials"}), 401

    user_repo.update_user_by_id(user["id"], {"lastLoginAt": utc_now_naive()})
    ensure_companion_docs(user)
    full_user = load_full_user_by_id(user["id"])

    cookie_holder = make_response()
    token = create_session_for_user(user, response=cookie_holder, remember_me=remember_me)
    resp = make_response(jsonify({"token": token, "user": full_user}), 200)
    for sc in cookie_holder.headers.getlist("Set-Cookie"):
        resp.headers.add("Set-Cookie", sc)
    return resp


@auth_bp.post("/api/auth/logout")
def logout():
    resp = make_response(jsonify({"loggedOut": True}), 200)
    revoke_session_from_request(resp)
    return resp


@auth_bp.post("/api/auth/forgot-password")
@_forgot_pw_limiter.decorator()
def forgot_password():
    body = request.get_json(silent=True) or {}
    raw_id = str(body.get("identifier") or body.get("email") or "").strip()
    if not raw_id:
        return jsonify({"error": "Email or Student ID is required"}), 400

    user = user_repo.find_by_login_identifier(raw_id)
    if user and user["role"] == "ADMIN":
        return jsonify(
            {"error": "Admin password recovery is only available through the Admin Forgot Password option."}
        ), 403

    generic_msg = (
        "If a matching SK KeyCode student account exists, a 6-digit OTP has been sent to the registered email."
    )
    if not user or user["status"] != "ACTIVE":
        return jsonify({"message": generic_msg, "emailSent": False})

    otp = str(secrets.randbelow(900000) + 100000)
    raw_token = os.urandom(32).hex()
    expires_at = utc_now_naive() + timedelta(minutes=15)

    email_res = send_brevo_email(
        to_email=user["email"],
        to_name=user["name"],
        subject=f"{otp} is your SK Classes password reset OTP",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Password Reset OTP</h2>
          <p style="color:#475569;font-size:14px;">Hi <strong>{escape_html(user['name'])}</strong> ({escape_html(user['studentId'])}),</p>
          <p style="color:#475569;font-size:14px;">Use the 6-digit verification code below to reset your SK KeyCode password and access your account:</p>
          <div style="margin:20px 0;padding:16px;text-align:center;background:#0f172a;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:8px;border-radius:10px;">
            {otp}
          </div>
          <p style="color:#64748b;font-size:12px;">This OTP expires in 15 minutes. If you did not request a password reset, please ignore this email.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;" />
          <p style="color:#64748b;font-size:12px;margin:0;">SK Classes &bull; Prof. Sahil Ibrahim Khan &bull; Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai</p>
        </div>
        """,
        text_content=f"Hi {user['name']} ({user['studentId']}), your SK Classes password reset OTP is {otp}. Valid for 15 minutes.",
    )

    if not email_res.get("sent"):
        reason = email_res.get("reason") or "Failed to send password reset OTP email via Brevo."
        return jsonify(
            {
                "sent": False,
                "emailSent": False,
                "maskedEmail": mask_email(user["email"]),
                "error": f"Could not send password reset email: {reason}",
                "emailNotice": reason,
            }
        ), 502

    with transaction() as conn:
        session_repo.delete_unused_password_reset_tokens(user["id"], conn=conn)
        session_repo.create_password_reset_token(
            token_hash=hash_reset_token(raw_token),
            otp_hash=hash_reset_token(otp),
            purpose="STUDENT_OTP",
            attempts=0,
            user_id=user["id"],
            expires_at=expires_at,
            conn=conn,
        )

    return jsonify(
        {
            "sent": True,
            "message": generic_msg,
            "maskedEmail": mask_email(user["email"]),
            "emailSent": True,
        }
    )


@auth_bp.post("/api/auth/verify-otp")
@_forgot_pw_limiter.decorator()
def verify_reset_otp():
    body = request.get_json(silent=True) or {}
    raw_id = str(body.get("identifier") or body.get("email") or "").strip()
    otp = str(body.get("otp") or "").strip()
    if not raw_id or not re.match(r"^\d{6}$", otp):
        return jsonify({"error": "Valid Email/Student ID and 6-digit OTP are required"}), 400

    user = user_repo.find_by_login_identifier(raw_id)
    if user and user["role"] == "ADMIN":
        return jsonify({"error": "Admin password must be reset via Admin recovery."}), 403
    if not user or user["status"] != "ACTIVE":
        return jsonify({"error": "Invalid or expired OTP"}), 400

    reset_doc = session_repo.find_latest_active_otp_reset(user["id"])
    if not reset_doc or not reset_doc.get("otpHash"):
        return jsonify({"error": "OTP expired or not found. Please request a new OTP."}), 400
    if int(reset_doc.get("attempts") or 0) >= 5:
        return jsonify({"error": "Too many invalid OTP attempts. Please request a new OTP."}), 429

    if hash_reset_token(otp) != reset_doc["otpHash"]:
        session_repo.update_password_reset_token(
            reset_doc["id"], {"attempts": int(reset_doc.get("attempts") or 0) + 1}
        )
        return jsonify({"error": "Incorrect OTP. Please try again."}), 400

    verified_token = os.urandom(32).hex()
    session_repo.update_password_reset_token(
        reset_doc["id"],
        {"tokenHash": hash_reset_token(verified_token), "verifiedAt": utc_now_naive()},
    )
    return jsonify(
        {
            "verified": True,
            "resetToken": verified_token,
            "message": "OTP verified! Set a new password to access your account.",
        }
    )


@auth_bp.post("/api/auth/reset-password")
@_forgot_pw_limiter.decorator()
def reset_password():
    body = request.get_json(silent=True) or {}
    token = str(body.get("token") or "").strip()
    raw_id = str(body.get("identifier") or body.get("email") or "").strip()
    otp = str(body.get("otp") or "").strip()
    new_pw = str(body.get("password") or body.get("newPassword") or "")
    sign_in_after = bool(body.get("signIn"))

    if not (6 <= len(new_pw) <= 128):
        return jsonify({"error": "Password must be between 6 and 128 characters"}), 400

    reset_doc = None
    if token:
        reset_doc = session_repo.find_reset_by_token_hash(hash_reset_token(token))
    elif raw_id and re.match(r"^\d{6}$", otp):
        target = user_repo.find_by_login_identifier(raw_id)
        if target and target["role"] == "ADMIN":
            return jsonify({"error": "Admin password must be reset via Admin recovery."}), 403
        if target:
            reset_doc = session_repo.find_latest_reset_by_otp_hash(target["id"], hash_reset_token(otp))

    expires_at = to_dt_or_none(reset_doc.get("expiresAt")) if reset_doc else None
    if not reset_doc or reset_doc.get("usedAt") or expires_at is None or expires_at <= utc_now_naive():
        return jsonify({"error": "Verification token or OTP is invalid or has expired"}), 400

    user = user_repo.find_by_id(reset_doc["userId"])
    if not user:
        return jsonify({"error": "Account not found"}), 404
    if user["role"] == "ADMIN" and reset_doc.get("purpose") != "ADMIN_RESET":
        return jsonify({"error": "Admin password must be reset via Admin recovery."}), 403

    pw_hash = hash_password(new_pw)
    next_provider = "both" if user.get("authProvider") == "google" else (user.get("authProvider") or "local")
    with transaction() as conn:
        updated_user = user_repo.update_user_by_id(
            user["id"],
            {
                "passwordHash": pw_hash,
                "hasPassword": True,
                "authProvider": next_provider,
                "passwordChangedAt": utc_now_naive(),
                "lastLoginAt": utc_now_naive(),
            },
            conn=conn,
        )
        session_repo.update_password_reset_token(reset_doc["id"], {"usedAt": utc_now_naive()}, conn=conn)
        session_repo.revoke_active_sessions_for_user(user["id"], conn=conn)

    if sign_in_after and updated_user:
        full_user = load_full_user_by_id(updated_user["id"])
        cookie_holder = make_response()
        auth_token = create_session_for_user(updated_user, response=cookie_holder, remember_me=True)
        resp = make_response(
            jsonify(
                {
                    "reset": True,
                    "signedIn": True,
                    "token": auth_token,
                    "user": full_user,
                    "message": "Password updated! Signing you into your account.",
                }
            ),
            200,
        )
        for sc in cookie_holder.headers.getlist("Set-Cookie"):
            resp.headers.add("Set-Cookie", sc)
        return resp

    return jsonify({"reset": True, "message": "Password updated successfully. You can now sign in."})


@auth_bp.post("/api/auth/change-password")
@authenticate_token
def student_change_password():
    body = request.get_json(silent=True) or {}
    current_pw = str(body.get("currentPassword") or "")
    new_pw = str(body.get("newPassword") or "")
    confirm_pw = str(body.get("confirmPassword") or "")

    if not current_pw or not new_pw or not confirm_pw:
        return jsonify({"error": "Current password, new password, and confirmation are required"}), 400
    if new_pw != confirm_pw:
        return jsonify({"error": "New password and confirm password do not match"}), 400
    if new_pw == current_pw:
        return jsonify({"error": "New password must be different from your current password"}), 400

    user = user_repo.find_by_id(g.current_user["userId"])
    if not user:
        return jsonify({"error": "User account not found"}), 404
    if user.get("status") != "ACTIVE":
        return jsonify({"error": "Account is not active"}), 403
    if user.get("hasPassword") is False:
        return jsonify(
            {"error": "No local password is set on this account yet. Use Set Password to configure one."}
        ), 400

    if user.get("role") == "ADMIN":
        pw_err = validate_strong_admin_password(new_pw)
        if pw_err:
            return jsonify({"error": pw_err}), 400
    elif not (6 <= len(new_pw) <= 128):
        return jsonify({"error": "New password must be between 6 and 128 characters."}), 400

    if not verify_password(current_pw, user["passwordHash"]):
        return jsonify({"error": "Current password is incorrect"}), 401

    new_hash = hash_password(new_pw)
    next_provider = "both" if user.get("authProvider") == "google" else (user.get("authProvider") or "local")
    with transaction() as conn:
        user_repo.update_user_by_id(
            user["id"],
            {
                "passwordHash": new_hash,
                "hasPassword": True,
                "authProvider": next_provider,
                "passwordChangedAt": utc_now_naive(),
            },
            conn=conn,
        )
        session_repo.revoke_active_sessions_for_user(
            user["id"], except_jti=g.current_user.get("jti"), conn=conn
        )

    return jsonify(
        {
            "updated": True,
            "message": "Password updated successfully. Other active sessions have been signed out.",
        }
    ), 200


@auth_bp.post("/api/auth/admin/change-password")
@authenticate_token
@require_admin
def admin_change_password():
    body = request.get_json(silent=True) or {}
    current_pw = str(body.get("currentPassword") or "")
    new_pw = str(body.get("newPassword") or "")
    confirm_pw = str(body.get("confirmPassword") or "")

    if not current_pw or not new_pw or not confirm_pw:
        return jsonify({"error": "Current password, new password, and confirmation are required"}), 400
    if new_pw != confirm_pw:
        return jsonify({"error": "New password and confirm password do not match"}), 400
    if new_pw == current_pw:
        return jsonify({"error": "New password must be different from your current password"}), 400
    pw_err = validate_strong_admin_password(new_pw)
    if pw_err:
        return jsonify({"error": pw_err}), 400

    admin_user = user_repo.find_by_id(g.current_user["userId"])
    if not admin_user or admin_user["role"] != "ADMIN":
        return jsonify({"error": "Admin account required"}), 403
    if not verify_password(current_pw, admin_user["passwordHash"]):
        return jsonify({"error": "Current password is incorrect"}), 401

    new_hash = hash_password(new_pw)
    with transaction() as conn:
        user_repo.update_user_by_id(
            admin_user["id"],
            {"passwordHash": new_hash, "hasPassword": True, "passwordChangedAt": utc_now_naive()},
            conn=conn,
        )
        session_repo.revoke_active_sessions_for_user(admin_user["id"], conn=conn)

    resp = make_response(
        jsonify(
            {
                "updated": True,
                "sessionsRevoked": True,
                "message": "Admin password updated and all active sessions signed out. Please log in again.",
            }
        ),
        200,
    )
    resp.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return resp


@auth_bp.post("/api/auth/admin/forgot-password")
@_forgot_pw_limiter.decorator()
def admin_forgot_password():
    body = request.get_json(silent=True) or {}
    submitted_email = str(body.get("email") or "").lower().strip()
    settings = current_app.config["SETTINGS"]
    fixed_id = settings.admin_user_id or "AdminSK4679"
    verified_email = (settings.admin_email or "skclassess1@gmail.com").lower().strip()

    if not submitted_email or "@" not in submitted_email:
        return jsonify({"error": "Valid verified admin email address is required"}), 400
    if submitted_email != verified_email:
        return jsonify(
            {
                "error": "Unauthorized email address. Admin password recovery is strictly limited to the verified SK Classes admin email."
            }
        ), 403

    ensure_dedicated_admin_account()
    admin_user = user_repo.find_by_email(verified_email)
    if not admin_user or admin_user["role"] != "ADMIN" or admin_user["status"] != "ACTIVE":
        return jsonify({"error": "Dedicated admin account is unavailable"}), 404

    raw_token = os.urandom(32).hex()
    expires_at = utc_now_naive() + timedelta(minutes=15)
    safe_origin = resolve_safe_frontend_origin(body.get("origin"))
    reset_link = f"{safe_origin}/auth/reset-password?{urlencode({'token': raw_token, 'role': 'admin'})}"
    email_res = send_brevo_email(
        to_email=verified_email,
        to_name=admin_user.get("name") or "SK Classes Admin",
        subject=f"SK Classes Admin Password Reset Request ({fixed_id})",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 8px;">SK Classes — Admin Password Recovery</h2>
          <p style="color:#475569;font-size:14px;">A password reset was requested for Admin ID <strong>{escape_html(fixed_id)}</strong>.</p>
          <p style="color:#475569;font-size:14px;">Click the single-use secure button below to set a new administrator password. This link expires in <strong>15 minutes</strong>:</p>
          <div style="margin:22px 0;text-align:center;">
            <a href="{escape_html(reset_link)}" style="display:inline-block;padding:12px 24px;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;border-radius:10px;">
              Reset Admin Password
            </a>
          </div>
          <p style="color:#64748b;font-size:12px;word-break:break-all;">Or copy this link into your browser:<br />{escape_html(reset_link)}</p>
          <p style="color:#dc2626;font-size:12px;margin-top:12px;">For your security, your existing password is never stored in plain text or emailed. If you did not request this, ignore this message.</p>
        </div>
        """,
        text_content=f"SK Classes Admin Password Recovery ({fixed_id}): Use this single-use 15-minute link to reset your admin password: {reset_link}",
    )

    if not email_res.get("sent"):
        reason = email_res.get("reason") or "Failed to send admin recovery email via Brevo."
        return jsonify(
            {
                "sent": False,
                "emailSent": False,
                "error": f"Could not send admin recovery email: {reason}",
                "emailNotice": reason,
            }
        ), 502

    with transaction() as conn:
        session_repo.delete_unused_password_reset_tokens(
            admin_user["id"], purpose="ADMIN_RESET", conn=conn
        )
        session_repo.create_password_reset_token(
            token_hash=hash_reset_token(raw_token),
            purpose="ADMIN_RESET",
            attempts=0,
            user_id=admin_user["id"],
            expires_at=expires_at,
            conn=conn,
        )

    return jsonify(
        {
            "sent": True,
            "emailSent": True,
            "expiresInMinutes": 15,
            "message": f"Password reset link sent to {mask_email(verified_email)} via Brevo (expires in 15 minutes).",
        }
    )


@auth_bp.post("/api/auth/admin/reset-password")
@_forgot_pw_limiter.decorator()
def admin_reset_password():
    body = request.get_json(silent=True) or {}
    token = str(body.get("token") or "").strip()
    new_pw = str(body.get("newPassword") or body.get("password") or "")
    confirm_pw = str(body.get("confirmPassword") or new_pw)

    if not token:
        return jsonify({"error": "Reset token is required"}), 400
    if new_pw != confirm_pw:
        return jsonify({"error": "New password and confirmation do not match"}), 400
    pw_err = validate_strong_admin_password(new_pw)
    if pw_err:
        return jsonify({"error": pw_err}), 400

    reset_doc = session_repo.find_reset_by_token_hash(hash_reset_token(token), purpose="ADMIN_RESET")
    if not reset_doc:
        return jsonify({"error": "Invalid admin password reset link"}), 400
    if reset_doc.get("usedAt"):
        return jsonify(
            {"error": "This password reset link has already been used. Please request a new one."}
        ), 400
    expires_at = to_dt_or_none(reset_doc.get("expiresAt"))
    if expires_at is None or expires_at <= utc_now_naive():
        return jsonify(
            {"error": "This password reset link has expired (valid for 15 minutes)."}
        ), 400

    settings = current_app.config["SETTINGS"]
    verified_email = (settings.admin_email or "skclassess1@gmail.com").lower().strip()
    fixed_id = settings.admin_user_id or "AdminSK4679"

    admin_user = user_repo.find_by_id(reset_doc["userId"])
    if not admin_user or admin_user["role"] != "ADMIN" or admin_user["email"] != verified_email:
        return jsonify({"error": "Unauthorized password reset target"}), 403

    pw_hash = hash_password(new_pw)
    with transaction() as conn:
        user_repo.update_user_by_id(
            admin_user["id"],
            {"passwordHash": pw_hash, "hasPassword": True, "passwordChangedAt": utc_now_naive()},
            conn=conn,
        )
        session_repo.update_password_reset_token(reset_doc["id"], {"usedAt": utc_now_naive()}, conn=conn)
        session_repo.revoke_active_sessions_for_user(admin_user["id"], conn=conn)

    ist_time = datetime.now(timezone(timedelta(hours=5, minutes=30))).strftime("%d/%m/%Y, %I:%M:%S %p")
    notify_res = send_brevo_email(
        to_email=verified_email,
        to_name=admin_user.get("name") or "SK Classes Admin",
        subject=f"Security Alert: SK Classes Admin ({fixed_id}) Password Changed",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 10px;">Admin Password Changed Successfully</h2>
          <p style="color:#475569;font-size:14px;">The password for SK Classes Admin ID <strong>{escape_html(fixed_id)}</strong> was just updated at <strong>{escape_html(ist_time)} IST</strong>.</p>
          <p style="color:#475569;font-size:14px;">All previous admin sessions have been signed out automatically.</p>
          <p style="color:#dc2626;font-size:12px;margin-top:14px;">If you did not perform this change, immediately recover access from Admin Forgot Password using this verified email address.</p>
        </div>
        """,
        text_content=f"Security Notice: The password for SK Classes Admin ({fixed_id}) was changed and all prior sessions were signed out.",
    )

    resp = make_response(
        jsonify(
            {
                "reset": True,
                "notified": bool(notify_res.get("sent")),
                "message": "Admin password updated successfully! You can now sign in with your new password.",
            }
        ),
        200,
    )
    resp.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return resp


def _verify_google_id_token(id_token: str, configured_client_id: str) -> Tuple[Optional[Dict[str, str]], Optional[Tuple[int, str]]]:
    try:
        resp = requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
            timeout=10,
        )
    except requests.RequestException:
        return None, (401, "Google ID token verification failed")

    if not resp.ok:
        return None, (401, "Google ID token verification failed")

    info = resp.json()
    if configured_client_id and info.get("aud") != configured_client_id:
        return None, (401, "Google Client ID mismatch")
    if not info.get("email") or str(info.get("email_verified")) == "false":
        return None, (401, "Verified Google email is required")

    email = str(info["email"]).lower().strip()
    name = str(info.get("name") or email.split("@")[0]).strip()
    picture = str(info.get("picture") or "")
    return {"email": email, "name": name, "picture": picture}, None


def _upsert_google_authenticated_user(
    email: str,
    name: str,
    picture: str,
    course: Optional[str],
    batch_timing: Optional[str],
    city: Optional[str],
    cookie_response: Any,
) -> Tuple[Optional[Dict[str, Any]], Optional[Tuple[int, str]]]:
    existing_user = user_repo.find_by_email(email)
    if existing_user:
        if existing_user["status"] != "ACTIVE":
            return None, (
                403,
                "Your account is currently suspended or inactive. Contact SK Classes admin.",
            )
        cur_provider = existing_user.get("authProvider")
        if not cur_provider or cur_provider == "local":
            next_provider = "google" if existing_user.get("hasPassword") is False else "both"
        else:
            next_provider = cur_provider

        updated = user_repo.update_user_by_id(
            existing_user["id"],
            {"lastLoginAt": utc_now_naive(), "authProvider": next_provider},
        )
        ensure_companion_docs(updated)
        if picture:
            portfolio_repo.set_profile_photo_if_empty(updated["id"], picture)
        token = create_session_for_user(updated, response=cookie_response, remember_me=True)
        full_user = load_full_user_by_id(updated["id"])
        return {
            "token": token,
            "user": full_user,
            "isNewUser": False,
            "needsPasswordSetup": updated.get("hasPassword") is False,
        }, None

    pw_hash = hash_password(secrets.token_hex(24))
    first_name, middle_name, last_name = split_name_parts(name)
    created_user = None
    for attempt in range(5):
        try:
            with transaction() as conn:
                reg_id = generate_next_registration_id(conn=conn)
                created = user_repo.create_user(
                    {
                        "studentId": reg_id,
                        "registrationId": reg_id,
                        "officialStudentId": None,
                        "isSelfRegistered": True,
                        "isOfficialStudent": False,
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "name": name,
                        "email": email,
                        "passwordHash": pw_hash,
                        "authProvider": "google",
                        "hasPassword": False,
                        "role": "STUDENT",
                        "status": "ACTIVE",
                        "lastLoginAt": utc_now_naive(),
                    },
                    conn=conn,
                )
                ensure_companion_docs(
                    created,
                    {
                        "registrationId": created["registrationId"],
                        "firstName": first_name,
                        "middleName": middle_name,
                        "lastName": last_name,
                        "profilePhoto": picture or "",
                        "course": None,
                        "batchTiming": None,
                        "city": city or None,
                        "source": "Google Authentication",
                        "headline": "",
                        "bio": "",
                        "skills": [],
                        "programmingLanguages": [],
                    },
                    conn=conn,
                )
                activity_repo.create_activity(
                    activity_type="STUDENT_REGISTERED",
                    description=f"{created['name']} created a user account with Google ({created['registrationId']})",
                    related_record_id=created["id"],
                    actor_user_id=created["id"],
                    actor_role="STUDENT",
                    conn=conn,
                )
                created_user = created
            break
        except Exception as exc:
            if is_duplicate_entry_error(exc) and "uq_users_email" not in str(exc) and attempt < 4:
                continue
            raise

    assert created_user is not None
    token = create_session_for_user(created_user, response=cookie_response, remember_me=True)
    full_user = load_full_user_by_id(created_user["id"])
    return {
        "token": token,
        "user": full_user,
        "isNewUser": True,
        "needsPasswordSetup": True,
    }, None


@auth_bp.get("/api/auth/google/url")
def google_oauth_url():
    settings = current_app.config["SETTINGS"]
    client_id = settings.google_client_id
    if not client_id:
        return jsonify({"error": "Google Client ID is not configured on backend"}), 400

    origin = resolve_safe_frontend_origin(request.args.get("origin"))
    redirect_uri = settings.google_redirect_uri or f"{origin}/api/auth/google/callback"
    raw_redirect = str(request.args.get("redirect") or "")
    safe_redirect = raw_redirect if raw_redirect.startswith("/") and not raw_redirect.startswith("//") else ""

    state_payload, nonce_hash = _sign_google_oauth_state(
        {
            "redirect": safe_redirect,
            "course": str(request.args.get("course") or ""),
            "batchTiming": str(request.args.get("batchTiming") or ""),
            "city": str(request.args.get("city") or ""),
            "origin": origin,
        }
    )

    params = urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "select_account",
            "state": state_payload,
        }
    )
    resp = make_response(
        jsonify({"url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}", "redirectUri": redirect_uri}),
        200,
    )
    resp.set_cookie(
        _OAUTH_STATE_COOKIE,
        nonce_hash,
        max_age=_OAUTH_STATE_TTL_SECONDS,
        httponly=True,
        samesite="Lax",
        secure=bool(settings.is_prod),
        path="/",
    )
    return resp


@auth_bp.get("/api/auth/google/callback")
def google_oauth_callback():
    settings = current_app.config["SETTINGS"]
    client_id = settings.google_client_id
    client_secret = settings.google_client_secret

    fallback_origin = resolve_safe_frontend_origin(None)
    state_obj = _verify_google_oauth_state(
        request.args.get("state"),
        request.cookies.get(_OAUTH_STATE_COOKIE),
    )

    def _redirect_with_clear(target_url: str, extra_resp: Optional[Any] = None):
        r = redirect(target_url)
        r.delete_cookie(_OAUTH_STATE_COOKIE, path="/")
        if extra_resp is not None and "Set-Cookie" in extra_resp.headers:
            for sc in extra_resp.headers.getlist("Set-Cookie"):
                r.headers.add("Set-Cookie", sc)
        return r

    if state_obj is None:
        return _redirect_with_clear(f"{fallback_origin}/auth/login?error=google_invalid_state")

    safe_origin = resolve_safe_frontend_origin(state_obj.get("origin"))

    if request.args.get("error") or not request.args.get("code"):
        err_param = urlencode({"error": str(request.args.get("error") or "google_cancelled")})
        return _redirect_with_clear(f"{safe_origin}/auth/login?{err_param}")
    if not client_id or not client_secret:
        return _redirect_with_clear(f"{safe_origin}/auth/login?error=google_not_configured")

    redirect_uri = settings.google_redirect_uri or f"{safe_origin}/api/auth/google/callback"
    try:
        token_resp = requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": str(request.args.get("code")),
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
            timeout=10,
        )
        token_data = token_resp.json() if token_resp.content else {}
        if not token_resp.ok or not token_data.get("id_token"):
            return _redirect_with_clear(f"{safe_origin}/auth/login?error=google_token_exchange_failed")

        verified, err_tuple = _verify_google_id_token(token_data["id_token"], client_id)
        if err_tuple or not verified:
            return _redirect_with_clear(f"{safe_origin}/auth/login?error=google_auth_failed")

        cookie_holder = make_response()
        result, upsert_err = _upsert_google_authenticated_user(
            email=verified["email"],
            name=verified["name"],
            picture=verified["picture"],
            course=state_obj.get("course"),
            batch_timing=state_obj.get("batchTiming"),
            city=state_obj.get("city"),
            cookie_response=cookie_holder,
        )
        if upsert_err or not result:
            return _redirect_with_clear(f"{safe_origin}/auth/login?error=google_auth_failed")

        raw_red = state_obj.get("redirect", "")
        if raw_red.startswith("/") and not raw_red.startswith("//"):
            default_dest = raw_red
        elif result["user"]["role"] == "ADMIN":
            default_dest = "/admin"
        else:
            default_dest = f"/portfolio/{result['user']['studentId']}"

        if result.get("needsPasswordSetup"):
            dest_url = f"{safe_origin}/auth/set-password?{urlencode({'next': default_dest})}"
        else:
            dest_url = f"{safe_origin}{default_dest}"

        return _redirect_with_clear(dest_url, extra_resp=cookie_holder)
    except Exception as exc:
        logger.error("Google OAuth callback error: %s", exc)
        return _redirect_with_clear(f"{safe_origin}/auth/login?error=google_auth_failed")


@auth_bp.post("/api/auth/set-password")
@authenticate_token
def set_password():
    body = request.get_json(silent=True) or {}
    raw_pw = body.get("password") if body.get("password") is not None else body.get("newPassword")
    new_pw = raw_pw if isinstance(raw_pw, str) else ""
    if not new_pw.strip() or not (6 <= len(new_pw) <= 128):
        return jsonify({"error": "Password must be between 6 and 128 characters"}), 400
    raw_cpw = (
        body.get("confirmPassword")
        if body.get("confirmPassword") is not None
        else body.get("confirm_password")
    )
    if not isinstance(raw_cpw, str) or not raw_cpw:
        return jsonify({"error": "Please confirm your new password"}), 400
    if new_pw != raw_cpw:
        return jsonify({"error": "Passwords do not match"}), 400

    user = user_repo.find_by_id(g.current_user["userId"])
    if not user:
        return jsonify({"error": "User not found"}), 404
    if user["role"] == "ADMIN":
        pw_err = validate_strong_admin_password(new_pw)
        if pw_err:
            return jsonify({"error": pw_err}), 400

    pw_hash = hash_password(new_pw)
    next_provider = "both" if user.get("authProvider") == "google" else (user.get("authProvider") or "local")
    with transaction() as conn:
        user_repo.update_user_by_id(
            user["id"],
            {
                "passwordHash": pw_hash,
                "hasPassword": True,
                "authProvider": next_provider,
                "passwordChangedAt": utc_now_naive(),
            },
            conn=conn,
        )
        session_repo.revoke_active_sessions_for_user(
            user["id"], except_jti=g.current_user.get("jti"), conn=conn
        )

    return jsonify(
        {
            "updated": True,
            "needsPasswordSetup": False,
            "message": "New password saved! You can now sign in with either Google or your password.",
            "user": load_full_user_by_id(user["id"]),
        }
    )


@auth_bp.post("/api/auth/google")
def google_token_login():
    body = request.get_json(silent=True) or {}
    credential = body.get("credential")
    access_token = body.get("accessToken")
    configured_client_id = current_app.config["SETTINGS"].google_client_id

    verified_email = ""
    verified_name = ""
    verified_pic = ""

    if isinstance(credential, str) and len(credential) >= 10:
        verified, err_tuple = _verify_google_id_token(credential, configured_client_id)
        if err_tuple or not verified:
            code, msg = err_tuple or (401, "Google token verification failed")
            return jsonify({"error": msg}), code
        verified_email = verified["email"]
        verified_name = verified["name"]
        verified_pic = verified["picture"]
    elif isinstance(access_token, str) and len(access_token) >= 10:
        if configured_client_id:
            try:
                ti_resp = requests.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"access_token": access_token},
                    timeout=10,
                )
            except requests.RequestException:
                return jsonify({"error": "Google access token verification failed"}), 401
            if not ti_resp.ok:
                return jsonify({"error": "Google access token verification failed"}), 401
            ti = ti_resp.json()
            if ti.get("aud") != configured_client_id and ti.get("azp") != configured_client_id:
                return jsonify({"error": "Google Client ID mismatch"}), 401

        try:
            ui_resp = requests.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=10,
            )
        except requests.RequestException:
            return jsonify({"error": "Google access token verification failed"}), 401
        if not ui_resp.ok:
            return jsonify({"error": "Google access token verification failed"}), 401
        profile = ui_resp.json()
        if not profile.get("email") or profile.get("email_verified") is False:
            return jsonify({"error": "Verified Google email is required"}), 401
        verified_email = str(profile["email"]).lower().strip()
        verified_name = str(profile.get("name") or verified_email.split("@")[0]).strip()
        verified_pic = str(profile.get("picture") or "")
    else:
        return jsonify({"error": "Verified Google token is required"}), 400

    cookie_holder = make_response()
    result, upsert_err = _upsert_google_authenticated_user(
        email=verified_email,
        name=verified_name,
        picture=verified_pic,
        course=body.get("course"),
        batch_timing=body.get("batchTiming"),
        city=body.get("city"),
        cookie_response=cookie_holder,
    )
    if upsert_err or not result:
        code, msg = upsert_err or (500, "Google authentication failed")
        return jsonify({"error": msg}), code

    status_code = 201 if result["isNewUser"] else 200
    resp = make_response(jsonify(result), status_code)
    for sc in cookie_holder.headers.getlist("Set-Cookie"):
        resp.headers.add("Set-Cookie", sc)
    return resp


@auth_bp.get("/api/auth/session")
@optional_auth
def get_session():
    req_user = getattr(g, "current_user", None)
    if not req_user or not req_user.get("userId"):
        return jsonify({"authenticated": False, "user": None})
    full_user = load_full_user_by_id(req_user["userId"])
    if not full_user:
        return jsonify({"authenticated": False, "user": None})
    return jsonify(
        {
            "authenticated": True,
            "user": full_user,
            "needsPasswordSetup": full_user.get("hasPassword") is False,
        }
    )


@auth_bp.get("/api/auth/me")
@authenticate_token
def get_me():
    full_user = load_full_user_by_id(g.current_user["userId"])
    if not full_user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({"user": full_user, "needsPasswordSetup": full_user.get("hasPassword") is False})
