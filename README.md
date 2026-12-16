# SK KeyCode — "Key of Success" (SK Classes)

A complete, production-grade, full-stack educational platform built for **SK Classes** using **Next.js 14 (App Router)** and **8 independent Express microservices** (7 Prisma + SQLite databases and 1 MongoDB + Groq AI chatbot service).

---

## Architecture Overview

| Service / App | Port | Database | Responsibility |
|---|---|---|---|
| **Frontend (Next.js 14)** | `3000` | — | 14 routes, each with dedicated `page.module.css`, Monaco Editor, jsPDF, Recharts, Framer Motion |
| `auth-service` | `4001` | `auth.sqlite` | JWT registration, login, profile management |
| `notes-service` | `4002` | `notes.sqlite` | 8 subjects & 56+ seeded programming/DSA/SQL note topics |
| `editor-service` | `4003` | `editor.sqlite` | Multi-language code execution & saved snippets |
| `progress-service` | `4004` | `progress.sqlite` | Streaks, XP, completed notes, solved problems, activity log |
| `practice-service` | `4005` | `practice.sqlite` | 16 seeded DSA problems + live JS test-case evaluator |
| `contact-service` | `4006` | `contact.sqlite` | Contact form submissions & admin message queue |
| `chatbot-service` | `4007` | MongoDB (`skchat`) | Streaming Groq `llama-3.3-70b-versatile` AI Mentor (with graceful fallback) |
| `admission-service` | `4008` | `admission.sqlite` | Online admission applications & `SKC-YYYY-XXXXX` ID generator |

---

## Key Features

1. **Floating WhatsApp Enquiry Button (`components/EnquiryButton`)**
   - Fixed at bottom-left on all pages with pulse animation and pre-filled WhatsApp message.
   - Configurable via `NEXT_PUBLIC_WHATSAPP_NUMBER`.

2. **New Admission Flow & Black & White PDF Acknowledgment**
   - Multi-step (3-step) form at `/admission` validated with `react-hook-form` + `zod` and persisted via Zustand.
   - Submits to `admission-service` (`POST /api/admission/apply`) generating a unique `SKC-YYYY-XXXXX` Application ID.
   - Redirects to `/admission/success` with animated checkmark, confetti, bilingual status message, live B&W A4 preview, and client-side `jsPDF` download (`SK-Classes-Admission-{applicationId}.pdf`).

3. **Context-Aware AI Chatbot (`ChatWidget` + `/chatbot`)**
   - Streaming SSE responses powered by Groq SDK + MongoDB session persistence.
   - Floating bottom-right widget on every page (full-screen modal on mobile) plus dedicated `/chatbot` page.

4. **56+ Note Topics, Monaco Editor & 16 DSA Practice Challenges**
   - `/notes`, `/notes/[subject]`, `/notes/[subject]/[topic]` with Shiki syntax highlighting and XP tracking.
   - `/editor` with Monaco Editor and snippet saving.
   - `/practice` with automated test-case verification.

---

## Quick Start (Local Development)

### 1. Configure Environment Variables
Copy `.env.example` values into `frontend/.env.local` and `backend/chatbot-service/.env` (add your `GROQ_API_KEY` if available).

### 2. Install & Initialize Backend Databases
For each service in `backend/*`:
```bash
cd backend/<service-name>
npm install
```
For the 7 SQLite services (`auth`, `notes`, `editor`, `progress`, `practice`, `contact`, `admission`):
```bash
npx prisma generate
npx prisma db push
```
Seed notes and practice problems:
```bash
cd backend/notes-service && npm run seed
cd backend/practice-service && npm run seed
```

### 3. Install Frontend Dependencies
```bash
cd frontend
npm install
```

### 4. Start Everything
Run all 8 services + Next.js frontend with:
```bash
node start-all.js
```
Open **http://localhost:3000**.

---

## Docker Compose (Production)
```bash
docker compose up --build
```
