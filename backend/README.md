# Resume Database Backend

Express API for the Resume Database: auth with pledge, brother and admin roles, resume CRUD, and PDF storage in MongoDB GridFS.

## Tech stack

- Node.js, Express
- MongoDB (Mongoose) + GridFS for PDFs
- JWT auth (admin and member)
- Multer for uploads
- Optional: Google Gemini for resume parsing

## Prerequisites

- Node.js 18+
- MongoDB (Atlas or local)

## Setup

See the **root [SETUP.md](../SETUP.md)** for full instructions. Summary:

1. **Install:** `npm install`
2. **Env:** Create **`backend/.env`** with at least:
   - `MONGODB_URI` – connection string (from lead or your Atlas)
   - `JWT_SECRET` – shared team secret (from lead)
   - Optional: `GEMINI_API_KEY`, `UPLOAD_LIMIT`, `ANTHROPIC_API_KEY` (1:1 summaries), `FEEDBACK_SUMMARY_MODEL`
3. **Run:** `npm run dev`

## Scripts

| Command      | Description                    |
|-------------|--------------------------------|
| `npm run dev`  | Start with nodemon             |
| `npm start`    | Production start               |
| `npm run feedback:summarize` | Write AI summaries for the last closed 1:1 week (`-- --week=<id>` for another week). Run weekly, e.g. from a cron job after the Thursday deadline. |

## API (base path `/api`)

### Auth

- `POST /auth/register/start` – email a sign-up code to an email on the roster (email). Same response whether or not it's on the roster.
- `POST /auth/register/finish` – create the account (email, code, password)
- `POST /auth/password/start` – email a password reset code (email)
- `POST /auth/password/finish` – set a new password and sign out other sessions (email, code, password)
- `POST /auth/login` – sign in (email, password)
- `GET /auth/me` – current user and role

### Alumni

- `GET /alumni` – directory with search, filters and facets. Editors can pass `view=archived`.
- `GET /alumni/export` – CSV of every non-archived alum (editors)
- `POST /alumni` – add an alum (editors)
- `GET /alumni/:id` – full record for editing (editors)
- `PUT /alumni/:id` – save an alum; send the `updatedAt` you loaded to catch conflicting edits (editors)
- `POST /alumni/:id/archive`, `POST /alumni/:id/restore` (editors)
- `GET /alumni/:id/history` – change log (editors)

- `GET /alumni/links`, `POST /alumni/links` (label, days), `POST /alumni/links/:id/revoke` – update links for alumni (editors). Creating a link returns its code once.
- `GET /alumni/submissions?status=pending|approved|rejected` – update form responses with suggested matches (editors)
- `POST /alumni/submissions/:id/approve` (alumId or "new", fields) and `POST /alumni/submissions/:id/reject` (editors)

Editors are admins plus anyone with the alumni editor permission.

### Public (no sign-in, rate limited)

- `POST /public/alumni-update/check` – is this link code valid (token)
- `POST /public/alumni-update` – send an update (token plus the alum fields, message). Goes to the review queue.

### People (admins only)

- `GET /users` – everyone on the roster
- `POST /users` – add one person (firstName, lastName, email, role, and optionally pledgeClass and standing)
- `POST /users/import` – read a pasted or uploaded roster (text, role, dryRun). Optional `PC`/`Pledge Class` and `Standing`/`Year` columns. With `dryRun: true` nothing is saved.
- `PATCH /users` – change role, access, alumni editing, pledge ed access (`pledgeEd`), pledge class, graduation or class year for several people (ids, and role, isActive, alumniEditor, pledgeClass, graduation or standing). Switching someone to pledge gives them the current PC if they have none.
- `GET /users/crossover` – active pledges, with the current (or largest) PC preselected
- `POST /users/crossover` – make the given pledges brothers (ids). Anyone no longer an active pledge is skipped.
- `GET /users/graduate` – active brothers and admins with their graduation and class year, what carries over to the alumni record, and any matching alumni record. Those finishing by the end of this semester are preselected. Also returns `standing`: whether it's spring, whether class years were already advanced this year, and how many members would move up.
- `POST /users/graduate` – graduate the given people (ids, emailLinks, advanceStanding). Each one gets an alumni record (created, or blanks filled on a match), then their account, resume, photo and codes are deleted. One failure doesn't stop the rest. Starts an update round for the group and, when emailLinks isn't false and Gmail and `APP_URL` are set, emails each graduate their personal link. In spring, unless advanceStanding is false, it also moves every remaining active member up one class year (Freshman → Sophomore → Junior → Senior), at most once per spring, tracked by a `standingAdvancedFor` setting. Sending an empty ids list with advanceStanding true only advances class years. Returns per-person results, the round, its one-time links and the standing outcome.
- `POST /users/:id/resume` – upload or replace that person's resume (multipart `file`, PDF). Works before they sign up.
- `DELETE /users/:id/resume` – remove that person's resume and its file

### Resumes

- `GET /resumes/search` – search with query params. `group=brothers` (default) or `group=pledges`. Brothers are resumes owned by active brothers and admins who haven't hidden theirs, plus unlinked older resumes whose class hasn't graduated; pledges are resumes owned by active pledges. Filters: `major`, `company`, `graduationYear`, `pledgeClass` (labels like `Fall '25`)
- `GET /resumes/filters` – filter options
- `GET /resumes/:id` – resume metadata
- `GET /resumes/:id/file` – stream PDF (GridFS)
- `PUT /resumes/:id` – update (admin)
- `DELETE /resumes/:id` – soft delete (admin)

