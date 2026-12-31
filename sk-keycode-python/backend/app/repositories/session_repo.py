"""Sessions, signup OTP verifications, and password reset tokens repository."""

from datetime import datetime
from typing import Any, Dict, Optional
from pymysql.connections import Connection

from ..db import execute, query_one
from ..utils.ids import empty_to_null, new_record_id, to_dt_or_none, to_id_str


def map_session_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "jti": row["jti"],
        "userId": row["user_id"],
        "userAgent": row.get("user_agent") or "",
        "revokedAt": row.get("revoked_at") or None,
        "expiresAt": row["expires_at"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_signup_verification_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "email": row["email"],
        "otpHash": row["otp_hash"],
        "attempts": int(row.get("attempts") or 0),
        "expiresAt": row["expires_at"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def map_reset_token_row(row: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not row:
        return None
    return {
        "id": row["id"],
        "_id": row["id"],
        "tokenHash": row["token_hash"],
        "otpHash": row.get("otp_hash") or None,
        "purpose": row.get("purpose") or "STUDENT_OTP",
        "attempts": int(row.get("attempts") or 0),
        "verifiedAt": row.get("verified_at") or None,
        "userId": row["user_id"],
        "usedAt": row.get("used_at") or None,
        "expiresAt": row["expires_at"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def create_session(
    jti: str,
    user_id: str,
    user_agent: str,
    expires_at: datetime,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    sid = new_record_id()
    uid = to_id_str(user_id)
    execute("DELETE FROM sessions WHERE user_id = %s AND expires_at <= UTC_TIMESTAMP(3)", (uid,), conn=conn)
    execute(
        "INSERT INTO sessions (id, jti, user_id, user_agent, revoked_at, expires_at) VALUES (%s, %s, %s, %s, NULL, %s)",
        (sid, str(jti), uid, str(user_agent or "")[:300], to_dt_or_none(expires_at)),
        conn=conn,
    )
    row = query_one("SELECT * FROM sessions WHERE id = %s LIMIT 1", (sid,), conn=conn)
    return map_session_row(row)


def find_session_by_jti(jti: Optional[str], conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    clean = empty_to_null(jti)
    if not clean:
        return None
    row = query_one("SELECT * FROM sessions WHERE jti = %s LIMIT 1", (clean,), conn=conn)
    return map_session_row(row)


def revoke_session_by_jti(jti: Optional[str], conn: Optional[Connection] = None) -> int:
    clean = empty_to_null(jti)
    if not clean:
        return 0
    return execute(
        "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE jti = %s AND revoked_at IS NULL",
        (clean,),
        conn=conn,
    )


def revoke_active_sessions_for_user(
    user_id: Optional[str],
    except_jti: Optional[str] = None,
    conn: Optional[Connection] = None,
) -> int:
    uid = to_id_str(user_id)
    if not uid:
        return 0
    if except_jti:
        return execute(
            "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = %s AND jti <> %s AND revoked_at IS NULL",
            (uid, str(except_jti)),
            conn=conn,
        )
    return execute(
        "UPDATE sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = %s AND revoked_at IS NULL",
        (uid,),
        conn=conn,
    )


def upsert_signup_verification(
    email: str, otp_hash: str, expires_at: datetime, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    normalized = str(email).lower().strip()
    vid = new_record_id()
    execute("DELETE FROM signup_verifications WHERE expires_at <= UTC_TIMESTAMP(3)", conn=conn)
    execute(
        """INSERT INTO signup_verifications (id, email, otp_hash, attempts, expires_at)
           VALUES (%s, %s, %s, 0, %s)
           ON DUPLICATE KEY UPDATE
             otp_hash = VALUES(otp_hash),
             attempts = 0,
             expires_at = VALUES(expires_at)""",
        (vid, normalized, str(otp_hash), to_dt_or_none(expires_at)),
        conn=conn,
    )
    row = query_one("SELECT * FROM signup_verifications WHERE email = %s LIMIT 1", (normalized,), conn=conn)
    return map_signup_verification_row(row)


def find_signup_verification_by_email(
    email: Optional[str], conn: Optional[Connection] = None, lock: bool = False
) -> Optional[Dict[str, Any]]:
    normalized = empty_to_null(email)
    if not normalized:
        return None
    suffix = " FOR UPDATE" if lock else ""
    row = query_one(
        f"SELECT * FROM signup_verifications WHERE email = %s LIMIT 1{suffix}",
        (normalized.lower(),),
        conn=conn,
    )
    return map_signup_verification_row(row)


def increment_signup_verification_attempts(ver_id: str, conn: Optional[Connection] = None) -> int:
    return execute(
        "UPDATE signup_verifications SET attempts = attempts + 1 WHERE id = %s",
        (to_id_str(ver_id),),
        conn=conn,
    )


def delete_signup_verification_by_id(ver_id: str, conn: Optional[Connection] = None) -> int:
    return execute(
        "DELETE FROM signup_verifications WHERE id = %s",
        (to_id_str(ver_id),),
        conn=conn,
    )


def delete_unused_password_reset_tokens(
    user_id: str, purpose: Optional[str] = None, conn: Optional[Connection] = None
) -> int:
    uid = to_id_str(user_id)
    if purpose:
        return execute(
            "DELETE FROM password_reset_tokens WHERE user_id = %s AND purpose = %s AND used_at IS NULL",
            (uid, purpose),
            conn=conn,
        )
    return execute(
        "DELETE FROM password_reset_tokens WHERE user_id = %s AND used_at IS NULL",
        (uid,),
        conn=conn,
    )


def create_password_reset_token(
    token_hash: str,
    user_id: str,
    expires_at: datetime,
    otp_hash: Optional[str] = None,
    purpose: str = "STUDENT_OTP",
    attempts: int = 0,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    tid = new_record_id()
    uid = to_id_str(user_id)
    execute("DELETE FROM password_reset_tokens WHERE expires_at <= UTC_TIMESTAMP(3)", conn=conn)
    execute(
        """INSERT INTO password_reset_tokens
           (id, token_hash, otp_hash, purpose, attempts, user_id, expires_at)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (
            tid,
            str(token_hash),
            empty_to_null(otp_hash),
            "ADMIN_RESET" if purpose == "ADMIN_RESET" else "STUDENT_OTP",
            int(attempts or 0),
            uid,
            to_dt_or_none(expires_at),
        ),
        conn=conn,
    )
    row = query_one("SELECT * FROM password_reset_tokens WHERE id = %s LIMIT 1", (tid,), conn=conn)
    return map_reset_token_row(row)


def find_latest_active_otp_reset(user_id: str, conn: Optional[Connection] = None) -> Optional[Dict[str, Any]]:
    row = query_one(
        """SELECT * FROM password_reset_tokens
           WHERE user_id = %s AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)
           ORDER BY created_at DESC LIMIT 1""",
        (to_id_str(user_id),),
        conn=conn,
    )
    return map_reset_token_row(row)


def find_reset_by_token_hash(
    token_hash: str, purpose: Optional[str] = None, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    if purpose:
        row = query_one(
            "SELECT * FROM password_reset_tokens WHERE token_hash = %s AND purpose = %s LIMIT 1",
            (str(token_hash), purpose),
            conn=conn,
        )
    else:
        row = query_one(
            "SELECT * FROM password_reset_tokens WHERE token_hash = %s LIMIT 1",
            (str(token_hash),),
            conn=conn,
        )
    return map_reset_token_row(row)


def find_latest_reset_by_otp_hash(
    user_id: str, otp_hash: str, conn: Optional[Connection] = None
) -> Optional[Dict[str, Any]]:
    row = query_one(
        """SELECT * FROM password_reset_tokens
           WHERE user_id = %s AND otp_hash = %s AND used_at IS NULL
           ORDER BY created_at DESC LIMIT 1""",
        (to_id_str(user_id), str(otp_hash)),
        conn=conn,
    )
    return map_reset_token_row(row)


def update_password_reset_token(
    reset_id: str, updates: Dict[str, Any], conn: Optional[Connection] = None
) -> None:
    sets = []
    params = []
    if "tokenHash" in updates and updates["tokenHash"] is not None:
        sets.append("token_hash = %s")
        params.append(str(updates["tokenHash"]))
    if "verifiedAt" in updates:
        sets.append("verified_at = %s")
        params.append(to_dt_or_none(updates["verifiedAt"]))
    if "attempts" in updates and updates["attempts"] is not None:
        sets.append("attempts = %s")
        params.append(int(updates["attempts"]))
    if "usedAt" in updates:
        sets.append("used_at = %s")
        params.append(to_dt_or_none(updates["usedAt"]))
    if not sets:
        return
    params.append(to_id_str(reset_id))
    execute(f"UPDATE password_reset_tokens SET {', '.join(sets)} WHERE id = %s", tuple(params), conn=conn)
