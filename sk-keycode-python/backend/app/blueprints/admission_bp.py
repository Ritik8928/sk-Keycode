"""Admissions (Join Us) blueprint with sequential APP##### IDs and HMAC receipt verification."""

from datetime import timedelta
from functools import wraps
import hashlib
import hmac
import re
from flask import Blueprint, current_app, g, jsonify, request

from ..db import get_connection_status, is_duplicate_entry_error, transaction
from ..repositories import activity_repo, admission_repo
from ..utils.auth_middleware import (
    AccountStatusError,
    SessionServiceUnavailableError,
    authenticate_token,
    get_session_secret,
    needs_password_setup,
    optional_auth,
    password_setup_required_response,
    require_admin,
    verify_request_session,
)
from ..utils.brevo_mailer import escape_html, send_brevo_email
from ..utils.ids import to_dt_or_none, utc_now_naive
from ..utils.notification_helpers import create_application_decision_notification
from ..utils.rate_limit import SlidingWindowLimiter

admission_bp = Blueprint("admission", __name__)

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
_PINCODE_RE = re.compile(r"^\d{6}$")

_admission_limiter = SlidingWindowLimiter(
    key_prefix="adm",
    window_seconds=15 * 60,
    max_per_ip=20,
    message="Too many admission requests. Please wait a few minutes and try again.",
)


def _create_receipt_token(application_id: str) -> str:
    secret = get_session_secret().encode("utf-8")
    msg = f"receipt:{application_id}".encode("utf-8")
    return hmac.new(secret, msg, hashlib.sha256).hexdigest()


def _verify_receipt_token(application_id: str, token: str) -> bool:
    if not token or not isinstance(token, str):
        return False
    expected = _create_receipt_token(application_id)
    return hmac.compare_digest(expected, token.strip())


@admission_bp.get("/api/admission/health")
def admission_health():
    return jsonify({"status": "ok", "service": "admission-service", "database": get_connection_status()})


def _require_enquiry_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            auth_user = verify_request_session()
        except AccountStatusError as exc:
            return jsonify({"error": str(exc)}), 403
        except SessionServiceUnavailableError as exc:
            return jsonify({"error": str(exc)}), 503
        if not auth_user or not auth_user.get("userId"):
            return jsonify(
                {
                    "error": "Please log in to submit your enquiry.",
                    "requiresAuth": True,
                }
            ), 401
        if needs_password_setup(auth_user):
            return password_setup_required_response()
        g.current_user = auth_user
        return fn(*args, **kwargs)

    return wrapper


