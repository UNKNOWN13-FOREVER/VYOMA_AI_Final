<<<<<<< HEAD
# VYOMA AI — Voice-First Multilingual AI Learning Companion

**Organization:** Agentic Minds  
**Tagline:** *SPEAK. EXPLORE. UNDERSTAND.*

VYOMA AI is a full-stack, voice-first multilingual AI learning platform designed to eliminate language and comprehension barriers for students across **English, Hindi (हिन्दी), Gujarati (ગુજરાતી), Bengali (বাংলা), Tamil (தமிழ்), and Telugu (తెలుగు)**.

---

## Key Capabilities

- **Voice-First AI Agent (`/voice`):** Dedicated full-screen conversational studio featuring the reactive **VYOMA Energy Orb**, a 7-state voice machine (`IDLE`, `LISTENING`, `TRANSCRIBING`, `THINKING`, `SPEAKING`, `INTERRUPTED`, `ERROR`), interruption handling, browser Web Speech STT/TTS adapters with replaceable provider interfaces, and seamless handoff to text chat.
- **5 Specialized AI Tutoring Modes (`/chat`):**
  1. `EXPLAIN` — Foundations, real-life analogies, key terminology, applications, and revision points
  2. `STEP_BY_STEP` — Problem breakdown, given data, formulas, calculations, and common mistakes
  3. `STUDY_NOTES` — Structured Markdown + KaTeX notes with tables, diagrams, and memory tricks
  4. `PRACTICE` — Interactive drills and problem solving
  5. `EXAM_PREP` — Formula sheets, revision plans, and weak-topic guidance
- **Personal PDF Workspace (`/workspace`):** Drag-and-drop PDF upload with PyMuPDF (`pymupdf`) text extraction, scanned/empty/corrupted PDF detection (honestly flagged without false OCR claims), search, and document-grounded Q&A.
- **Subjects & Topics (`/subjects`):** Organize subjects, syllabus topics, mastery levels, and jump directly into Explain or Practice mode.
- **Study Notes (`/notes`):** AI-generated and manually editable Markdown + KaTeX study notes organized by subject and language.
- **Practice Arena (`/practice`):** Adaptive MCQs, numericals, and short-answer quizzes with instant grading, explanations, attempt history, and **Voice Practice** (spoken questions + spoken answers).
- **Learning Progress (`/progress`):** Real-data analytics computed from PostgreSQL/SQLAlchemy records — 7-day activity chart, subject mastery breakdown, weak-topic revision suggestions, and recent timeline.
- **Chat History (`/history`):** Search, filter by channel (`chat`/`voice`/`mixed`), rename, delete, and resume conversations across voice or text.
- **Authentication & Security:** JWT access/refresh tokens, bcrypt password hashing, per-user resource isolation, password reset recovery flow, and configurable rate limiting.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, Zustand, React Router, React Markdown, Remark GFM/Math, Rehype KaTeX & Highlight.js, Lucide Icons
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy (async), Alembic, PyJWT, bcrypt, PyMuPDF (`pymupdf`), HTTPX
- **AI Provider:** OpenRouter (OpenAI-compatible `/chat/completions` with streaming SSE, model selection, retry & rate-limit handling)
- **Database:** PostgreSQL 16 (production / Docker) & SQLite async (`aiosqlite` for automated tests)

---

## Project Structure

```text
VYOMA_AI/
├── frontend/
│   ├── src/
│   │   ├── components/     # Design system, layout shell, VyomaOrb, MarkdownRenderer
│   │   ├── hooks/          # useVoiceAgent hook
│   │   ├── pages/          # Dashboard, VoiceTutor, Chat, Workspace, Subjects, Notes, Practice, Progress, History, Settings, Auth
│   │   ├── services/       # API client + modular voice STT/TTS adapters
│   │   ├── store/          # Zustand auth, voice & toast stores
│   │   ├── test/           # Vitest component, routing & state machine tests
│   │   └── utils/          # Constants, helpers
│   ├── Dockerfile
│   └── nginx.conf
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (/api/auth, /api/ai, /api/voice, /api/practice, ...)
│   │   ├── core/           # Config, async DB, security, logging
│   │   ├── middleware/     # Rate limiting
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic v2 schemas
│   │   └── services/       # OpenRouter AI service, prompts, PyMuPDF extractor, practice grader
│   ├── migrations/         # Alembic migrations
│   ├── tests/              # Pytest API, auth isolation, PDF & AI error tests
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Environment Configuration

Copy `.env.example` to `.env` in `VYOMA_AI/` and set at minimum:

```env
SECRET_KEY=<strong-random-secret>
OPENROUTER_API_KEY=<your-openrouter-api-key>
```

If `OPENROUTER_API_KEY` is omitted, the app still runs and surfaces a clear configuration message whenever an AI turn is attempted (no fake AI responses are generated).

---

## Running Locally (Development)

### 1. Backend (FastAPI + Alembic)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

API docs are available at `http://localhost:8000/api/docs` and health check at `http://localhost:8000/api/health`.

### 2. Frontend (Vite + React)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api` requests to `http://localhost:8000`).

---

## Running with Docker Compose (Production)

```bash
cp .env.example .env
# Edit .env with your SECRET_KEY and OPENROUTER_API_KEY
docker compose up --build -d
```

- **Frontend (Nginx):** `http://localhost:3000`
- **Backend (FastAPI):** `http://localhost:8000`
- **PostgreSQL:** `localhost:5432` (persisted via `vyoma_postgres_data` volume)

---

## Testing & Verification

### Backend Tests

```bash
cd backend
pytest -v
```

### Frontend Tests & Production Build

```bash
cd frontend
npm test
npm run build
```
=======
# VYOMA_AI_Final
Multilingual Voice-First AI Learning Companion
>>>>>>> origin/main