Members upload their own resume through `/profile/resume`; there is no bulk upload route. `PUT /profile` also takes `standing` (`Freshman|Sophomore|Junior|Senior` or `null`) and `graduation` (undergraduate semester, `Spring|Fall` plus year, from last year to six years out, or `null`), which updates the resume's year to match. A pledge class sent there is refused; admins set it.

### 1:1 feedback (`/feedback`)

Brothers (and admins) log 1:1s with pledges; pledges see their own progress; pledge eds (admins plus anyone with `pledgeEd`) run the semester plan and see totals. An individual 1:1's ratings, notes and brother are only ever returned to the brother who wrote it.

- Everyone signed in: `GET /feedback/rubric` – sections, metrics and the 1–5 rubric text.
- Brothers:
  - `GET /feedback/pledges` – active pledges for the picker.
  - `GET /feedback/week` – the week a 1:1 logged now counts toward, or null.
  - `POST /feedback` – log a 1:1 (`pledgeId`, `type` networking|brotherhood, `onTime`, `longEnough`, `mode` in_person|virtual; networking adds `ratings`, `notes` {email, content, delivery} of 10–4000 characters, `resumeReviewed`, `coldCall`; brotherhood adds `emailAppropriate` yes|no; optional `additional`). It counts toward the first week whose deadline hasn't passed. One per brother, pledge, type and week. Virtual 1:1s wait for pledge ed approval.
  - `GET /feedback/mine` – your 1:1s this semester. `PUT /feedback/:id` and `DELETE /feedback/:id` work until that week's deadline; the type and pledge can't change.
- Pledges: `GET /feedback/me` – one entry per week: progress (required, counted incl. carried-in, pending, status met|behind|open|upcoming|excused), the brothers who logged a 1:1 with them that week, and, only once the week's deadline has passed, section scores with a per-metric breakdown (null under 3 rated 1:1s) and that week's summary. Plus a per-section `trend` across closed weeks. Current and future weeks never carry scores.
- Everyone signed in: `GET /feedback/met` – ids only. Brothers get the pledges they've logged a 1:1 with this semester; pledges get the brothers who logged one with them. Rejected virtual 1:1s don't count.
- Pledge eds:
  - `GET|POST /feedback/terms`, `PUT /feedback/terms/:id` (carryOver, deadlineWeekday, deadlineTime, timezone), `POST /feedback/terms/:id/activate`. The first semester created is active.
  - `GET /feedback/weeks?term=`, `POST /feedback/weeks` – one week at a time (label, chapterDate `YYYY-MM-DD`, optional deadline ISO, quota {networking, brotherhood, alumni} required, note). There is no semester default: every week carries its own requirement. Deadlines default to the semester's deadline day and time on or before each chapter date, in its time zone. `PUT|DELETE /feedback/weeks/:id` (a week with 1:1s can't be deleted).
  - `PUT /feedback/adjustments` – set one pledge's quota for one week (weekId, pledgeId, quota, note); all zeros excuses the week, `quota: null` removes it.
  - `GET /feedback/dashboard`, `GET /feedback/pledges/:id` – totals per pledge and week, the last finalized week's section scores (`latest`), latest summary, and 1:1 counts per brother. The pledge view adds late/short/virtual rates.
  - `GET /feedback/virtual`, `POST /feedback/virtual/:id` (approve) – pending virtual 1:1s (who, when and type only).
  - `GET|POST /feedback/alumni`, `DELETE /feedback/alumni/:id` – log alumni 1:1s by hand (pledgeId, alumName, optional date and note).
  - `GET /feedback/summaries?weekId=`, `POST /feedback/summaries/run` (weekId, default the last closed week) – AI summaries per pledge with at least 3 1:1s carrying notes. Notes are sent without names; without `ANTHROPIC_API_KEY` every pledge is skipped with a reason.
- Crossing pledges over (`POST /users/crossover`) moves their 1:1s and summaries into archive collections no endpoint reads, and deletes their quota adjustments, so every pledge–brother link disappears from the app. Archived records expire 365 days later (TTL index).
- `GET /dashboard` – the signed-in home page in one request, with only the cards the user's roles allow (pledge, brother, pledge ed, alumni editor, admin).

#### Setting up a semester locally

With the backend running and a pledge ed token in `$TOKEN`:

```bash
API=http://localhost:5000/api/feedback
curl -X POST $API/terms -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"term":"Fall","year":2026,"carryOver":true}'
curl -X POST $API/weeks -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"label":"Chapter 3","chapterDate":"2026-10-08","quota":{"networking":3,"brotherhood":2,"alumni":0}}'
```

To make a week open right now for testing, add one with an explicit deadline a few days out: `{"label":"Test week","chapterDate":"2026-12-03","deadline":"2026-12-03T17:00:00Z","quota":{"networking":3,"brotherhood":2,"alumni":0}}`.

The chapter Gmail app password (`GMAIL_APP_PASSWORD`) is never committed; ask a lead.
