# Spark Bank — Backend API

Node.js + Express (JavaScript) API for the onboarding app. Data lives in **Supabase** (Postgres, private Storage bucket, pgvector). AI uses the **Gemini API** free tier, with a built-in mock mode so everything runs without an API key.

## Quick start

```bash
cd backend
npm install
cp .env.example .env      # then fill in the values (see below)
npm start                 # API on http://localhost:5000
```

No Supabase key yet? `npm run demo` runs the same API with an in-memory store (data is lost on restart).

Frontend: in `frontend/.env.local` set `VITE_USE_MOCK=false`, then `npm run dev` in `frontend/`. The Vite dev server forwards `/api` to this backend.

## Supabase setup (one time)

1. **Schema:** run `supabase/migrations/001_init.sql` in the Supabase dashboard (SQL Editor → New query → paste → Run). It creates the tables, row-level security, the policy search function and the private `id-documents` bucket.
2. **Keys** in `backend/.env`:
   - `SUPABASE_URL`: Project Settings → API.
   - `SUPABASE_SERVICE_ROLE_KEY`: Project Settings → API Keys → service_role / secret key. **Server only**; never put it in the frontend or in git.
   - `DATA_STORE=supabase`
3. **Demo staff account and policy rules:** `npm run seed`. It creates the staff user from `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD` (choose your own password, min. 10 characters) and loads `/policy` into the knowledge base. With `AI_MODE=gemini` it also stores embeddings for vector search.

Staff sign in at `http://localhost:5173/admin` (not linked from the customer site).

## Optional: real AI

Set `AI_MODE=gemini` and `GEMINI_API_KEY` (Google AI Studio → Get API key), then run `npm run seed` again to create embeddings. Only synthetic data may be sent to free-tier AI.

## API

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/api/health` | public | Store and AI mode |
| POST | `/api/assistant/chat` | public | Onboarding assistant (RAG): account suggestion, rule-built checklist, policy citations |
| POST | `/api/help/chat` | public | Help answers from policy |
| POST | `/api/applications` | public | Start an application → `{ id, token }` |
| POST | `/api/applications/:id/documents` | draft token | Upload ID photo (multipart `image` + `form`) → `{ route, title, body }` only |
| POST | `/api/applications/:id/selfie` | draft token | Upload the live selfie (multipart `image`) → quick AI face check → stored privately for the staff face comparison |
| POST | `/api/applications/:id/submit` | draft token | Validate and submit; flagged IDs create a staff review task |
| GET | `/api/applications/:id` | public | Status only, no personal data |
| POST | `/api/tickets` | public | Raise a help ticket |
| POST | `/api/admin/login` | public | Staff sign-in → JWT (8 h) |
| GET | `/api/admin/reviews` | staff JWT | All submitted cases with photo link, scores (image quality, document type, suspicion), AI summary, audit |
| GET | `/api/admin/reviews/:id` | staff JWT | One case |
| POST | `/api/admin/reviews/:id/decision` | staff JWT | `approved` / `correction` / `rejected` (+ reason, note) |
| DELETE | `/api/admin/reviews/:id/decision` | staff JWT | Undo a decision |

The draft token is sent as the `X-Application-Token` header. Only its SHA-256 hash is stored.

## How an ID photo is processed

```
upload → content check (real JPG/PNG/WEBP, ≥ 200×120, ≤ 5 MB)
       → image quality score 0-100 (sharp, deterministic)
       → score < 40: RETAKE (photo not sent to AI, not stored)
       → AI reads the card (Gemini vision; image only, no typed customer details)
       → rules compare it with the form (name incl. initials, DOB, PAN, document type, suspicion)
       → VERIFIED, or REVIEW (a staff "query" is created on submit)
       → photo re-encoded (EXIF/GPS stripped) and stored in the private bucket
```

If the AI fails, times out or returns invalid JSON, the case goes to **staff review**. The AI never approves or rejects anyone.

## Implemented vs simulated

| Part | Status |
|---|---|
| API, validation, staff JWT login, review queue, decisions, undo, audit log, tickets | Implemented |
| Supabase tables, RLS, private photo storage with 10-minute signed links | Implemented |
| Image quality score | Implemented (real) |
| Policy retrieval (RAG) | Implemented: pgvector with Gemini embeddings, keyword search fallback |
| AI document reading and assistant replies | Implemented with Gemini; **simulated** when `AI_MODE=mock` |
| Selfie upload, AI face check (one clear face), private storage | Implemented |
| Face match with the ID photo | Done by staff side by side in the admin panel (the AI never decides) |
| Email notifications | Not implemented (status is shown in the app) |

## Security

- Service-role key only on the server; every table has RLS enabled with no public policies.
- `helmet` headers, CORS limited to the frontend origin, JSON body limit, rate limits on chat, uploads, tickets and login.
- zod validation for every request body and every AI response.
- Staff passwords hashed with bcrypt; login errors don't reveal whether a username exists.
- Customers never see scores or the reason a case was flagged. The public status lookup returns no personal data.
- Uploaded images are kept in memory only, re-encoded before storage, and unreadable photos are not stored.
- Request logs contain method, path, status and timing only (no bodies).

## Tests

```bash
npm test
```

33 tests (Vitest + Supertest) on the in-memory store with mock AI, so they never touch Supabase or Gemini. They cover the happy path and failure cases: unreadable, blurry, name-initials and edited IDs; missing and wrong draft tokens; non-image and oversized uploads; under-18 and bad PAN; double submission; correction and resubmission; staff auth; decide and undo; prompt injection in chat and written on an ID.

## Known limitations

- Rates on the account cards are placeholders.
- No email sending; customers check status in the app.
- Free-tier AI has rate limits; at scale, uploads should go through a job queue.
- Customers can continue a correction only on the device they applied from (the draft token is stored in that browser).
