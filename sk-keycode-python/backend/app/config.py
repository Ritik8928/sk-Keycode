"""Application and database configuration loader for Python 3.9+ on cPanel Starter."""

from dataclasses import dataclass, field
import os
from typing import Any, Dict, List, Optional
from urllib.parse import parse_qs, unquote, urlparse


def _pick_first_env(keys: List[str], default: str = "") -> str:
    for key in keys:
        val = os.environ.get(key)
        if val is not None and str(val).strip() != "":
            return str(val).strip()
    return default


def _parse_bool_env(raw: Optional[str], default: bool) -> bool:
    if raw is None or str(raw).strip() == "":
        return default
    norm = str(raw).strip().lower()
    if norm in ("1", "true", "yes", "required", "on"):
        return True
    if norm in ("0", "false", "no", "off"):
        return False
    return default


def _parse_ssl_mode_env(raw: Optional[str]) -> Optional[bool]:
    if raw is None or str(raw).strip() == "":
        return None
    norm = str(raw).strip().lower()
    if norm in ("1", "true", "yes", "required", "preferred", "verify_ca", "verify_identity", "on"):
        return True
    if norm in ("0", "false", "no", "disabled", "off"):
        return False
    return None


@dataclass(frozen=True)
class MysqlConfig:
    host: str
    port: int
    database: str
    user: str
    password: str
    unix_socket: Optional[str]
    ssl_enabled: bool
    ssl_reject_unauthorized: bool
    ssl_ca_path: Optional[str]
    is_prod: bool

    def is_configured(self) -> bool:
        return bool((self.host or self.unix_socket) and self.user and self.database)

    def safe_summary(self) -> Dict[str, Any]:
        return {
            "provider": "mysql",
            "host": self.host or self.unix_socket or None,
            "port": self.port,
            "database": self.database or None,
            "sslEnabled": self.ssl_enabled,
            "environment": "production" if self.is_prod else "development",
        }


def _parse_dsn_fallback(suffix: str) -> Optional[Dict[str, Any]]:
    keys = []
    if suffix:
        keys.append(f"MYSQL_URL{suffix}")
    keys.append("MYSQL_URL")
    if suffix:
        keys.append(f"DB_URL{suffix}")
    keys.extend(["DB_URL", "DATABASE_URL"])

    raw_dsn = _pick_first_env(keys)
    if not raw_dsn or not raw_dsn.lower().startswith(("mysql://", "mysql2://")):
        return None
    try:
        parsed = urlparse(raw_dsn)
        qs = parse_qs(parsed.query)
        ssl_param = (qs.get("ssl") or qs.get("ssl-mode") or qs.get("sslmode") or [""])[0].lower()
        return {
            "host": parsed.hostname or "",
            "port": parsed.port or 3306,
            "database": (parsed.path or "").lstrip("/"),
            "user": unquote(parsed.username) if parsed.username else "",
            "password": unquote(parsed.password) if parsed.password else "",
            "ssl_requested": bool(
                ssl_param and ssl_param not in ("false", "0", "disabled", "off", "no")
            ),
        }
    except Exception:
        return None


def resolve_mysql_config() -> MysqlConfig:
    env_mode = _pick_first_env(["FLASK_ENV", "NODE_ENV"], "development").lower()
    is_prod = env_mode == "production"
    suffix = "_PROD" if is_prod else "_DEV"
    dsn = _parse_dsn_fallback(suffix) or {}

    host = _pick_first_env(
        [f"MYSQL_HOST{suffix}", "MYSQL_HOST", f"DB_HOST{suffix}", "DB_HOST"],
        dsn.get("host", ""),
    )
    unix_socket = _pick_first_env(["MYSQL_SOCKET", "DB_SOCKET"]) or None

    port_raw = _pick_first_env([f"MYSQL_PORT{suffix}", "MYSQL_PORT", f"DB_PORT{suffix}", "DB_PORT"])
    try:
        port = int(port_raw) if port_raw else int(dsn.get("port", 3306))
    except ValueError:
        port = 3306
    if port <= 0:
        port = 3306

    database = _pick_first_env(
        [
            f"MYSQL_DATABASE{suffix}",
            "MYSQL_DATABASE",
            f"MYSQL_DB_NAME{suffix}",
            "MYSQL_DB_NAME",
            f"DB_NAME{suffix}",
            "DB_NAME",
            f"DB_DATABASE{suffix}",
            "DB_DATABASE",
        ],
        dsn.get("database") or ("sk_keycode_prod" if is_prod else "sk_keycode_dev"),
    )
    user = _pick_first_env(
        [f"MYSQL_USER{suffix}", "MYSQL_USER", f"DB_USER{suffix}", "DB_USER"],
        dsn.get("user", ""),
    )
    password = _pick_first_env(
        [f"MYSQL_PASSWORD{suffix}", "MYSQL_PASSWORD", f"DB_PASSWORD{suffix}", "DB_PASSWORD"],
        dsn.get("password", ""),
    )

    raw_ssl = _pick_first_env(
        [
            f"MYSQL_SSL{suffix}",
            "MYSQL_SSL",
            f"MYSQL_SSL_MODE{suffix}",
            "MYSQL_SSL_MODE",
            f"DB_SSL{suffix}",
            "DB_SSL",
            f"DB_SSL_MODE{suffix}",
            "DB_SSL_MODE",
        ]
    )
    parsed_ssl = _parse_ssl_mode_env(raw_ssl)
    ssl_enabled = parsed_ssl if parsed_ssl is not None else bool(dsn.get("ssl_requested", False))

    reject_raw = _pick_first_env(
        [
            f"MYSQL_SSL_REJECT_UNAUTHORIZED{suffix}",
            "MYSQL_SSL_REJECT_UNAUTHORIZED",
            f"DB_SSL_REJECT_UNAUTHORIZED{suffix}",
            "DB_SSL_REJECT_UNAUTHORIZED",
        ]
    )
    ssl_reject_unauthorized = _parse_bool_env(reject_raw, True)

    ca_path = _pick_first_env(
        [
            f"MYSQL_SSL_CA_PATH{suffix}",
            "MYSQL_SSL_CA_PATH",
            f"DB_SSL_CA_PATH{suffix}",
            "DB_SSL_CA_PATH",
        ]
    )
    if ca_path and not os.path.isfile(ca_path):
        ca_path = ""

    return MysqlConfig(
        host=host,
        port=port,
        database=database,
        user=user,
        password=password,
        unix_socket=unix_socket,
        ssl_enabled=ssl_enabled,
        ssl_reject_unauthorized=ssl_reject_unauthorized,
        ssl_ca_path=ca_path or None,
        is_prod=is_prod,
    )


