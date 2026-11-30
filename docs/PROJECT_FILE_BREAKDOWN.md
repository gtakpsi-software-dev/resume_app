# Project File Breakdown

Overview of all source files in the resume app (excluding `node_modules` and `.next` build output).

---

## Root

| File | Purpose |
|------|--------|
| `package.json` | Frontend (Next.js) dependencies and scripts: `dev`, `build`, `start`, `lint` |
| `package-lock.json` | Lockfile for frontend dependencies |
| `.env.local` | Frontend env: `NEXT_PUBLIC_BACKEND_URL` (API base URL) |
| `.gitignore` | Ignore rules (node_modules, .env, .next, etc.) |
| `jsconfig.json` | JS path aliases (e.g. `@/` → `src/`) |
| `tailwind.config.js` | Tailwind CSS config |
| `README.md` | Project readme |

---

## Frontend (`src/`)

### App router pages (`src/app/`)

| File | Purpose |
|------|--------|
| `layout.js` | Root layout: fonts, `AuthProvider`, `Header`, main content |
| `page.js` | Home page |
| `globals.css` | Global styles |
| `brothers/page.js`, `pledges/page.js` | Resume book, split by the owner's role (`components/resume/ResumeDirectory.js`) |
| `profile/page.js` | Member profile: upload, replace or remove your own resume and edit its details |
| `admin/people/page.js` | Admin roster: roles, access, roster import, and each person's resume |
| `alumni/updates/page.js` | Alumni editors: shared and personal update links and the review queue |
| `alumni-update/page.js` | Public alumni update form, reached only through a link code |
| `auth/login/page.js` | Sign in for everyone (email/password → backend JWT) |
| `auth/register/page.js` | Sign-up for roster emails: email, then emailed code + password |
| `auth/forgot-password/page.js` | Password reset with an emailed code |
| `search/page.js` | Redirects old search links to `/brothers` |

### Components (`src/components/`)

| File | Purpose |
|------|--------|
| `ProtectedRoute.js` | Wraps signed-in pages; `role` sets the minimum role and shows a locked message below it |
| `resume/PdfViewer.js` | Renders PDF from signed URL |
| `resume/ResumeCard.js` | Single resume card in search results |
| `resume/ResumeOwner.js` | Admin control on a resume for linking it to a member |
| `profile/ProfileForm.js`, `profile/ResumeDropzone.js` | Profile details form and single-PDF upload |
| `ui/Header.js` | Nav: logo, links by role, sign in/out |
| `ui/AdminWrapper.js` | `ProtectedRoute` with `role="admin"` |
| `people/*` | People page list, roster import, add-person form, PC / graduation / class year pickers, crossover and graduate windows |
| `alumni/AlumniFields.js` | Alumni form fields shared by the editor and the public update form |
| `alumni/AlumniEditor.js`, `alumni/AlumniHistory.js` | Alumni edit form and change log for editors |
| `alumni/UpdateLinks.js`, `alumni/UpdateRounds.js`, `alumni/SubmissionCard.js` | Shared links, personal links, and the review card on Alumni → Updates |

### Lib (`src/lib/`)

| File | Purpose |
|------|--------|
| `api.js` | Axios instance + interceptors; `authAPI`, `resumeAPI`, `companyAPI`, `keywordAPI` |
| `AuthContext.js` | Auth for every role: sign in/up/out, JWT in localStorage, `useAuth`, `hasRole` |
| `utils.js` | Shared frontend helpers |

### Middleware

| File | Purpose |
|------|--------|
| `middleware.js` | Sends `/admin/*` visitors without the admin session cookie to sign in. The backend still checks every request. |

---

## Backend (`backend/`)

### Entry & config

| File | Purpose |
|------|--------|
| `package.json` | Backend deps (express, mongoose, bcrypt, jwt, multer, pdf-parse, etc.) and scripts: `start`, `dev`, `backfill:contacts`, `embeddings:generate`, `alumni:import` |
| `.env` | Backend env: `MONGODB_URI`, `JWT_SECRET`, etc. (not committed) |
| `README.md` | Backend setup/run instructions |
| `src/server.js` | Express app: CORS, JSON, routes at `/api`, health check, error handler; calls `connectDB()` then listens |
| `src/config/database.js` | **Mongoose connect** – `connectDB()` uses `MONGODB_URI`, calls `mongoose.connect()` |

### Routes (`backend/src/routes/`)

