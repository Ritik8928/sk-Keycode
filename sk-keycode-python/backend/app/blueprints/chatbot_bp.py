"""SK AI Mentor (Groq REST HTTP + MySQL chat persistence) blueprint."""

import json
import logging
import re
import time
from typing import Any, Dict, List, Optional, Tuple
from flask import Blueprint, Response, current_app, g, jsonify, request, stream_with_context
import requests

from ..db import get_connection_status
from ..repositories import chat_repo
from ..repositories.chat_repo import ChatSessionForbiddenError
from ..utils.auth_middleware import optional_auth

logger = logging.getLogger(__name__)

chatbot_bp = Blueprint("chatbot", __name__)

_FALLBACK_MODELS = [
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-120b",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
]
_RESOLVED_MODEL_CACHE: Dict[str, Any] = {"model": None}


def _assert_session_ownership(session_doc: Optional[Dict[str, Any]], req_user: Optional[Dict[str, Any]]) -> bool:
    if not session_doc:
        return True
    uid = session_doc.get("userId")
    if not uid or uid == "guest":
        return True
    if not req_user:
        return False
    return uid == req_user.get("userId") or req_user.get("role") == "ADMIN"


def _get_session_messages(session_id: str, req_user: Optional[Dict[str, Any]]) -> Tuple[bool, List[Dict[str, Any]]]:
    doc = chat_repo.find_chat_session_by_session_id(session_id)
    if not doc:
        return True, []
    if not _assert_session_ownership(doc, req_user):
        return False, []
    return True, chat_repo.load_messages_for_chat_session(doc["id"])


def _build_system_prompt(page_context: str = "/") -> str:
    return f"""You are SK AI Mentor, the official intelligent assistant for "SK KeyCode" ("Key of Success"), the digital learning platform of SK Classes coaching institute.

Current user route/page context: "{page_context}"

Your capabilities and guidelines:
0. Keep every reply proportional to the question. Answer only what the user asked, concisely by default: 1–3 sentences for simple questions. For complex requests, include only the explanation, code, or steps requested. Add examples, extra tips, greetings, promotions, or follow-up suggestions only when asked for or needed to answer accurately.
1. Teach C, C++, Java, Python, JavaScript, DSA, Algorithms, SQL, and Full-Stack Development clearly with concise code examples and complexity analysis.
2. Guide students on SK Classes admissions:
   - Institute Name: SK Classes (Type: Education), founded by Prof. Sahil Ibrahim Khan.
   - Address: Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai, 410206, India.
   - Mobile / WhatsApp: +91 98202 14679 | Email: skclassess1@gmail.com.
   - Direct them to the "Join Us / Admission" page (/admission) where they receive an instant Application ID (APP#####) and a downloadable Black & White PDF Acknowledgment.
   - Mention courses offered: C Programming, C++, Java, Python, Web Dev, DSA, Full Stack.
   - Mention batch timings: Morning, Afternoon, Evening, Weekend.
   - Students who solve 10 coding challenges in Challenges (/practice) unlock their official stamped Certificate of Completion signed by Sahil Khan.
3. For quick personal enquiries, remind them they can also tap the green WhatsApp Enquiry button on the bottom-left.
4. Adapt your response to the user's current page context (e.g., if on /editor, help debug code; if on /practice, give algorithmic hints; if on /admission, assist with form questions).
5. Be encouraging, accurate, bilingual-friendly (English + simple Hinglish if user uses Hinglish), and use clean Markdown formatting."""


def _build_fallback_reply(user_message: str, page_context: str) -> str:
    q = user_message.lower()
    if any(k in q for k in ("admission", "apply", "join", "fees", "batch")):
        return (
            "### SK Classes — New Admission Guide 🎓\n\n"
            "You can apply online right now on the **[New Admission](/admission)** page!\n\n"
            "- **Courses:** C Programming, C++, Java, Python, Web Dev, DSA, Full Stack\n"
            "- **Batches:** Morning, Afternoon, Evening, and Weekend\n"
            "- **Instant Receipt:** After submitting the 3-step form, you get a unique **Application ID** (`APP#####`) and can download your official **Black & White Admission Acknowledgment PDF**.\n\n"
            "For fee structure or counselling, click the green **WhatsApp Enquiry** button at the bottom-left!"
        )
    if any(k in q for k in ("binary search", "dsa", "complexity", "sort")):
        return (
            "### DSA & Algorithm Tip ⚡\n\n"
            "Here is a clean **Binary Search** template in `O(log n)` time and `O(1)` space:\n\n"
            "```javascript\n"
            "function binarySearch(nums, target) {\n"
            "  let left = 0, right = nums.length - 1;\n"
            "  while (left <= right) {\n"
            "    const mid = Math.floor((left + right) / 2);\n"
            "    if (nums[mid] === target) return mid;\n"
            "    if (nums[mid] < target) left = mid + 1;\n"
            "    else right = mid - 1;\n"
            "  }\n"
            "  return -1;\n"
            "}\n"
            "```\n\n"
            "Try running this in **CodeLab** (`/editor`) or explore **Learn -> DSA**!"
        )
    return (
        f"### SK AI Mentor (Page: `{page_context}`) 🚀\n\n"
        "Namaste! I'm your **SK KeyCode** study & admission assistant.\n\n"
        "Here is how I can help you right now:\n"
        "- **Coding Doubts:** Ask me about C, C++, Java, Python, JS, DSA, or SQL.\n"
        "- **Debugging:** Paste your code or error and I'll explain the fix.\n"
        "- **Admissions:** Visit [/admission](/admission) to submit your application and download your **SK Classes Acknowledgment PDF**."
    )


