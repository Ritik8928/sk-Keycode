"""CodeLab saved snippets repository."""

from typing import Any, Dict, List, Optional
from pymysql.connections import Connection

from ..db import execute, query_all, query_one
from ..utils.ids import new_record_id, sanitize_limit, to_id_str


def map_snippet_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    exec_ms = row.get("execution_time_ms")
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "title": row["title"],
        "language": row["language"],
        "code": row["code"],
        "stdin": row.get("stdin") or "",
        "output": row.get("output") or "",
        "executionTimeMs": int(exec_ms) if exec_ms is not None else None,
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def list_snippets_by_user_id(
    user_id: Optional[str], limit: int = 30, conn: Optional[Connection] = None
) -> List[Dict[str, Any]]:
    uid = to_id_str(user_id)
    if not uid:
        return []
    safe_limit = sanitize_limit(limit, 30, 100)
    rows = query_all(
        f"SELECT * FROM code_snippets WHERE user_id = %s ORDER BY updated_at DESC LIMIT {safe_limit}",
        (uid,),
        conn=conn,
    )
    return [m for r in rows if (m := map_snippet_row(r)) is not None]


def find_snippet_by_id(snippet_id: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    sid = to_id_str(snippet_id)
    if not sid:
        return None
    row = query_one("SELECT * FROM code_snippets WHERE id = %s LIMIT 1", (sid,), conn=conn)
    return map_snippet_row(row)


def create_snippet(
    user_id: str,
    title: str,
    language: str,
    code: str,
    stdin: Optional[str] = "",
    output: Optional[str] = "",
    execution_time_ms: Optional[int] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    sid = new_record_id()
    uid = to_id_str(user_id)
    execute(
        """INSERT INTO code_snippets (id, user_id, title, language, code, stdin, output, execution_time_ms)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
        (
            sid,
            uid,
            str(title).strip(),
            str(language),
            str(code),
            stdin or "",
            output or "",
            execution_time_ms,
        ),
        conn=conn,
    )
    return find_snippet_by_id(sid, conn=conn)


def delete_snippet_by_id(snippet_id: Optional[str], conn: Optional[Connection] = None) -> int:
    sid = to_id_str(snippet_id)
    if not sid:
        return 0
    return execute("DELETE FROM code_snippets WHERE id = %s", (sid,), conn=conn)
