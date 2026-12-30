"""Phusion Passenger WSGI entry point for GoDaddy cPanel Setup Python App."""

import os
import sys

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

try:
    from dotenv import load_dotenv

    for candidate in (
        os.path.join(BACKEND_DIR, ".env"),
        os.path.join(os.path.dirname(BACKEND_DIR), ".env"),
    ):
        if os.path.isfile(candidate):
            load_dotenv(candidate, override=False)
except ImportError:
    pass

from app import create_app

application = create_app()
