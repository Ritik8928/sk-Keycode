# SK KeyCode — "Key of Success" (SK Classes)

Full-stack educational platform built for **SK Classes** using **Next.js 14 (App Router)**, **8 Express microservices**, and **MongoDB Atlas** (via shared Mongoose models in `backend/shared`).

---

## Architecture Overview

| Service / App | Port | Responsibility |
|---|---|---|
| **Frontend (Next.js 14)** | `3000` | App Router UI, `/svc/[service]/*` same-origin proxy, Edge `sk_session` middleware, Monaco Editor, jsPDF |
| `auth-service` | `4001` | OTP signup, login (Student ID/email & Admin), Google OAuth, password reset, portfolios, projects, admin CRUD |
| `notes-service` | `4002` | Courses, 20 subjects, 397+ structured chapters, search, assignments |
| `editor-service` | `4003` | Multi-language code execution (JS, Python 3, C/C++, Java, SQL) & private snippets |
| `progress-service` | `4004` | Streaks, XP, completed notes, solved challenges, verified completion certificates |
| `practice-service` | `4005` | 100 coding challenges + live JS/Python test-case evaluation |
| `contact-service` | `4006` | Contact enquiries + Brevo notifications + admin ticket queue |
| `chatbot-service` | `4007` | Streaming SSE **SK AI Mentor** powered by Groq SDK + MongoDB chat history |
| `admission-service` | `4008` | Online admission applications (`SKC-YYYY-XXXXX`), receipt tokens, admin review |

### Registration, Join Us, Enquiry, and Admin Data

- Verified signup and Google signup create student records in the MongoDB `users` collection; `createdAt` is the registration timestamp and account status (`ACTIVE`, `INACTIVE`, `SUSPENDED`) is stored on the user.
- Admin registration management comes from `GET /api/auth/admin/registrations`, which returns registered student accounts only (with search, status, and registration date filters).
- Online admission / Join Us applications (`POST /api/admission/apply`) are stored strictly in `admissionapplications` (`IN_PROCESS`, `APPROVED`, `REJECTED`) under `/api/admission/admin/list` and do not create student accounts or duplicate enquiry records.
- The public Contact Us / Enquiry form (`POST /api/enquiry`) stores enquiries strictly in `enquiries` with `PENDING`, `IN_PROGRESS`, or `RESOLVED` status and timestamped `statusHistory` under `GET /api/enquiry/admin/list` and `PATCH /api/enquiry/admin/:id/status`. Existing `contactmessages` are migrated idempotently into `enquiries` without deleting their source records.
- `GET /api/auth/admin/dashboard` returns live database-derived metrics, 12-month analytics, and recent records. Auth, Join Us, enquiry, and admin actions append persisted entries to `adminactivities`, exposed by `GET /api/auth/admin/activities`.
- All admin routes enforce verified JWT session (`jti` DB check) and `ADMIN` role middleware.

---

## Quick Start (For You & GitHub Collaborators)

### 1. Clone & Install All Dependencies (One Command)
```bash
git clone <repo-url>
cd sk-keycode
npm run setup
```
(`npm run setup` installs `backend/shared`, all 8 microservices, and `frontend`.)

### 2. Configure Environment Variables (Never Commit `.env`!)
1. Copy the root template:
   ```bash
   cp .env.example .env
   ```
   Fill in your real values in `.env`:
   - `MONGODB_URI`, `MONGODB_URI_DEV`, `MONGODB_URI_PROD`
   - `SESSION_SECRET` and `JWT_SECRET` (must match each other and `frontend/.env.local`)
   - `GROQ_API_KEY` (required for live AI responses in `chatbot-service`; without it, the chatbot uses built-in fallback replies)
   - `BREVO_API_KEY` (optional for live OTP/contact emails)
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (optional for Google OAuth)
   - `ADMIN_INITIAL_PASSWORD`
2. Copy the frontend template:
   ```bash
   cp frontend/.env.example frontend/.env.local
   ```
   Set `SESSION_SECRET` in `frontend/.env.local` to the **exact same value** as in root `.env`.
3. Do **not** copy `MONGODB_URI="mongodb://localhost:27017/..."` into individual `backend/*/.env` files — all 8 services automatically load the root `.env` via `backend/shared/db.js`.

### 3. MongoDB Atlas Network Access
If you and your collaborator share the same MongoDB Atlas cluster, make sure **both** of your public IPs are added in **MongoDB Atlas → Network Access** (or `0.0.0.0/0` for shared dev clusters).

### 4. Start Everything Locally
```bash
# Development mode (hot reload)
npm run dev

# Or production mode after building frontend
npm run build:frontend
npm start
```
Open **http://localhost:3000**.

---

## GitHub Collaboration Workflow
- **Never commit** `.env`, `frontend/.env.local`, `backend/**/.env`, or `*.sqlite` files (all ignored in `.gitignore`). Share dev secrets securely outside Git (e.g., encrypted message / password manager).
- Always create a feature branch (`git checkout -b feat/my-change`), pull `main` before starting, and open a PR instead of force-pushing `main`.
- Keep `SESSION_SECRET` and `JWT_SECRET` identical across root `.env` and `frontend/.env.local`.

---

## Docker Compose
```bash
docker compose up --build
```
