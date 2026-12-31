"""Contact tickets and course enquiries blueprint."""

from datetime import timedelta
import re
from flask import Blueprint, current_app, g, jsonify, request

from ..db import execute, get_connection_status, transaction
from ..repositories import activity_repo, contact_enquiry_repo
from ..utils.auth_middleware import authenticate_token, optional_auth, require_admin
from ..utils.brevo_mailer import escape_html, send_brevo_email
from ..utils.ids import is_valid_record_id, utc_now_naive
from ..utils.rate_limit import SlidingWindowLimiter

contact_bp = Blueprint("contact", __name__)

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_CANONICAL_STATUSES = contact_enquiry_repo.CANONICAL_ENQUIRY_STATUSES
_VALID_INPUT_STATUSES = _CANONICAL_STATUSES + ("NEW", "CONTACTED", "CONVERTED", "CLOSED")

_contact_limiter = SlidingWindowLimiter(
    key_prefix="contact",
    window_seconds=15 * 60,
    max_per_ip=15,
    message="Too many messages submitted. Please wait 15 minutes and try again.",
)


@contact_bp.get("/api/contact/health")
def contact_health():
    return jsonify({"status": "ok", "service": "contact-service", "database": get_connection_status()})


@contact_bp.post("/api/contact")
@_contact_limiter.decorator()
@optional_auth
def submit_contact():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    phone_raw = body.get("phone")
    phone = str(phone_raw).strip() if phone_raw else None
    subject = str(body.get("subject") or "").strip()
    message = str(body.get("message") or "").strip()

    if len(name) < 2:
        return jsonify({"error": "Name is required"}), 400
    if not _EMAIL_RE.match(email):
        return jsonify({"error": "Valid email is required"}), 400
    if len(subject) < 3:
        return jsonify({"error": "Subject is required"}), 400
    if len(message) < 10:
        return jsonify({"error": "Message must be at least 10 characters"}), 400

    recent_dup = contact_enquiry_repo.find_recent_duplicate_contact_message(
        email=email,
        subject=subject,
        message=message,
        since_date=utc_now_naive() - timedelta(seconds=60),
    )
    if recent_dup:
        return jsonify(
            {"error": "Duplicate submission detected. Your enquiry was already received moments ago."}
        ), 409

    req_user = getattr(g, "current_user", None)
    with transaction() as conn:
        saved = contact_enquiry_repo.create_contact_message(
            user_id=(req_user or {}).get("userId"),
            name=name,
            email=email,
            phone=phone,
            subject=subject,
            message=message,
            conn=conn,
        )
        enquiry = contact_enquiry_repo.ensure_legacy_enquiry(saved, conn=conn)
        activity_repo.create_activity(
            activity_type="ENQUIRY_SUBMITTED",
            description=f"New course enquiry from {enquiry['name']} ({enquiry['course']})",
            related_record_id=enquiry["id"],
            actor_user_id=(req_user or {}).get("userId"),
            actor_role=(req_user or {}).get("role") or "SYSTEM",
            conn=conn,
        )

    owner_email = current_app.config["SETTINGS"].owner_email
    notify_res = send_brevo_email(
        to_email=owner_email,
        to_name="Sahil Ibrahim Khan (SK Classes)",
        reply_to={"email": saved["email"], "name": saved["name"]},
        subject=f"[SK Classes Enquiry] {saved['subject']} — from {saved['name']}",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 12px;">New Contact Enquiry — SK Classes</h2>
          <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
            <tr><td style="padding:6px 0;color:#64748b;width:110px;"><strong>Name</strong></td><td style="color:#0f172a;">{escape_html(saved['name'])}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Email</strong></td><td style="color:#0f172a;">{escape_html(saved['email'])}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Phone</strong></td><td style="color:#0f172a;">{escape_html(saved.get('phone') or 'Not provided')}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Subject</strong></td><td style="color:#0f172a;">{escape_html(saved['subject'])}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b;"><strong>Ticket ID</strong></td><td style="font-family:monospace;color:#0f172a;">{escape_html(saved['id'])}</td></tr>
          </table>
          <div style="padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#1e293b;font-size:14px;line-height:1.55;white-space:pre-wrap;">{escape_html(saved['message'])}</div>
          <p style="color:#64748b;font-size:12px;margin-top:16px;">Reply directly to this email to respond to {escape_html(saved['name'])}.</p>
        </div>
        """,
        text_content=(
            f"New SK Classes Enquiry from {saved['name']} ({saved['email']}, Phone: {saved.get('phone') or 'N/A'})\n"
            f"Subject: {saved['subject']}\n\n{saved['message']}\n\nTicket: {saved['id']}"
        ),
    )

    contact_sent = bool(notify_res.get("sent"))
    contact_payload = {
        "success": True,
        "message": (
            "Thank you for contacting SK Classes! Our team has been notified by email and will respond within 24 hours."
            if contact_sent
            else "Your contact message has been saved, but email notification via Brevo could not be delivered right now."
        ),
        "ticketId": saved["id"],
        "ownerNotified": contact_sent,
        "emailSent": contact_sent,
    }
    if not contact_sent and notify_res.get("reason"):
        contact_payload["emailNotice"] = notify_res["reason"]
    return jsonify(contact_payload), 201


@contact_bp.post("/api/enquiry")
@_contact_limiter.decorator()
@optional_auth
def submit_enquiry():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip().lower()
    phone = str(body.get("phone") or "").strip()
    subject = str(body.get("subject") or "").strip()[:160]
    course = (str(body.get("course") or "General Enquiry").strip() or "General Enquiry")[:120]
    message = str(body.get("message") or "").strip()

    if len(name) < 2 or len(name) > 120:
        return jsonify({"error": "Name is required"}), 400
    if not _EMAIL_RE.match(email) or len(email) > 254:
        return jsonify({"error": "Valid email is required"}), 400
    digits = re.sub(r"\D", "", phone)
    if len(phone) < 7 or len(phone) > 20 or not (10 <= len(digits) <= 15):
        return jsonify({"error": "Please enter a valid 10-digit mobile number"}), 400
    if len(message) < 10 or len(message) > 5000:
        return jsonify({"error": "Message must be between 10 and 5000 characters"}), 400

    resolved_subject = (subject or course or "").strip()
    if len(resolved_subject) < 2:
        return jsonify({"error": "Please provide an enquiry subject (at least 2 characters)."}), 400

    recent_dup = contact_enquiry_repo.find_recent_duplicate_enquiry(
        email=email,
        subject=resolved_subject,
        message=message,
        since_date=utc_now_naive() - timedelta(seconds=60),
    )
    if recent_dup:
        return jsonify(
            {"error": "Duplicate submission detected. Your enquiry was already received moments ago."}
        ), 409

    req_user = getattr(g, "current_user", None)
    with transaction() as conn:
        enquiry = contact_enquiry_repo.create_enquiry(
            name=name,
            email=email,
            phone=phone,
            subject=resolved_subject,
            course=course,
            message=message,
            status="PENDING",
            history=[
                {
                    "status": "PENDING",
                    "changedAt": utc_now_naive(),
                    "changedBy": (req_user or {}).get("email") or "APPLICANT",
                    "note": "Enquiry submitted",
                }
            ],
            conn=conn,
        )
        activity_repo.create_activity(
            activity_type="ENQUIRY_SUBMITTED",
            description=f"New enquiry from {enquiry['name']} ({resolved_subject})",
            related_record_id=enquiry["id"],
            actor_user_id=(req_user or {}).get("userId"),
            actor_role=(req_user or {}).get("role") or "SYSTEM",
            conn=conn,
        )

    owner_email = current_app.config["SETTINGS"].owner_email
    notify_res = send_brevo_email(
        to_email=owner_email,
        to_name="Sahil Ibrahim Khan (SK Classes)",
        reply_to={"email": enquiry["email"], "name": enquiry["name"]},
        subject=f"[SK Classes Enquiry] {resolved_subject} — from {enquiry['name']}",
        html_content=f"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f172a;margin:0 0 12px;">New Enquiry — SK Classes</h2>
          <p><strong>Name:</strong> {escape_html(enquiry['name'])}</p>
          <p><strong>Email:</strong> {escape_html(enquiry['email'])}</p>
          <p><strong>Mobile:</strong> {escape_html(enquiry['phone'])}</p>
          <p><strong>Subject:</strong> {escape_html(resolved_subject)}</p>
          <p><strong>Course:</strong> {escape_html(course)}</p>
          <div style="padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#1e293b;font-size:14px;line-height:1.55;white-space:pre-wrap;">{escape_html(enquiry['message'])}</div>
          <p style="color:#64748b;font-size:12px;">Enquiry ID: {escape_html(enquiry['id'])}</p>
        </div>
        """,
        text_content=(
            f"New SK Classes Enquiry from {enquiry['name']} ({enquiry['email']}, Mobile: {enquiry['phone']})\n"
            f"Subject: {resolved_subject}\nCourse: {course}\n\n{enquiry['message']}\n\nEnquiry ID: {enquiry['id']}"
        ),
    )

    enq_sent = bool(notify_res.get("sent"))
    enq_payload = {
        "success": True,
        "message": (
            "Thank you for your enquiry! Our team has been notified by email and will respond soon."
            if enq_sent
            else "Your enquiry has been saved, but email notification via Brevo could not be delivered right now."
        ),
        "enquiry": enquiry,
        "ownerNotified": enq_sent,
        "emailSent": enq_sent,
    }
    if not enq_sent and notify_res.get("reason"):
        enq_payload["emailNotice"] = notify_res["reason"]
    return jsonify(enq_payload), 201


