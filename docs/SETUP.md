# Project setup guide

Use this guide when you first clone the repo so you can run the app locally. **Never commit real API keys or passwords to the repo.**

---

## Prerequisites

- **Node.js** 18+ (check with `node -v`)
- **npm** (comes with Node)
- **Git**
- Access to the team’s **MongoDB** (Atlas cluster or connection string from a lead)
- (Optional) **Google Gemini API key** for smarter resume parsing

---

## 1. Clone and install

```bash
# Clone the repo (use your fork or the club repo)
cd resume_app

# Frontend dependencies
npm install

# Backend dependencies
cd backend
npm install
cd ..
```

---

## 2. Backend environment variables

The backend needs `backend/.env`. Copy the shareable template, then set your own values:

```bash
cp backend/.env.example backend/.env
```

`backend/.env` is gitignored. Share `backend/.env.example` with teammates through the repo; send real credentials through a secure channel.

Create **`backend/.env`** with:

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB – Connection string for the AKPsi Resume App
# Replace YOUR_USER and YOUR_PASSWORD with your specific Atlas credentials
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@gtakpsi-db.fuousxc.mongodb.net/resume_db?retryWrites=true&w=majority&appName=gtakpsi-db



# JWT: at least 32 random characters (e.g. `openssl rand -hex 32`). Production must use its own secret, never a shared dev value.
JWT_SECRET=your_jwt_secret_here_at_least_32_chars

# Chapter Gmail that sends sign-up and password reset codes (see "Email codes" below). Optional in development:
# without them the codes are printed to the backend console, but only when NODE_ENV=development.
GMAIL_USER=chapter-account@gmail.com
GMAIL_APP_PASSWORD=ask_lead
# MAIL_FROM=AKPsi Georgia Tech

# Optional: max PDF upload size in MB (default 10)
UPLOAD_LIMIT=10

# Optional: only needed for AI-powered resume parsing (Gemini). If missing, parsing uses fallbacks.
# Get a key at https://aistudio.google.com/app/apikey
# GEMINI_API_KEY=your_gemini_api_key_here

# Optional: needed for AI semantic search (resume embeddings). Requires an Atlas Vector Search index named vector_index on resumes.embedding.
# VOYAGE_API_KEY=your_voyage_api_key_here

# Optional: alumni email and phone show to every signed-in member by default. Set to "editors" to limit them to admins and alumni editors.
# ALUMNI_CONTACT_ACCESS=editors

# Optional: extra frontend origins allowed to call the API, comma-separated. Use this for a Vercel preview URL.
# CORS_ORIGINS=https://your-preview.vercel.app

# Public address of the site, used in links the app emails to new graduates.
# Not set yet; production will likely be https://brothers.gtakpsi.org, so emailed links look like
# https://brothers.gtakpsi.org/alumni-update#<token>
# APP_URL=https://brothers.gtakpsi.org
```

**Important:**

- **MONGODB_URI** – Ask a project lead for the shared connection string (or create your own Atlas user and get a URI). Do not commit this file.
- **JWT_SECRET** – At least 32 characters; the server refuses to start otherwise. Production must have its own secret that no developer machine uses, since anyone with it can sign admin tokens.
- **GEMINI_API_KEY** – Optional. Without it, resume uploads still work; parsing may be less accurate.

---

## 3. Frontend environment variables

The frontend needs `.env.local` in the project root. Copy its shareable template:

```bash
cp .env.example .env.local
```

`.env.local` is gitignored. The default API URL in `.env.example` works when the backend runs locally on port 5000.

Create **`.env.local`** in the **project root** (same folder as `package.json`):

```env
# Backend API base URL – use this when running backend locally
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000/api
```

For production or a deployed backend, change this to that backend’s URL (e.g. `https://your-api.vercel.app/api`).

---

## 4. MongoDB access

- If the team uses **MongoDB Atlas**, a lead will:
  - Add your Atlas user (or give you the shared URI), and
  - Add your IP (or 0.0.0.0/0 for dev) under **Network Access**.