def _get_groq_api_key() -> Optional[str]:
    key = (current_app.config["SETTINGS"].groq_api_key or "").strip()
    if not key or key == "your_groq_api_key_here":
        return None
    return key


def _resolve_working_model(api_key: str) -> str:
    configured = (current_app.config["SETTINGS"].groq_model or "").strip()
    if _RESOLVED_MODEL_CACHE["model"]:
        return _RESOLVED_MODEL_CACHE["model"]

    preferred = [configured] if configured else []
    for m in _FALLBACK_MODELS:
        if m not in preferred:
            preferred.append(m)

    try:
        resp = requests.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=8,
        )
        if resp.ok:
            data = resp.json().get("data") or []
            available = {m.get("id") for m in data if isinstance(m, dict) and m.get("id")}
            for cand in preferred:
                if cand in available:
                    _RESOLVED_MODEL_CACHE["model"] = cand
                    return cand
            for m in data:
                mid = m.get("id") if isinstance(m, dict) else ""
                if mid and not any(x in mid for x in ("whisper", "guard", "orpheus")):
                    _RESOLVED_MODEL_CACHE["model"] = mid
                    return mid
    except requests.RequestException as exc:
        logger.warning("Could not list Groq models: %s", exc)

    return configured or "llama-3.3-70b-versatile"


@chatbot_bp.get("/api/chatbot/health")
def chatbot_health():
    return jsonify(
        {
            "status": "ok",
            "service": "chatbot-service",
            "database": get_connection_status(),
            "groqConfigured": bool(_get_groq_api_key()),
        }
    )


@chatbot_bp.get("/api/chatbot/history/<session_id>")
@optional_auth
def get_history(session_id: str):
    allowed, messages = _get_session_messages(session_id, getattr(g, "current_user", None))
    if not allowed:
        return jsonify({"error": "Forbidden: Private chat history belongs to another student."}), 403
    return jsonify({"sessionId": session_id, "messages": messages})


@chatbot_bp.delete("/api/chatbot/history/<session_id>")
@optional_auth
def delete_history(session_id: str):
    existing = chat_repo.find_chat_session_by_session_id(session_id)
    if existing and not _assert_session_ownership(existing, getattr(g, "current_user", None)):
        return jsonify({"error": "Forbidden: Cannot delete another student chat session."}), 403
    chat_repo.delete_chat_session_by_session_id(session_id)
    return jsonify({"cleared": True})


