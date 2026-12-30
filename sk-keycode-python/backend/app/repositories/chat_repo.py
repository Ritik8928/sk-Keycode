"""Chatbot sessions and message history repository."""

from typing import Any, Callable, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one, transaction
from ..utils.ids import new_record_id, to_dt_or_none, to_id_str, utc_now_naive


class ChatSessionForbiddenError(PermissionError):
    """Raised when a chat session belongs to another student."""


def map_chat_session_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "sessionId": row["session_id"],
        "userId": row.get("user_id") or None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_chat_message_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "role": row["role"],
        "content": row["content"],
        "pageContext": row.get("page_context") or "/",
        "createdAt": row["created_at"],
    }


def find_chat_session_by_session_id(
    session_id: Optional[str],
    conn: Optional[Connection] = None,
    lock: bool = False,
) -> Optional[Dict[str, Any]]:
    clean_id = str(session_id or "").strip()
    if not clean_id:
        return None
    lock_sql = " FOR UPDATE" if (lock and conn is not None) else ""
    row = query_one(
        f"SELECT * FROM chat_sessions WHERE session_id = %s LIMIT 1{lock_sql}",
        (clean_id,),
        conn=conn,
    )
    return map_chat_session_row(row)


def load_messages_for_chat_session(
    chat_session_row_id: Optional[str],
    conn: Optional[Connection] = None,
) -> List[Dict[str, Any]]:
    row_id = to_id_str(chat_session_row_id)
    if not row_id:
        return []
    rows = query_all(
        "SELECT * FROM chat_messages WHERE chat_session_id = %s ORDER BY sort_order ASC, created_at ASC",
        (row_id,),
        conn=conn,
    )
    return [m for r in rows if (m := map_chat_message_row(r)) is not None]


def append_messages_with_ownership(
    session_id: str,
    req_user: Optional[Dict[str, Any]],
    new_messages: List[Dict[str, Any]],
    assert_ownership: Callable[[Optional[Dict[str, Any]], Optional[Dict[str, Any]]], bool],
) -> Dict[str, Any]:
    with transaction() as conn:
        clean_sid = str(session_id or "").strip()
        session = find_chat_session_by_session_id(clean_sid, conn=conn, lock=True)
        if session and not assert_ownership(session, req_user):
            raise ChatSessionForbiddenError("Forbidden chat session")

        req_uid = to_id_str((req_user or {}).get("userId"))
        if not session:
            sid_row = new_record_id()
            execute(
                "INSERT INTO chat_sessions (id, session_id, user_id) VALUES (%s, %s, %s)",
                (sid_row, clean_sid, req_uid),
                conn=conn,
            )
            session = find_chat_session_by_session_id(clean_sid, conn=conn)
        elif req_uid and session.get("userId") != req_uid:
            execute(
                "UPDATE chat_sessions SET user_id = %s WHERE id = %s",
                (req_uid, session["id"]),
                conn=conn,
            )

        max_row = query_one(
            "SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM chat_messages WHERE chat_session_id = %s",
            (session["id"],),
            conn=conn,
        )
        sort_order = int((max_row or {}).get("maxOrder", -1)) + 1

        for msg in new_messages or []:
            role = msg.get("role") if msg.get("role") in ("user", "assistant", "system") else "user"
            created_at = to_dt_or_none(msg.get("createdAt"), utc_now_naive())
            execute(
                """INSERT INTO chat_messages
                   (id, chat_session_id, role, content, page_context, sort_order, created_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (
                    new_record_id(),
                    session["id"],
                    role,
                    str(msg.get("content") or ""),
                    str(msg.get("pageContext") or "/"),
                    sort_order,
                    created_at,
                ),
                conn=conn,
            )
            sort_order += 1

        return session


def delete_chat_session_by_session_id(
    session_id: Optional[str],
    conn: Optional[Connection] = None,
) -> int:
    clean_sid = str(session_id or "").strip()
    if not clean_sid:
        return 0
    return execute("DELETE FROM chat_sessions WHERE session_id = %s", (clean_sid,), conn=conn)
