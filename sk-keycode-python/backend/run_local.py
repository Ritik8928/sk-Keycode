"""Local development runner for the SK KeyCode Flask backend."""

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

if __name__ == "__main__":
    flask_app = create_app()
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_ENV", "development").lower() != "production"
    flask_app.run(host=host, port=port, debug=debug)
