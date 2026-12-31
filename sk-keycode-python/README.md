# SK KeyCode — Standalone Python Flask + MySQL Platform

Standalone Python 3.9+ / Flask 3.0 application integrating the SK KeyCode frontend (`public_html/`) and API backend (`backend/`), engineered for zero-Node.js execution and GoDaddy cPanel Phusion Passenger WSGI deployment.

## Architecture

```text
sk-keycode-python/
├── app.py                     # Root WSGI / local run entry point (`app` & `application`)
├── README.md                  # Setup, integration, testing, and cPanel deployment guide
├── backend/
│   ├── app/
│   │   ├── __init__.py        # Flask app factory, security headers, CSRF Origin guard
│   │   ├── config.py          # Environment-driven Settings & MySQL configuration
│   │   ├── db.py              # PyMySQL pooled/request helper & transactions
│   │   ├── frontend_static.py # Clean-URL serving for public_html pages & assets
│   │   ├── blueprints/        # auth, portal, notes, practice, progress, admission, contact, editor, chatbot
│   │   ├── repositories/      # Parameterized MySQL data access layer
│   │   └── utils/             # Auth sessions, Brevo mailer, Groq config, rate limiters, validators
│   ├── passenger_wsgi.py      # GoDaddy cPanel Phusion Passenger WSGI entry point
│   ├── run_local.py           # Local backend development runner
│   ├── manage.py              # DB schema/ping utilities
│   ├── requirements.txt       # Pure Python runtime dependencies (no Node.js)
│   └── tests/                 # Automated pytest suite
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql
└── public_html/               # Integrated HTML/CSS/JS frontend, SVG assets & Web Workers
```

## Quick Local Run (No Node.js Required)

1. Configure `backend/.env` from `backend/.env.example` with MySQL credentials and server-side keys (`SESSION_SECRET`, `GROQ_API_KEY`, `BREVO_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).
2. Create or activate a Python virtual environment and install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Run the unified frontend + API server:
   ```bash
   python app.py
   ```
   Or from `backend/`:
   ```bash
   python run_local.py
   ```
   Access the portal at `http://127.0.0.1:5000`.

## Running Automated Tests

```bash
backend/.venv/Scripts/python.exe -m pytest backend/tests -v
```

## GoDaddy cPanel Deployment (Phusion Passenger WSGI)

1. Point cPanel "Setup Python App" Application Root to `backend/` (Startup file `passenger_wsgi.py`, Entry point `application`) and configure `.env` secrets via cPanel Environment Variables or protected `backend/.env`.
2. Deploy `public_html/` contents cleanly with `public_html/.htaccess` rewrite rules enabled.
3. Verify external integrations:
   - **Groq API:** Ensure `GROQ_API_KEY` and an active model (`openai/gpt-oss-20b` or `qwen/qwen3.8-27b`) are set.
   - **Brevo API v3:** Whitelist the outbound server IP in Brevo (`Security -> Authorised IPs`) and configure a transactional key + verified sender (`BREVO_SENDER_EMAIL`).
   - **Google OAuth 2.0:** Add `https://skclasses.in/api/auth/google/callback` to Authorized Redirect URIs in Google Cloud Console.
   - **External Code Sandbox (`SANDBOX_RUNNER_URL`):** Optional remote runner for C/C++/Java server execution (JS, Python/Pyodide, and SQL execute client-side in Web Workers).