- If you run **MongoDB locally**, use:
  ```env
  MONGODB_URI=mongodb://localhost:27017/resume_db
  ```

---

## 5. Run the app

**Terminal 1 – backend**

```bash
cd backend
npm run dev
```

You should see something like: `MongoDB Connected` and `Server running on port 5000`.

**Terminal 2 – frontend**

```bash
# From project root
npm run dev
```

Open **http://localhost:3000**.

---

## 6. Alumni data

The alumni directory is loaded from the chapter's spreadsheet export. Ask a lead for the CSV and never commit it.

```bash
cd backend
npm run alumni:import -- /path/to/alumni.csv
npm run alumni:import -- /path/to/alumni.csv --write
```

See [alumni-data-mapping.md](./alumni-data-mapping.md) for how each column is cleaned and who can see it.

---

## 7. Logins (don’t commit these; share via secure channel)

Everyone signs in on the same page. What they can see depends on their role:

| Role | Access |
|---|---|
| Pledge | Brother, pledge and alumni directories, plus their own profile. Listed on Pledges |
| Brother | Same pages. Listed on Brothers, and can hide their resume from it |
| Admin | Plus the People page: roster, roles, crossover, graduation, and uploading or removing anyone's resume |

Every pledge and brother has a profile page (`/profile`) where they upload, replace or remove their own resume PDF and fix the details pulled from it. The name on the resume always comes from their account, and removing a resume deletes it and its file right away. A resume an admin uploaded earlier is linked to a member automatically the first time they open their profile, if its email matches their account. Otherwise an admin links it from the resume's detail view under "Linked member".

Resumes are split by the owner's role: `/brothers` shows active brothers and admins, plus older resumes with no linked member whose class hasn't graduated yet (graduated ones belong in the alumni directory), and `/pledges` shows resumes owned by active pledges. Making a pledge a brother moves their resume over automatically. Brothers can hide their resume from the Brothers page on their profile; admins still see and manage it from People, marked Hidden.