@chatbot_bp.post("/api/chatbot/message")
@optional_auth
def chatbot_message():
    body = request.get_json(silent=True) or {}
    session_id = (str(body.get("sessionId") or "default").strip()[:120]) or "default"
    user_text = str(body.get("message") or "").strip()
    page_context = str(body.get("pageContext") or "/")
    if not user_text:
        return jsonify({"error": "Message is required"}), 400
    if len(user_text) > 8000:
        return jsonify({"error": "Message is too long (max 8000 characters)"}), 400

    req_user = getattr(g, "current_user", None)
    allowed, history = _get_session_messages(session_id, req_user)
    if not allowed:
        return jsonify({"error": "Forbidden: Chat session belongs to another student."}), 403

    api_key = _get_groq_api_key()
    reply = ""
    if api_key:
        try:
            model_name = _resolve_working_model(api_key)
            messages_payload = [
                {"role": "system", "content": _build_system_prompt(page_context)},
                *[{"role": m["role"], "content": m["content"]} for m in history[-10:]],
                {"role": "user", "content": user_text},
            ]
            resp = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model_name,
                    "temperature": 0.6,
                    "max_tokens": 1024,
                    "messages": messages_payload,
                },
                timeout=30,
            )
            if resp.status_code == 404:
                _RESOLVED_MODEL_CACHE["model"] = None
                model_name = _resolve_working_model(api_key)
                resp = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model_name,
                        "temperature": 0.6,
                        "max_tokens": 1024,
                        "messages": messages_payload,
                    },
                    timeout=30,
                )
            if resp.ok:
                data = resp.json()
                reply = (
                    (data.get("choices") or [{}])[0]
                    .get("message", {})
                    .get("content", "")
                ) or ""
        except requests.RequestException as exc:
            logger.error("Chatbot Groq request error: %s", exc)

    if not reply.strip():
        reply = _build_fallback_reply(user_text, page_context)

    try:
        chat_repo.append_messages_with_ownership(
            session_id=session_id,
            req_user=req_user,
            new_messages=[
                {"role": "user", "content": user_text, "pageContext": page_context},
                {"role": "assistant", "content": reply, "pageContext": page_context},
            ],
            assert_ownership=_assert_session_ownership,
        )
    except ChatSessionForbiddenError as exc:
        return jsonify({"error": str(exc)}), 403
    except Exception as exc:
        logger.error("Chatbot save history error: %s", exc)

    return jsonify({"reply": reply, "sessionId": session_id})


@chatbot_bp.post("/api/chatbot/stream")
@optional_auth
def chatbot_stream():
    """Preserved SSE stream endpoint alongside reliable /api/chatbot/message JSON default."""
    body = request.get_json(silent=True) or {}
    session_id = (str(body.get("sessionId") or "default").strip()[:120]) or "default"
    user_text = str(body.get("message") or "").strip()
    page_context = str(body.get("pageContext") or "/")
    if not user_text:
        return jsonify({"error": "Message is required"}), 400
    if len(user_text) > 8000:
        return jsonify({"error": "Message is too long (max 8000 characters)"}), 400

    req_user = getattr(g, "current_user", None)
    allowed, history = _get_session_messages(session_id, req_user)
    if not allowed:
        return jsonify({"error": "Forbidden: Chat session belongs to another student."}), 403

    api_key = _get_groq_api_key()
    recent_history = [{"role": m["role"], "content": m["content"]} for m in history[-10:]]

    def generate():
        full_reply = ""
        try:
            if api_key:
                model_name = _resolve_working_model(api_key)
                messages_payload = [
                    {"role": "system", "content": _build_system_prompt(page_context)},
                    *recent_history,
                    {"role": "user", "content": user_text},
                ]
                with requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model_name,
                        "temperature": 0.6,
                        "max_tokens": 2048,
                        "stream": True,
                        "messages": messages_payload,
                    },
                    stream=True,
                    timeout=60,
                ) as resp:
                    if not resp.ok:
                        raise RuntimeError(f"Groq HTTP {resp.status_code}")
                    for line in resp.iter_lines(decode_unicode=True):
                        if not line or not line.startswith("data:"):
                            continue
                        payload_str = line[5:].strip()
                        if payload_str == "[DONE]":
                            break
                        try:
                            chunk = json.loads(payload_str)
                            delta = (
                                (chunk.get("choices") or [{}])[0]
                                .get("delta", {})
                                .get("content", "")
                            )
                        except ValueError:
                            delta = ""
                        if delta:
                            full_reply += delta
                            yield f"data: {json.dumps({'token': delta})}\n\n"

                if not full_reply.strip():
                    full_reply = _build_fallback_reply(user_text, page_context)
                    yield f"data: {json.dumps({'token': full_reply})}\n\n"
            else:
                full_reply = _build_fallback_reply(user_text, page_context)
                for piece in re.split(r"(\s+)", full_reply):
                    if piece:
                        yield f"data: {json.dumps({'token': piece})}\n\n"
                        time.sleep(0.012)

            if full_reply.strip():
                chat_repo.append_messages_with_ownership(
                    session_id=session_id,
                    req_user=req_user,
                    new_messages=[
                        {"role": "user", "content": user_text, "pageContext": page_context},
                        {"role": "assistant", "content": full_reply, "pageContext": page_context},
                    ],
                    assert_ownership=_assert_session_ownership,
                )
        except Exception as exc:
            logger.error("Chatbot stream error: %s", exc)
            if not full_reply.strip():
                fallback = _build_fallback_reply(user_text, page_context)
                yield f"data: {json.dumps({'token': fallback})}\n\n"
        yield f"data: {json.dumps({'done': True})}\n\n"

    headers = {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
    }
    return Response(stream_with_context(generate()), headers=headers)