@contact_bp.get("/api/enquiry/admin/list")
@authenticate_token
@require_admin
def admin_list_enquiries():
    raw_status = str(request.args.get("status") or "").strip().upper()
    if raw_status and raw_status != "ALL" and raw_status not in _VALID_INPUT_STATUSES:
        return jsonify({"error": "Invalid enquiry status"}), 400
    search = str(request.args.get("q") or "").strip()[:100]
    date_from = str(request.args.get("dateFrom") or "").strip()
    date_to = str(request.args.get("dateTo") or "").strip()
    try:
        enquiries = contact_enquiry_repo.list_enquiries(
            raw_status=raw_status,
            search=search,
            date_from=date_from,
            date_to=date_to,
        )
        return jsonify({"enquiries": enquiries})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@contact_bp.get("/api/enquiry/admin/<enquiry_id>")
@authenticate_token
@require_admin
def admin_get_enquiry(enquiry_id: str):
    if not is_valid_record_id(enquiry_id):
        return jsonify({"error": "Invalid enquiry ID"}), 400
    enquiry = contact_enquiry_repo.find_enquiry_by_id(enquiry_id)
    if not enquiry:
        return jsonify({"error": "Enquiry not found"}), 404
    return jsonify({"enquiry": enquiry})


@contact_bp.patch("/api/enquiry/admin/<enquiry_id>/status")
@authenticate_token
@require_admin
def admin_update_enquiry_status(enquiry_id: str):
    if not is_valid_record_id(enquiry_id):
        return jsonify({"error": "Invalid enquiry ID"}), 400
    body = request.get_json(silent=True) or {}
    raw_status = str(body.get("status") or "").strip().upper()
    if raw_status not in _VALID_INPUT_STATUSES:
        return jsonify({"error": "Invalid enquiry status"}), 400

    next_status = contact_enquiry_repo.normalize_enquiry_status(raw_status)
    note = str(body.get("note") or "").strip()[:300]
    outcome = contact_enquiry_repo.sync_enquiry_status_tx(
        enquiry_id,
        next_status=next_status,
        changed_by=g.current_user.get("email") or g.current_user["userId"],
        note=note,
    )
    if not outcome:
        return jsonify({"error": "Enquiry not found"}), 404

    if outcome["changed"]:
        activity_repo.create_activity(
            activity_type="ENQUIRY_STATUS_CHANGED",
            description=f"{outcome['enquiry']['name']}'s enquiry status changed from {outcome['previousStatus']} to {next_status}",
            related_record_id=outcome["enquiry"]["id"],
            actor_user_id=g.current_user["userId"],
            actor_role=g.current_user["role"],
        )
    return jsonify({"enquiry": outcome["enquiry"]})


