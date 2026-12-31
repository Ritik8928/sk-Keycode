# SK KeyCode — "Key of Success" (SK Classes)

Unified **Python 3 / Flask 3.0 + MySQL** educational platform for **SK Classes** (Panvel, Navi Mumbai), integrating the static HTML/CSS/JS frontend directly inside [`sk-keycode-python/`](sk-keycode-python/) for zero-Node.js execution and GoDaddy cPanel Phusion Passenger WSGI deployment.

---

## Repository Structure

```text
sk-keycode/
├── .env                                       # Local server environment variables (gitignored)
├── .env.example                               # Sanitized environment variable template
├── .gitignore                                 # Python, secret, and SQL dump ignore rules
├── README.md                                  # Root project overview
├── PHASE-5-*.md                               # Phase 5 integration, security, cleanup, & migration reports
└── sk-keycode-python/
    ├── app.py                                 # Root WSGI & standalone runner (`app`, `application`)
    ├── README.md                              # Detailed setup & cPanel Passenger deployment guide
    ├── backend/
    │   ├── .env                               # Backend local environment configuration (gitignored)
    │   ├── .env.example                       # Production environment template
    │   ├── .venv/                             # Local Python virtual environment
    │   ├── app/
    │   │   ├── __init__.py                    # Flask factory, security headers, CSRF Origin guard
    │   │   ├── config.py                      # Environment-driven Settings & MySQL configuration
    │   │   ├── db.py                          # PyMySQL connection & transaction helpers
    │   │   ├── frontend_static.py             # Clean-URL routing for public_html pages & assets
    │   │   ├── blueprints/                    # auth, portal, notes, practice, progress, admission, contact, editor, chatbot
    │   │   ├── repositories/                  # Parameterized MySQL repositories
    │   │   └── utils/                         # Sessions, Brevo mailer, rate limiters, validators
    │   ├── passenger_wsgi.py                  # GoDaddy cPanel Phusion Passenger WSGI entry point
    │   ├── run_local.py                       # Local Flask runner
    │   ├── manage.py                          # Database schema/connectivity helper
    │   ├── requirements.txt                   # Pure Python dependencies (no Node.js)
    │   └── tests/                             # Automated pytest suite
    ├── database/
    │   └── migrations/
    │       └── 001_initial_schema.sql         # Canonical 32-table InnoDB MySQL schema
    └── public_html/                           # Integrated HTML/CSS/JS frontend, SVG icons, fonts, images & Web Workers
```

---

## Quick Start (Standalone Python — No Node.js Required)

1. Install Python runtime dependencies (or use `sk-keycode-python/backend/.venv/`):
   ```bash
   pip install -r sk-keycode-python/backend/requirements.txt
   ```
2. Copy `sk-keycode-python/backend/.env.example` to `sk-keycode-python/backend/.env` and set your local MySQL, `SESSION_SECRET`, `GROQ_API_KEY`, `BREVO_API_KEY`, and Google OAuth credentials.
3. Run the unified application:
   ```bash
   python sk-keycode-python/app.py
   ```
   Open `http://127.0.0.1:5000`.

---

## Automated Tests

```bash
sk-keycode-python/backend/.venv/Scripts/python.exe -m pytest sk-keycode-python/backend/tests -v
```

---

## Deployment Notes

- Detailed GoDaddy cPanel Phusion Passenger WSGI setup and integration configuration live in [`sk-keycode-python/README.md`](sk-keycode-python/README.md).