Everyone has a pledge class (PC), shown on their card. Only admins set it: on People, when adding someone, or through a roster import's `PC` or `Pledge Class` column (`Fall 2025`, `Fall '25`, `F25`, `FA25`, `SP26` all work). Pledges without a PC get the current one automatically (Spring runs January to July, Fall August to December): new pledges on an import or added by hand, existing pledges with no PC, and anyone switched to pledge on People. An unreadable PC is noted in the import preview. There's no bulk upload page anymore. Members add their own, and an admin can upload, replace or remove anyone's resume from the People page, including people who haven't signed up yet, which is handy for collecting a pledge class's resumes.

Brothers and pledges set their **graduation** semester (Spring or Fall, since Georgia Tech has no other terms) on their profile. The hint says it's their Georgia Tech undergraduate finish, not a master's, and it decides when they move to alumni. It isn't guessed from the resume, since resumes often list a master's date. Admins can set it too, from the Grad / Year column on People or from the graduate step below. Saving it also updates the year on their resume card.

Members also set their **class year** (Freshman, Sophomore, Junior or Senior) on their profile, and admins can set it on People or with a `Standing` or `Year` column in the roster import. It shows next to the PC on cards. Each spring, the graduate step advances everyone's class year by one (seniors stay seniors). A stored stamp makes sure that happens only once per spring, however many times graduate is run.

### Semester routine (admins, People page)

1. **Import the roster.** New pledges get the current PC.
2. **Cross over pledges.** Lists every active pledge with the current PC checked (or the biggest PC if nobody has the current one). Everyone checked becomes a brother; their resumes move to the Brothers page.
3. **Graduate brothers.** Lists active brothers and admins grouped by graduation, with everyone finishing by the end of this semester checked. Spring ends in May and Fall in December. From January to July the current semester is Spring; from August to December it's Fall. People with only a year on their resume are shown "year only" and left unchecked; set their semester right there to include them. For each person checked, the app:
   - adds them to the alumni directory, or fills in the blanks on their existing record (matched by email, then by name and PC; an archived match is restored). Their resume contact email is used first, since school email stops working;
   - deletes their account, resume, photo and sign-in codes. This can't be undone, and a final confirm step says so;
   - makes a batch of personal links named after the semester (for example "Spring '27 graduates"), one per graduate, prefilled with what carried over;
   - in spring, advances every remaining member's class year by one, if "Advance everyone's class year" is ticked (on by default, and hidden once it's been done that spring).

   **Emailing graduates.** The chapter decided the app doesn't email alumni. Fresh graduates are the one exception, and only behind the "Email each graduate their update link" checkbox in the graduate step (on by default). Each graduate gets one email from the chapter Gmail with their link. It needs `GMAIL_USER`/`GMAIL_APP_PASSWORD` and `APP_URL` (the site's public address) on the backend. Without them, or with the box unticked, nobody is emailed and you get the batch's one-time CSV to mail-merge instead.

Separately, admins can tick "Edits alumni" for anyone on the People page. That person can add, edit, archive and export alumni without being a full admin. Give it to the VP of Alumni Relations.

- **Sign-up:** Only emails on the roster can register. The site emails a 6-digit code to that address, and the person enters it with their new password, which proves they own the email. Codes expire after 15 minutes, die after 5 wrong tries, and can be resent once a minute. The response is the same whether or not an email is on the roster, so the form can't be used to look up members.
- **Forgot password:** `/auth/forgot-password` works the same way for people who have already signed up. Setting a new password signs that person out everywhere else.
- **Email codes:** they're sent from the chapter Gmail. Turn on 2-Step Verification for that account, then create an app password at https://myaccount.google.com/apppasswords and put it in `GMAIL_APP_PASSWORD` with the address in `GMAIL_USER`. A personal Gmail account can send about 500 emails a day, which is plenty for sign-ups. Without these settings, development prints each code to the backend console and production refuses to send codes.
- **Roster:** Admins add people one at a time or import a spreadsheet on the People page (`/admin/people`). Removing someone there signs them out right away.
- **Admins:** only people who have already signed up can be made admins, so nobody can claim an admin account by registering first. For the first admin, run this from `backend` to add yourself to the roster, register on the site, then run it again to become an admin:

  ```
  npm run users -- admin you@gatech.edu First Last
  ```

  After that, admins promote others from the People page.

- **Upgrading an existing database:** accounts made before roles existed have the old `member` role. Run `npm run users -- migrate` once to make them brothers, then check the People page and remove anyone who shouldn't have access.

---

## 8. Quick checklist

- [ ] Repo cloned, `npm install` run in root and in `backend`
- [ ] **backend/.env** created with `MONGODB_URI`, `JWT_SECRET`, `GMAIL_USER` + `GMAIL_APP_PASSWORD` (production), and optional `GEMINI_API_KEY`
- [ ] **.env.local** created in project root with `NEXT_PUBLIC_BACKEND_URL=http://localhost:5000/api`
- [ ] MongoDB reachable (Atlas user + IP, or local MongoDB running)
- [ ] Backend runs without errors (`npm run dev` in `backend`)
- [ ] Frontend runs without errors (`npm run dev` in root)
- [ ] You can open http://localhost:3000 and (if applicable) sign in

---

## Troubleshooting

| Issue                      | What to check                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `MongoDB connection error` | Correct `MONGODB_URI`, network access (Atlas IP allowlist), and that the DB is running.                     |
| `GEMINI_API_KEY not found` | Add `GEMINI_API_KEY` to `backend/.env` or leave it out (parsing will use fallbacks).                        |
| Frontend can’t reach API   | Backend running on port 5000; `NEXT_PUBLIC_BACKEND_URL` is `http://localhost:5000/api` (no trailing slash). |
| 401 on login               | `JWT_SECRET` in `backend/.env` is set, at least 32 characters, and unchanged since the token was issued.      |

If something isn’t covered here, check **docs/** (e.g. PROJECT_FILE_BREAKDOWN.md, migration docs) or ask the team.
