"""Brevo Transactional Email HTTP API v3 helper (requests-based)."""

import html
import logging
from typing import Any, Dict, Optional
from flask import current_app
import requests

logger = logging.getLogger(__name__)


def mask_email(email: Optional[str]) -> str:
    clean = str(email or "").strip()
    if "@" not in clean:
        return clean
    local, domain = clean.split("@", 1)
    if not local or not domain:
        return clean
    if len(local) <= 2:
        return f"{local[:1] or '*'}*@{domain}"
    stars = "*" * min(5, len(local) - 2)
    return f"{local[:2]}{stars}@{domain}"


def escape_html(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def send_brevo_email(
    to_email: str,
    to_name: Optional[str],
    subject: str,
    html_content: str,
    text_content: Optional[str] = None,
    reply_to: Optional[Dict[str, str]] = None,
) -> Dict[str, Any]:
    settings = current_app.config["SETTINGS"]
    api_key = (settings.brevo_api_key or "").strip()
    if not api_key or api_key == "your_brevo_api_key_here":
        return {"sent": False, "reason": "BREVO_API_KEY is not configured"}

    payload: Dict[str, Any] = {
        "sender": {
            "email": settings.brevo_sender_email,
            "name": settings.brevo_sender_name,
        },
        "to": [{"email": to_email, "name": to_name or to_email}],
        "subject": subject,
        "htmlContent": html_content,
    }
    if text_content:
        payload["textContent"] = text_content
    if reply_to:
        payload["replyTo"] = reply_to

    try:
        resp = requests.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            json=payload,
            timeout=10,
        )
        try:
            data = resp.json() if resp.content else {}
        except ValueError:
            data = {"message": resp.text}

        if not (200 <= resp.status_code < 300):
            logger.error("[Brevo] Send failed: %s %s", resp.status_code, data)
            return {
                "sent": False,
                "reason": data.get("message") or f"Brevo API error ({resp.status_code})",
            }
        return {"sent": True, "messageId": data.get("messageId")}
    except requests.RequestException as exc:
        logger.error("[Brevo] Network error: %s", exc)
        return {"sent": False, "reason": str(exc) or "Brevo network error"}