@contact_bp.get("/api/contact/admin/list")
@authenticate_token
@require_admin
def admin_list_contact_messages():
    return jsonify({"messages": contact_enquiry_repo.list_contact_messages()})


@contact_bp.patch("/api/contact/admin/<ticket_id>/status")
@authenticate_token
@require_admin
def admin_update_contact_status(ticket_id: str):
    if not is_valid_record_id(ticket_id):
        return jsonify({"error": "Invalid contact ticket ID"}), 400
    body = request.get_json(silent=True) or {}
    status = body.get("status")
    if status not in ("NEW", "RESOLVED"):
        return jsonify({"error": "Invalid status"}), 400

    with transaction() as conn:
        contact_msg = contact_enquiry_repo.find_contact_message_by_id(ticket_id, conn=conn, lock=True)
        if not contact_msg:
            return jsonify({"error": "Contact ticket not found"}), 404
        if contact_msg["status"] == status:
            return jsonify({"message": contact_msg})

        updated_ticket = contact_enquiry_repo.update_contact_message_status(
            contact_msg["id"], status, conn=conn
        )
        enquiry = contact_enquiry_repo.ensure_legacy_enquiry(updated_ticket, conn=conn)
        next_enq_status = "RESOLVED" if status == "RESOLVED" else "PENDING"
        prev_enq_status = contact_enquiry_repo.normalize_enquiry_status(enquiry.get("status"))
        if prev_enq_status != next_enq_status:
            execute(
                "UPDATE enquiries SET status = %s WHERE id = %s",
                (next_enq_status, enquiry["id"]),
                conn=conn,
            )
            contact_enquiry_repo.append_enquiry_status_history(
                enquiry["id"],
                status=next_enq_status,
                changed_at=utc_now_naive(),
                changed_by=g.current_user.get("email") or g.current_user["userId"],
                note=f"Updated via contact ticket ({status})",
                conn=conn,
            )
            activity_repo.create_activity(
                activity_type="ENQUIRY_STATUS_CHANGED",
                description=f"{enquiry['name']}'s enquiry status changed from {prev_enq_status} to {next_enq_status}",
                related_record_id=enquiry["id"],
                actor_user_id=g.current_user["userId"],
                actor_role=g.current_user["role"],
                conn=conn,
            )
        return jsonify({"message": updated_ticket})