@dataclass
class Settings:
    is_prod: bool
    frontend_url: str
    cors_origins: List[str] = field(default_factory=list)
    trust_proxy: bool = True
    session_secret: str = ""
    disable_demo_seed: bool = True
    admin_user_id: str = "AdminSK4679"
    admin_email: str = "skclassess1@gmail.com"
    admin_initial_password: str = ""
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    brevo_api_key: str = ""
    brevo_sender_email: str = "skclassess1@gmail.com"
    brevo_sender_name: str = "SK Classes"
    owner_email: str = "skclassess1@gmail.com"
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = ""
    sandbox_runner_url: str = ""
    sandbox_runner_secret: str = ""
    mysql: MysqlConfig = field(default_factory=resolve_mysql_config)


def load_settings() -> Settings:
    env_mode = _pick_first_env(["FLASK_ENV", "NODE_ENV"], "development").lower()
    is_prod = env_mode == "production"

    frontend_url = _pick_first_env(["FRONTEND_URL"], "http://localhost:3000").rstrip("/")
    cors_raw = _pick_first_env(["CORS_ORIGIN"])
    cors_origins = [s.strip().rstrip("/") for s in cors_raw.split(",") if s.strip()] if cors_raw else []
    if frontend_url and frontend_url not in cors_origins:
        cors_origins.append(frontend_url)

    session_secret = _pick_first_env(["SESSION_SECRET", "JWT_SECRET"])
    if not session_secret and not is_prod:
        session_secret = "sk-classes-super-secret-jwt-key-2026"

    disable_demo_seed = is_prod or _parse_bool_env(_pick_first_env(["DISABLE_DEMO_SEED"]), False)

    return Settings(
        is_prod=is_prod,
        frontend_url=frontend_url,
        cors_origins=cors_origins,
        trust_proxy=_parse_bool_env(_pick_first_env(["TRUST_PROXY"]), True),
        session_secret=session_secret,
        disable_demo_seed=disable_demo_seed,
        admin_user_id=_pick_first_env(["ADMIN_USER_ID"], "AdminSK4679"),
        admin_email=_pick_first_env(["ADMIN_EMAIL"], "skclassess1@gmail.com").lower(),
        admin_initial_password=_pick_first_env(["ADMIN_INITIAL_PASSWORD"]),
        groq_api_key=_pick_first_env(["GROQ_API_KEY"]),
        groq_model=_pick_first_env(["GROQ_MODEL"], "llama-3.3-70b-versatile"),
        brevo_api_key=_pick_first_env(["BREVO_API_KEY"]),
        brevo_sender_email=_pick_first_env(
            ["BREVO_SENDER_EMAIL", "OWNER_EMAIL"], "skclassess1@gmail.com"
        ),
        brevo_sender_name=_pick_first_env(["BREVO_SENDER_NAME"], "SK Classes"),
        owner_email=_pick_first_env(["OWNER_EMAIL"], "skclassess1@gmail.com"),
        google_client_id=_pick_first_env(["GOOGLE_CLIENT_ID"]),
        google_client_secret=_pick_first_env(["GOOGLE_CLIENT_SECRET"]),
        google_redirect_uri=_pick_first_env(["GOOGLE_REDIRECT_URI"]),
        sandbox_runner_url=_pick_first_env(["SANDBOX_RUNNER_URL"]).rstrip("/"),
        sandbox_runner_secret=_pick_first_env(["SANDBOX_RUNNER_SECRET"]),
        mysql=resolve_mysql_config(),
    )
