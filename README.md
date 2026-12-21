# AI Study Buddy

A full-stack, security-hardened **AI learning assistant** built with the **MERN stack**, **lightweight BM25 RAG**, and a **multi-provider AI fallback router (Google Gemini + Groq)** designed to run on a **\$0/month** free-tier infrastructure.

## Live Demo

- **Web App (Vercel):** *(Add your live Vercel URL after deploying)*
- **API Health Check (Render):** *(Add your live Render URL after deploying)*
- **Repository:** [github.com/rohankd1504/AI-Study-Buddy](https://github.com/rohankd1504/AI-Study-Buddy)

## Screenshots

| Light Mode Dashboard & Quiz | Dark Mode & Mobile Layout |
|---|---|
| ![Light Mode Dashboard](docs/screenshots/dashboard-light.png) | ![Dark Mode Dashboard](docs/screenshots/dashboard-dark.png) |

| PDF Upload & Citations | Login / Register |
|---|---|
| ![PDF Upload and RAG Citations](docs/screenshots/rag-citations.png) | ![Login Screen](docs/screenshots/login.png) |

> Add your fresh deployed screenshots to `docs/screenshots/` using the filenames above (or update the paths).

## Features

- **Document-Aware Chat (RAG)** — Upload PDFs, extract and chunk text with overlap, index chunks in MongoDB, and retrieve only the top relevant excerpts using pure-JavaScript **BM25 ranking** (`k1 = 1.5`, `b = 0.75`) with exact-phrase boost and broad-query representative sampling.
- **Source Citations** — Instructs the AI to cite supplied chunks as `[filename, chunk number]` and avoid fabricating references when no matching notes are retrieved.
- **Multi-Provider AI Fallback** — Primary **Google Gemini** (`@google/genai`) with automatic failover to **Groq** (`openai/gpt-oss-20b` / `openai/gpt-oss-120b`) on `429`/`503`/network/timeout errors, including exponential backoff with jitter, `Retry-After` handling, and per-provider cooldowns.
- **Conversational Memory** — Includes recent chronological text turns per chat while isolating file messages and user accounts.
- **Rich Markdown & Math Rendering** — GitHub-flavored Markdown tables, fenced code blocks, and KaTeX equations.
- **Responsive UI & Dark Mode** — Mobile slide-over drawer, tablet/desktop layouts, live chat search, and persistent light/dark theme toggle.
- **Security Hardening**:
  - JWT authentication with `bcryptjs` password hashing & strong signup validation
  - Strict chat, message, file, and chunk ownership checks (IDOR protection)
  - Magic-byte file-header verification + MIME/extension allowlist + 10 MB upload cap
  - `helmet` security headers, restricted CORS (`FRONTEND_ORIGIN`), `1mb` JSON limit, `trust proxy`
  - Configurable in-memory rate limiting for login, register, and AI messages
  - Duplicate in-flight message guard (`409 Conflict`) & sanitized error responses

## Student Workflows

1. **Upload Lecture Notes & Ask Questions**
   - Upload a syllabus or chapter PDF (e.g. `Unit-4.pdf`).
   - Ask *"What is this paper about?"* or *"Explain CUDA thread indexing"* → retrieves relevant chunks and answers with `[Unit-4.pdf, chunk N]` citations.
2. **Instant Exam Prep & Practice Quizzes**
   - Ask *"Make me a 10-question MCQ quiz on Unit 4"* → generates formatted multiple-choice questions grounded in the uploaded notes.
3. **Step-by-Step Math & Programming Help**
   - Ask formula derivations or algorithm questions → renders clean KaTeX equations, Markdown comparison tables, fenced code blocks, and time/space complexity.
4. **Multi-Chat Organization & Cleanup**
   - Create separate chats per subject, search chat history in real time, rename chats, or delete a chat to permanently remove its disk PDF, `File`, `Message`, and `DocumentChunk` records from MongoDB.

## Architecture

```mermaid
flowchart LR
    U["Student (Browser / Mobile)"] --> FE["React + Vite + Tailwind (Vercel)"]
    FE --> API["Express API + Helmet + Rate Limit (Render)"]
    API --> DB[("MongoDB Atlas M0")]
    API --> RAG["BM25 Retrieval Service"]
    RAG --> DB
    API --> Router["AI Router (Retries + Cooldowns)"]
    Router --> G["Google Gemini API"]
    Router --> Q["Groq API (Fallback)"]
```

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, React Router 7, `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`
- **Backend:** Node.js, Express 5, Mongoose 9, Multer 2, `pdf-parse`, `helmet`, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`
- **Database:** MongoDB Atlas (M0 Free Tier)
- **AI Providers:** Google Gemini (`@google/genai`) + Groq OpenAI-compatible Chat Completions API

## Project Structure

```text
AI-Study-Buddy/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Navbar, Sidebar, ChatWindow, ChatInput, ProtectedRoute
│   │   ├── context/         # AuthContext, ChatContext, ThemeContext
│   │   ├── pages/           # Login, Register, Dashboard
│   │   └── services/api.js  # Env-driven API client (VITE_API_URL)
│   ├── .env.example
│   └── vercel.json          # SPA routing rewrites for Vercel
├── server/                  # Express + MongoDB backend
│   ├── config/              # DB connection & startup env validation
│   ├── controllers/         # Auth, chat, message, upload controllers
│   ├── middleware/          # Auth, rate limiter, upload limits
│   ├── models/              # User, Chat, Message, File, DocumentChunk
│   ├── routes/              # REST API routes
│   ├── scripts/             # Idempotent chunk backfill CLI (--dry-run / --execute)
│   ├── services/
│   │   ├── ai/              # Prompt builder, router, Gemini & Groq providers
│   │   ├── aiService.js
│   │   └── retrievalService.js
│   ├── utils/               # PDF parser, text chunker, magic-byte validator
│   ├── validators/          # Input validators
│   └── .env.example
└── render.yaml              # Render web service blueprint
```

## Local Setup

### 1. Backend
```bash
cd server
npm install
cp .env.example .env   # Fill in your MongoDB URI, JWT_SECRET, GEMINI_API_KEY, GROQ_API_KEY
npm run dev
```

### 2. Frontend
```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:5001/api
npm run dev
```

### Optional: Backfill Chunks for Legacy PDFs
```bash
cd server
node scripts/backfillChunks.js --dry-run
node scripts/backfillChunks.js --execute
```

## Deployment (\$0/month Free Tier)

1. **Database (MongoDB Atlas M0):** Create a free cluster, allow network access, and copy your `mongodb+srv://...` connection string.
2. **Backend (Render):**
   - Connect this GitHub repo → **New → Web Service** (Root Directory: `server`, Build: `npm install`, Start: `npm start`).
   - Add environment variables: `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `FRONTEND_ORIGIN`.
3. **Frontend (Vercel):**
   - Import this GitHub repo → Root Directory: `client`.
   - Add environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
   - Deploy, then update `FRONTEND_ORIGIN` on Render to your live Vercel URL.

## Environment Variables

| Location | Variable | Purpose |
|---|---|---|
| `server/.env` | `MONGODB_URI` | MongoDB connection string |
| `server/.env` | `JWT_SECRET` | Secret for signing JWTs |
| `server/.env` | `GEMINI_API_KEY` | Primary AI provider key |
| `server/.env` | `GEMINI_MODEL` | Optional comma-separated Gemini model list |
| `server/.env` | `GROQ_API_KEY` | Secondary fallback AI provider key |
| `server/.env` | `GROQ_MODEL` | Optional comma-separated Groq model list |
| `server/.env` | `AI_REQUEST_TIMEOUT_MS` | Per-request timeout (default `25000`) |
| `server/.env` | `FRONTEND_ORIGIN` | Allowed CORS origin(s) |
| `client/.env` | `VITE_API_URL` | Backend API base URL ending in `/api` |
