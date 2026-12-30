"""ID generation, date normalization, JSON parsing, and SQL string helpers."""

from datetime import date, datetime, timezone
import json
import os
import re
from typing import Any, List, Optional

HEX24_RE = re.compile(r"^[a-f0-9]{24}$", re.IGNORECASE)
UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


def new_record_id() -> str:
    """Return a 24-char lowercase hex identifier compatible with existing rows."""
    return os.urandom(12).hex()


def is_valid_record_id(val: Any) -> bool:
    if val is None:
        return False
    s = str(val).strip()
    return bool(HEX24_RE.match(s) or UUID_RE.match(s))


def to_id_str(val: Any) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, str):
        t = val.strip()
        return t or None
    if isinstance(val, dict):
        for key in ("_id", "id", "userId"):
            if key in val and val[key] is not None:
                return to_id_str(val[key])
    s = str(val).strip()
    return s or None


def empty_to_null(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    return None if s == "" else s


def utc_now_naive() -> datetime:
    """Return current UTC time as a naive datetime matching MySQL DATETIME(3)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_dt_or_none(val: Any, fallback: Optional[datetime] = None) -> Optional[datetime]:
    if val is None or val == "":
        return fallback
    if isinstance(val, datetime):
        if val.tzinfo is not None:
            return val.astimezone(timezone.utc).replace(tzinfo=None)
        return val
    if isinstance(val, date):
        return datetime(val.year, val.month, val.day)
    if isinstance(val, str):
        raw = val.strip()
        if not raw:
            return fallback
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        try:
            parsed = datetime.fromisoformat(raw)
            if parsed.tzinfo is not None:
                return parsed.astimezone(timezone.utc).replace(tzinfo=None)
            return parsed
        except ValueError:
            pass
        for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M:%S.%f"):
            try:
                return datetime.strptime(raw, fmt)
            except ValueError:
                continue
    return fallback


def to_iso_date_only(val: Any) -> Optional[str]:
    if not val:
        return None
    if isinstance(val, str):
        trimmed = val.strip()
        if re.match(r"^\d{4}-\d{2}-\d{2}$", trimmed):
            return trimmed
    dt = to_dt_or_none(val)
    return dt.strftime("%Y-%m-%d") if dt else None


def sanitize_limit(val: Any, fallback: int = 50, max_val: int = 500) -> int:
    try:
        n = int(str(val).strip())
        if n < 1:
            return fallback
        return min(n, max_val)
    except (ValueError, TypeError):
        return fallback


def parse_json_safe(raw: Any, fallback: Any) -> Any:
    if raw is None:
        return fallback
    if isinstance(raw, (dict, list)):
        return raw
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return fallback


def build_in_placeholders(items: List[Any]) -> str:
    return ", ".join(["%s"] * len(items))


def dedupe_strings_ci(items: Any) -> List[str]:
    if not isinstance(items, (list, tuple)):
        return []
    out: List[str] = []
    seen = set()
    for raw in items:
        val = str(raw or "").strip()
        if not val:
            continue
        key = val.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(val)
    return out


def escape_like_pattern(text: Any) -> str:
    s = str(text or "")
    return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
