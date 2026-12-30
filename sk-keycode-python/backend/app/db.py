"""PyMySQL connection management and transaction utilities for Flask + Passenger."""

from contextlib import contextmanager
import ssl as ssl_lib
from typing import Any, Callable, Dict, Iterator, List, Optional, Sequence, Tuple, TypeVar
from flask import current_app, g, has_app_context
import pymysql
from pymysql.connections import Connection
from pymysql.cursors import DictCursor

from .config import MysqlConfig, resolve_mysql_config

T = TypeVar("T")

_DB_STATE: Dict[str, Any] = {
    "connected": False,
    "last_error": None,
}


def is_duplicate_entry_error(err: BaseException) -> bool:
    if isinstance(err, pymysql.err.IntegrityError) and err.args:
        return err.args[0] == 1062
    return "1062" in str(err)


def _build_ssl_arg(cfg: MysqlConfig) -> Optional[ssl_lib.SSLContext]:
    if not cfg.ssl_enabled:
        return None
    ctx = ssl_lib.create_default_context()
    if cfg.ssl_ca_path:
        ctx.load_verify_locations(cafile=cfg.ssl_ca_path)
    if not cfg.ssl_reject_unauthorized:
        ctx.check_hostname = False
        ctx.verify_mode = ssl_lib.CERT_NONE
    return ctx


def open_mysql_connection(cfg: Optional[MysqlConfig] = None) -> Connection:
    cfg = cfg or (current_app.config["SETTINGS"].mysql if has_app_context() else resolve_mysql_config())
    if not cfg.is_configured():
        raise RuntimeError(
            "MySQL configuration missing (MYSQL_HOST/MYSQL_USER/MYSQL_DATABASE or DB_*)"
        )

    kwargs: Dict[str, Any] = {
        "user": cfg.user,
        "password": cfg.password,
        "database": cfg.database,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": True,
        "connect_timeout": 10,
        "read_timeout": 30,
        "write_timeout": 30,
        "init_command": "SET time_zone = '+00:00'",
    }
    if cfg.unix_socket:
        kwargs["unix_socket"] = cfg.unix_socket
    else:
        kwargs["host"] = cfg.host
        kwargs["port"] = cfg.port

    ssl_ctx = _build_ssl_arg(cfg)
    if ssl_ctx is not None:
        kwargs["ssl"] = ssl_ctx

    conn = pymysql.connect(**kwargs)
    _DB_STATE["connected"] = True
    _DB_STATE["last_error"] = None
    return conn


def get_db() -> Connection:
    if has_app_context():
        conn = getattr(g, "_mysql_conn", None)
        if conn is not None:
            try:
                conn.ping(reconnect=True)
                return conn
            except Exception:
                try:
                    conn.close()
                except Exception:
                    pass
                g._mysql_conn = None
        conn = open_mysql_connection()
        g._mysql_conn = conn
        return conn
    return open_mysql_connection()


def close_db(_exc: Optional[BaseException] = None) -> None:
    if not has_app_context():
        return
    conn = g.pop("_mysql_conn", None)
    if conn is not None:
        try:
            conn.close()
        except Exception:
            pass


@contextmanager
def transaction(conn: Optional[Connection] = None) -> Iterator[Connection]:
    """Run operations inside an explicit InnoDB transaction when no outer conn is active."""
    if conn is not None:
        yield conn
        return

    db = get_db()
    was_autocommit = bool(db.get_autocommit())
    if was_autocommit:
        db.autocommit(False)
    db.begin()
    try:
        yield db
        db.commit()
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
        raise
    finally:
        if was_autocommit:
            try:
                db.autocommit(True)
            except Exception:
                pass


def with_transaction(fn: Callable[[Connection], T], conn: Optional[Connection] = None) -> T:
    with transaction(conn) as tx_conn:
        return fn(tx_conn)


def query_all(
    sql: str,
    params: Optional[Sequence[Any]] = None,
    conn: Optional[Connection] = None,
) -> List[Dict[str, Any]]:
    db = conn or get_db()
    with db.cursor() as cursor:
        cursor.execute(sql, tuple(params or ()))
        rows = cursor.fetchall()
    return list(rows)


def query_one(
    sql: str,
    params: Optional[Sequence[Any]] = None,
    conn: Optional[Connection] = None,
) -> Optional[Dict[str, Any]]:
    db = conn or get_db()
    with db.cursor() as cursor:
        cursor.execute(sql, tuple(params or ()))
        row = cursor.fetchone()
    return row


def execute(
    sql: str,
    params: Optional[Sequence[Any]] = None,
    conn: Optional[Connection] = None,
) -> int:
    db = conn or get_db()
    with db.cursor() as cursor:
        return cursor.execute(sql, tuple(params or ()))


def ping_db() -> Tuple[bool, Optional[str]]:
    try:
        db = get_db()
        row = query_one("SELECT 1 AS ok", conn=db)
        if row and row.get("ok") == 1:
            _DB_STATE["connected"] = True
            _DB_STATE["last_error"] = None
            return True, None
        _DB_STATE["connected"] = False
        _DB_STATE["last_error"] = "Unexpected health check result"
        return False, _DB_STATE["last_error"]
    except Exception as exc:
        _DB_STATE["connected"] = False
        _DB_STATE["last_error"] = str(exc)
        return False, str(exc)


def get_connection_status() -> Dict[str, Any]:
    cfg = current_app.config["SETTINGS"].mysql if has_app_context() else resolve_mysql_config()
    summary = cfg.safe_summary()
    summary["connected"] = bool(_DB_STATE["connected"])
    summary["lastError"] = _DB_STATE["last_error"]
    return summary
