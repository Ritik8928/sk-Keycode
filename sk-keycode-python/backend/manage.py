"""Operational CLI utilities for DB health check, route listing, and safe bootstrap."""

import argparse
import json
import os
import sys

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from dotenv import load_dotenv

for candidate in (
    os.path.join(BACKEND_DIR, ".env"),
    os.path.join(os.path.dirname(BACKEND_DIR), ".env"),
):
    if os.path.isfile(candidate):
        load_dotenv(candidate, override=False)

from app import create_app
from app.blueprints.auth_bp import seed_default_accounts_if_empty
from app.db import get_connection_status, ping_db
from app.utils.student_helpers import backfill_missing_registration_ids


def main() -> int:
    parser = argparse.ArgumentParser(description="SK KeyCode Flask backend management tool")
    parser.add_argument("command", choices=("routes", "check-db", "bootstrap", "backfill-registration-ids"))
    args = parser.parse_args()

    app = create_app()
    with app.app_context():
        if args.command == "routes":
            rules = sorted(
                (f"{','.join(sorted(r.methods - {'HEAD', 'OPTIONS'})):<22} {r.rule}" for r in app.url_map.iter_rules()),
                key=lambda s: s.split()[-1],
            )
            print("\n".join(rules))
            print(f"Total routes: {len(rules)}")
            return 0

        if args.command == "check-db":
            ok, err = ping_db()
            print(json.dumps({"ok": ok, "error": err, "database": get_connection_status()}, indent=2))
            return 0 if ok else 1

        if args.command == "bootstrap":
            result = seed_default_accounts_if_empty()
            print(json.dumps(result, indent=2))
            return 0

        if args.command == "backfill-registration-ids":
            result = backfill_missing_registration_ids()
            print(json.dumps(result, indent=2))
            return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