@admission_bp.post("/api/admission/apply")
@_require_enquiry_auth
@_admission_limiter.decorator()
def apply_admission():
    body = request.get_json(silent=True) or {}
    full_name = str(body.get("fullName") or "").strip()
    father_name = str(body.get("fatherName") or "").strip()
    mother_name = str(body.get("motherName") or "").strip() or None
    dob_raw = str(body.get("dob") or "").strip()
    gender = str(body.get("gender") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    mobile = str(body.get("mobile") or "").strip()
    whatsapp = str(body.get("whatsapp") or "").strip() or mobile
    address = str(body.get("address") or "").strip()
    city = str(body.get("city") or "").strip()
    state = str(body.get("state") or "").strip()
    pincode = str(body.get("pincode") or "").strip()
    course = str(body.get("course") or "").strip()
    batch_timing = str(body.get("batchTiming") or "").strip()
    education = str(body.get("education") or "").strip()
    source = str(body.get("source") or "").strip() or None
    message = str(body.get("message") or "").strip() or None

    if len(full_name) < 2:
        return jsonify({"error": "Full name is required"}), 400
    if len(father_name) < 2:
        return jsonify({"error": "Father's name is required"}), 400
    dob_dt = to_dt_or_none(dob_raw)
    if dob_dt is None:
        return jsonify({"error": "Invalid date of birth"}), 400
    if gender not in ("Male", "Female", "Other"):
        return jsonify({"error": "Valid gender selection is required"}), 400
    if not _EMAIL_RE.match(email):
        return jsonify({"error": "Valid email is required"}), 400
    if not _MOBILE_RE.match(mobile):
        return jsonify({"error": "Enter a valid 10-digit Indian mobile number"}), 400
    if len(address) < 5:
        return jsonify({"error": "Full address is required"}), 400
    if len(city) < 2:
        return jsonify({"error": "City is required"}), 400
    if len(state) < 2:
        return jsonify({"error": "State is required"}), 400
    if not _PINCODE_RE.match(pincode):
        return jsonify({"error": "Enter a valid 6-digit PIN code"}), 400
    if not course:
        return jsonify({"error": "Course selection is required"}), 400
    if not batch_timing:
        return jsonify({"error": "Preferred batch timing is required"}), 400
    if not education:
        return jsonify({"error": "Current education is required"}), 400

    recent_dup = admission_repo.find_recent_duplicate_admission(
        email=email,
        mobile=mobile,
        course=course,
        since_date=utc_now_naive() - timedelta(seconds=60),
    )
    if recent_dup:
        return jsonify(
            {"error": f"Application {recent_dup['applicationId']} was already submitted just now."}
        ), 409

    req_user = g.current_user
    created = None
    for attempt in range(5):
        try:
            with transaction() as conn:
                app_id = admission_repo.generate_next_application_id(conn=conn)
                app_row = admission_repo.create_admission(
                    {
                        "applicationId": app_id,
                        "submittedByUserId": req_user["userId"],
                        "fullName": full_name,
                        "fatherName": father_name,
                        "motherName": mother_name,
                        "dob": dob_dt,
                        "gender": gender,
                        "email": email,
                        "mobile": mobile,
                        "whatsapp": whatsapp,
                        "address": address,
                        "city": city,
                        "state": state,
                        "pincode": pincode,
                        "course": course,
                        "batchTiming": batch_timing,
                        "education": education,
                        "source": source,
                        "message": message,
                        "status": "IN_PROCESS",
                    },
                    conn=conn,
                )
                activity_repo.create_activity(
                    activity_type="ADMISSION_SUBMITTED",
                    description=f"New Join Us application {app_row['applicationId']} submitted by {app_row['fullName']} ({app_row['course']})",
                    related_record_id=app_row["id"],
                    actor_user_id=req_user["userId"],
                    actor_role=req_user.get("role") or "STUDENT",
                    conn=conn,
                )
                created = app_row
            break
        except Exception as exc:
            if is_duplicate_entry_error(exc) and attempt < 4:
                continue
            raise

    receipt_token = _create_receipt_token(created["applicationId"])
    submitted_str = str(created.get("submittedAt") or "")
    applicant_email_res = send_brevo_email(
        to_email=created["email"],
        to_name=created["fullName"],
        subject=f"SK Classes Admission Application Received ({created['applicationId']})",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 10px;">Admission Application Received</h2>
          <p style="color:#475569;font-size:14px;">Dear <strong>{escape_html(created['fullName'])}</strong>, thank you for applying to <strong>SK Classes</strong>.</p>
          <div style="margin:16px 0;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:14px;">
            <div><strong>Application ID:</strong> {escape_html(created['applicationId'])}</div>
            <div><strong>Course:</strong> {escape_html(created['course'])}</div>
            <div><strong>Batch Timing:</strong> {escape_html(created['batchTiming'])}</div>
            <div><strong>Status:</strong> IN_PROCESS</div>
          </div>
          <p style="color:#64748b;font-size:12px;">Submitted at: {escape_html(submitted_str)}. Our admission team will review your application and update your status.</p>
        </div>
        """,
        text_content=(
            f"Dear {created['fullName']}, your SK Classes admission application ({created['applicationId']}) for "
            f"{created['course']} ({created['batchTiming']} batch) has been received and is IN_PROCESS."
        ),
    )

    owner_email = current_app.config["SETTINGS"].owner_email
    owner_email_res = send_brevo_email(
        to_email=owner_email,
        to_name="SK Classes Admin",
        reply_to={"email": created["email"], "name": created["fullName"]},
        subject=f"[SK Classes Admission] New Application {created['applicationId']} — {created['fullName']}",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 12px;">New Admission Application</h2>
          <p><strong>Application ID:</strong> {escape_html(created['applicationId'])}</p>
          <p><strong>Applicant:</strong> {escape_html(created['fullName'])}</p>
          <p><strong>Email:</strong> {escape_html(created['email'])}</p>
          <p><strong>Mobile:</strong> {escape_html(created['mobile'])}</p>
          <p><strong>Course:</strong> {escape_html(created['course'])} ({escape_html(created['batchTiming'])})</p>
        </div>
        """,
        text_content=(
            f"New Admission {created['applicationId']}: {created['fullName']} ({created['email']}, {created['mobile']}) "
            f"- {created['course']} ({created['batchTiming']})."
        ),
    )

    resp_payload = {
        "applicationId": created["applicationId"],
        "receiptToken": receipt_token,
        "submittedAt": created["submittedAt"],
        "applicantName": created["fullName"],
        "course": created["course"],
        "application": created,
        "emailSent": bool(applicant_email_res.get("sent")),
        "ownerNotified": bool(owner_email_res.get("sent")),
    }
    if not applicant_email_res.get("sent") and applicant_email_res.get("reason"):
        resp_payload["emailNotice"] = applicant_email_res["reason"]
    elif not owner_email_res.get("sent") and owner_email_res.get("reason"):
        resp_payload["emailNotice"] = owner_email_res["reason"]

    return jsonify(resp_payload), 201


@admission_bp.get("/api/admission/admin/list")
@authenticate_token
@require_admin
def admin_list_admissions():
    status = request.args.get("status")
    applications = admission_repo.list_admissions(status=str(status) if status else None)
    return jsonify({"applications": applications})


@admission_bp.patch("/api/admission/admin/<application_id>/status")
@authenticate_token
@require_admin
def admin_update_admission_status(application_id: str):
    body = request.get_json(silent=True) or {}
    next_status = str(body.get("status") or "").strip().upper()
    if next_status not in ("APPROVED", "REJECTED"):
        return jsonify({"error": "Invalid status. Only APPROVED or REJECTED actions are allowed."}), 400
    raw_reason = str(body.get("reason") or body.get("rejectionReason") or "").strip()
    rejection_reason = re.sub(r"\s+", " ", raw_reason)[:300] if next_status == "REJECTED" and raw_reason else None

    with transaction() as conn:
        application = admission_repo.find_admission_by_application_id(
            application_id, conn=conn, lock=True
        )
        if not application:
            return jsonify({"error": "Application not found"}), 404

        current_status = str(application.get("status") or "IN_PROCESS").upper()
        if current_status in ("APPROVED", "REJECTED"):
            return jsonify(
                {
                    "error": f"Application {application['applicationId']} has already been {current_status.lower()} and cannot be modified."
                }
            ), 409

        decided_by = (
            g.current_user.get("email")
            or g.current_user.get("studentId")
            or g.current_user["userId"]
        )
        updated = admission_repo.update_admission_status(
            application["applicationId"],
            status=next_status,
            decided_at=utc_now_naive(),
            decided_by=decided_by,
            conn=conn,
        )
        reason_act = f" (Reason: {rejection_reason})" if rejection_reason else ""
        activity_repo.create_activity(
            activity_type="ADMIN_ACTION",
            description=f"Join Us application {application['applicationId']} ({application['fullName']}) was {next_status.lower()} by administrator{reason_act}",
            related_record_id=application["id"],
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
            conn=conn,
        )
        created_notif = create_application_decision_notification(
            updated,
            next_status,
            g.current_user["userId"],
            rejection_reason=rejection_reason,
            conn=conn,
        )

    status_label = "Approved" if next_status == "APPROVED" else "Rejected"
    reason_html = (
        f"<p style=\"color:#475569;font-size:14px;\"><strong>Reason:</strong> {escape_html(rejection_reason)}</p>"
        if rejection_reason
        else ""
    )
    reason_txt = f" Reason: {rejection_reason}" if rejection_reason else ""
    decision_res = send_brevo_email(
        to_email=application["email"],
        to_name=application["fullName"],
        subject=f"SK Classes Admission {status_label} ({application['applicationId']})",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 10px;">Admission Status Update: {escape_html(status_label)}</h2>
          <p style="color:#475569;font-size:14px;">Dear <strong>{escape_html(application['fullName'])}</strong>,</p>
          <p style="color:#475569;font-size:14px;">Your SK Classes admission application <strong>{escape_html(application['applicationId'])}</strong> for <strong>{escape_html(application['course'])}</strong> has been marked <strong>{escape_html(next_status)}</strong>.</p>
          {reason_html}
          <p style="color:#64748b;font-size:12px;">Reviewed by SK Classes Administration.</p>
        </div>
        """,
        text_content=(
            f"Dear {application['fullName']}, your SK Classes admission application {application['applicationId']} "
            f"for {application['course']} has been marked {next_status}.{reason_txt}"
        ),
    )

    out_payload = {
        "application": updated,
        "emailSent": bool(decision_res.get("sent")),
        "notificationCreated": bool(created_notif),
    }
    if not decision_res.get("sent") and decision_res.get("reason"):
        out_payload["emailNotice"] = decision_res["reason"]
    return jsonify(out_payload)


@admission_bp.get("/api/admission/<application_id>")
@optional_auth
def get_admission(application_id: str):
    app_id = str(application_id or "").strip().upper()
    application = admission_repo.find_admission_by_application_id(app_id)
    if not application:
        return jsonify({"error": "Application not found"}), 404

    token_param = str(request.args.get("token") or "")
    has_receipt_token = _verify_receipt_token(application["applicationId"], token_param)
    req_user = getattr(g, "current_user", None) or {}
    is_admin_user = req_user.get("role") == "ADMIN"
    sub_uid = application.get("submittedByUserId")
    is_submitting_user = bool(req_user.get("userId") and sub_uid and str(sub_uid) == req_user["userId"])

    if not has_receipt_token and not is_admin_user and not is_submitting_user:
        return jsonify(
            {"error": "Access denied: A valid admission receipt token or admin session is required."}
        ), 403

    return jsonify({"application": application})
