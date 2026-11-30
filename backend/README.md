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
   - Optional: `GEMINI_API_KEY`, `UPLOAD_LIMIT`
3. **Run:** `npm run dev`

## Scripts

| Command      | Description                    |
|-------------|--------------------------------|
| `npm run dev`  | Start with nodemon             |
| `npm start`    | Production start               |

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
- `PATCH /users` – change role, access, alumni editing, pledge class, graduation or class year for several people (ids, and role, isActive, alumniEditor, pledgeClass, graduation or standing). Switching someone to pledge gives them the current PC if they have none.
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

The chapter Gmail app password (`GMAIL_APP_PASSWORD`) is never committed; ask a lead.