| File | Purpose |
|------|--------|
| `index.js` | Mounts `/auth` and `/resumes` under `/api` |
| `authRoutes.js` | `POST /register/start`, `/register/finish`, `/password/start`, `/password/finish`, `/login`, `GET /me` |
| `userRoutes.js` | Admin-only roster: `GET /`, `POST /`, `POST /import`, `PATCH /`, `POST /:id/resume`, `DELETE /:id/resume` |
| `alumniRoutes.js` | Directory for everyone signed in; add, edit, archive, history, export, links and review queue for alumni editors |
| `publicRoutes.js` | Rate-limited, no sign-in: the alumni update form |
| `profileRoutes.js` | Pledges and up: `GET /`, `PUT /` (details), `POST /resume` (upload or replace own PDF), `DELETE /resume` |
| `resumeRoutes.js` | `GET /search`, `GET /filters`, `GET /:id/file` (stream PDF), `GET /:id`, `PUT /:id`, `DELETE /:id`, `PUT /:id/owner` (admin) |

### Controllers (`backend/src/controllers/`)

| File | Purpose |
|------|--------|
| `authController.js` | Roster sign-up, login, `getCurrentUser` |
| `userController.js` | List, add, import, and update people |
| `alumniController.js` | Directory search, filters and facets |
| `alumniEditController.js` | Add, edit, archive, restore, change history, CSV export |
| `alumniReviewController.js` | Update links and the review queue for form responses |
| `alumniFormController.js` | Public update form: check a link, send a response |
| `profileController.js` | Member profile, own resume upload/replace/remove, admin upload/remove for any member, claiming a resume by email, admin linking |
| `resumeController.js` | Search (with brothers/pledges group), getById, getResumeFile (stream PDF), update, delete, contact backfill |

### Models (`backend/src/models/`) – Mongoose

| File | Purpose |
|------|--------|
| `index.js` | Exports `User`, `Resume`, `Company`, `Keyword` |
| `User.js` | Schema: email, password (hashed, empty until they sign up), firstName, lastName, role (pledge, brother, admin), alumniEditor, isActive |
| `Alumni.js` | Alumni directory records; `archivedAt` hides a record without deleting it |
| `AlumniChange.js` | Change log: who changed which alumni fields, from what, to what, and whether it came from the update form |
| `AlumniUpdateLink.js` | Update form links: name, hashed code, expiry, closed date |
| `AlumniSubmission.js` | Update form responses and their review status |
| `Resume.js` | Schema: name, major, graduationYear, fileId (GridFS), uploadedBy, owner (the member it belongs to, one active resume each), companies[], keywords[], isActive |
| `Company.js` | Schema: name (unique) |
| `Keyword.js` | Schema: name (unique) |

### Middleware (`backend/src/middleware/`)

| File | Purpose |
|------|--------|
| `auth.js` | `authenticate` (valid JWT for an active, signed-up account, role read from the database), `requireRole`, `isBrother`, `isAdmin` |
| `upload.js` | Multer config for in-memory PDF uploads |

### Utils (`backend/src/utils/`)

| File | Purpose |
|------|--------|
| `jwt.js` | `generateToken`, `verifyToken` (using `JWT_SECRET`) |
| `gridfs.js` | Upload/delete/stream PDFs in MongoDB GridFS (bucket `resumes`) |
| `resumeParser.js` | Parse PDF (pdf-parse) and optionally extract text with Gemini |
| `resumeIngest.js` | Shared upload steps: parse a PDF, store it in GridFS, link companies and skills, embed the text |

### Scripts (`backend/src/scripts/`)

| File | Purpose |
|------|--------|
| `checkPdf.js` | Standalone PDF check script (e.g. for debugging parsing) |

---

## Docs (`docs/`)

| File | Purpose |
|------|--------|
| `MIGRATION_SUPABASE_TO_MONGODB.md` | Guide: moving from Supabase to MongoDB + backend auth |
| `MIGRATION_COMPLETE.md` | Post-migration checklist, env, testing, troubleshooting |
| `PROJECT_FILE_BREAKDOWN.md` | This file |

---

## Public assets

| File | Purpose |
|------|--------|
| `public/pdf.worker.js` | PDF.js worker for client-side PDF rendering (if using react-pdf Document/Page) |

---

## Summary

- **Frontend**: Next.js 15 app; one `AuthContext` for every role + backend JWT; pages gated by `ProtectedRoute` with a minimum role.
- **Backend**: Express API under `/api`; MongoDB via Mongoose + GridFS; role-based auth (pledge, brother, admin) and resume CRUD with PDFs stored in GridFS.
