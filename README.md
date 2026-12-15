# Master English (Mastere) — The Academic Editorial

> **Live Production:** [https://mastere.click](https://mastere.click)

An independent EdTech web platform designed as a calm academic newsroom, helping Vietnamese IELTS & VSTEP learners move beyond passive rote memorization to nuanced academic vocabulary, structured writing & speaking production, free-form Vietnamese–English editorial translation, and disciplined deep-focus study tracking.

---

## Key Features

- **60-Day IELTS / VSTEP Editorial Challenge (3D Bookshelf)**: Interactive 60-issue curriculum with vocabulary, reading/listening, Writing Task 2 AI Examiner, and VSTEP/IELTS Speaking AI Examiner.
- **Translation Desk & Physics PencilPaper**: 50+ bilingual editorial articles with tactile ruled-paper writing physics, phrase highlighting, and real-time Gemini AI editorial grading.
- **Academic Lexicon & Quy Chuẩn Hành Văn (#1–#101)**: 5,000+ academic vocabulary entries (lazy-loaded), IPA phonetics, context-aware AI collocation translations, and active sentence production verification.
- **Interactive Practice Modes**: Speed Quiz, Collocations & Prepositions, Tricky Distinctions, Interactive Node Matching, SRS Flashcards Dossier, and Red-Pen Errata Mistake Bank.
- **Giáo Sư Mèo AI Tutor (RAG + Function Calling)**: Context-aware academic advisor integrated across all 13 newsroom sections with human-in-the-loop confirmation for state mutations.
- **Local-First + 2-Way Supabase Cloud Sync**: Works offline via `localStorage` and synchronizes non-destructively across 12 RLS-protected Postgres tables when signed in.

---

## Tech Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, Motion, Recharts |
| **Serverless API** | Vercel Functions (`api/*.ts`) + Express local dev server (`server.ts`) sharing `lib/server/` |
| **AI Engine** | Google Gemini API (`gemini-4-hydrogen`) via `@google/genai` (strictly server-side) |
| **Database & Auth** | Supabase Postgres 17 (12 tables with initplan-optimized RLS, Storage buckets, Auth) |
| **Observability** | `@vercel/functions` Custom Metrics (`ai.request.*`, `tts.request.*`) & GitHub Actions CI |

### Serverless API Routes (`api/`)

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Service readiness status for Gemini (`gemini-4-hydrogen`) & TTS |
| `/api/ai-harness` | `POST` | Giáo Sư Mèo AI Tutor (RAG + tool calling) & Translation Desk JSON review |
| `/api/evaluate-essay` | `POST` | IELTS Writing Task 2 4-criteria AI Examiner |
| `/api/evaluate-speaking` | `POST` | IELTS / VSTEP Speaking Part 1–3 AI Examiner |
| `/api/evaluate-structure-draft` | `POST` | Quy Chuẩn Hành Văn (#1–#101) sentence verifier with deterministic fallback |
| `/api/translate-collocations` | `POST` | Batch context-aware Vietnamese collocation translator |
| `/api/broadsheet-edition` | `POST` | Personalized front-page newspaper headlines & quotes for Weekly Broadsheet PNG export |
| `/api/word-constellation` | `POST` | AI lexical constellation expander for the Vintage Cartography Word-Web map |
| `/api/tts` & `/api/tts/status` | `POST` / `GET` | ElevenLabs pronunciation proxy with resilient audio fallback |

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Fill in GEMINI_API_KEY, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY

# 3. Start local dev server (Express API + Vite HMR)
npm run dev

# 4. Typecheck & production build
npm run lint
npm run build
```

## Database Setup

Run [supabase/schema.sql](./supabase/schema.sql) in the Supabase SQL Editor. The script is fully idempotent and provisions all 12 tables, `updated_at` triggers, `on_auth_user_created` profile provisioning, optimized RLS policies, indexes, and storage policies.

---

## Author

Built by **Nguyễn Trọng Thái** — Hanoi University (HANU).
