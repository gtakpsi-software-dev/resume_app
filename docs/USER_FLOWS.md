# User flows

This is how each kind of person uses the site, step by step, as they click through it. It was written against the local preview with the demo accounts, so names like "Ben Brother" come from the seed data.

## Who can see what

| | Visitor | Pledge | Brother | Alumni committee | Admin | Alum |
|---|---|---|---|---|---|---|
| Home page | Yes | Yes | Yes | Yes | Yes | Yes |
| Brothers page | No | Yes | Yes | Yes | Yes | No |
| Pledges page | No | Yes | Yes | Yes | Yes | No |
| Alumni directory | No | Yes | Yes | Yes | Yes | No |
| Alumni email and phone | No | Yes | Yes | Yes | Yes | No |
| Own profile | No | Yes | Yes | Yes | Yes | No |
| Hide own resume from Brothers | No | No | Yes | Yes | Yes | No |
| LinkedIn check, Alumni updates, editing alumni | No | No | No | Yes | Yes | No |
| People page | No | No | No | No | Yes | No |
| Alumni update form | Only with a link | n/a | n/a | n/a | n/a | Only with a link |

- **"Alumni committee"** means any member with "Edits alumni" turned on in People.
- **Alumni email and phone:** every signed-in member sees them. Setting `ALUMNI_CONTACT_ACCESS=editors` on the backend limits them to admins and alumni editors.
- **Deceased alumni** are hidden from members. Editors and admins still see them so the record can be corrected.
- **Archived alumni** are hidden from everyone's directory. Editors find them under the Archived filter.

## Visitor

1. **Home (`/`):** sees the chapter header and the Brothers, Alumni and Pledges sections, with Sign in and Join buttons.
2. **Opening any members page** sends them to sign in.
3. **The menu:** the top bar shows only Sign in and Join until they have an account.

## New pledge

The VP adds the pledge to the roster on People first, by hand or with the roster import. Nobody can sign up with an email that isn't on the roster.

1. **Join (`/auth/register`).** Enter the email the chapter has on the roster and press Send code.
2. **Code screen.** The page always says "If that email is on the roster, we sent it a code", whether or not the email is on the roster, so the page can't be used to check who's on it. The code comes from the chapter Gmail.
   - **Locally:** with no Gmail set up, the code is printed in the backend log as `[mail] to=... code=...`.
   - **Limits:** codes expire after 15 minutes and allow 5 tries. "Resend" unlocks after 60 seconds, and "Use a different email" goes back a step.
3. **Set a password** (8 or more characters), confirm it, and press Create account. This signs them in.
4. **Profile (`/profile`).** The header shows "Pledge · PC Fall '26". Pledge class is set by an admin, so the pledge can't edit it.
   - **Graduation:** pick the Spring or Fall semester they'll finish their Georgia Tech undergraduate degree, in the Membership card. The hint under it says it's the undergrad date, not a master's.
   - **Class year:** pick Freshman, Sophomore, Junior or Senior. It moves up one year by itself each spring.
   - **Photo:** "Add photo" crops and resizes a JPEG, PNG or WebP in the browser before uploading.
   - **Resume:** drop a PDF of up to 10 MB. Major, graduation year, email, phone and LinkedIn are read from the PDF and can be corrected under Resume details. The name always comes from the account.
   - **Auto-claim:** if an admin had already uploaded a resume under the pledge's email, it shows up here automatically.
5. **Browse.** Brothers, Alumni and Pledges are in the top bar.
   - **Searching:** each page has a search box (name, company, or a description like "consulting intern"), filters, and a sort.
   - **Opening a card** shows the PDF, contact links and pledge class.
6. **Forgot password (`/auth/forgot-password`)** uses the same code flow, and resetting signs out every other session.

## Brother

Brothers see everything a pledge sees, plus:

1. **Showing up on Brothers.** On their profile, the Membership card has "Show my resume on the Brothers page", which is on by default. Turning it off removes the resume from Brothers for everyone, including admins. Admins can still manage it from People.
2. **Coffee-chat prep (from the pledge's side):**
   - A pledge opens Brothers, filters by PC, Major, Company or Class, and opens a card to read the resume.
   - The card shows the brother's photo, pledge class (e.g. "Fall '24") and class year.
3. **Seeing pledges.** Brothers use Pledges the same way to get to know the current class before 1:1s.
## Alumni committee member

The account menu adds "Alumni updates" and "LinkedIn check", and the Alumni page shows Updates, LinkedIn check, Export CSV and Add alum.

### LinkedIn check (`/alumni/verify`)

1. **See where things stand.** The "Up to date" card shows how much of the directory was checked in the last 6 months, plus who is checking right now.
2. **Claim a batch.** Pick 10, 15 or 25 and press Claim. Alumni never checked come first, then the longest since their last check. A claim is held for 48 hours, then returns to the pool.
3. **Check each alum.**
   - Open their LinkedIn, or "Search LinkedIn" and "Google" when there's no URL on file.
   - Compare against the "On file" box, and fix company, position, industry, city, state, LinkedIn URL or Retired.
4. **Save.** Press Enter (or "Save N & next"). "No change · next" still marks them checked. "Skip" moves on without saving, and "Release all" gives the batch back.
5. **History.** Every save is recorded in the alum's history (Alumni → card → Edit details → History).

### Shared and personal links (`/alumni/updates`)

1. **Personal links (Links tab).** One prefilled link per alum, for a mail merge.
   - Press **Make personal links** and name the batch, for example "Spring 2027 check-in". The app makes one personal link per alum who has an email, and downloads a CSV of name, email and link once.
   - Mail-merge that CSV from the chapter Gmail. The app never emails alumni itself, except new graduates (see below).
   - **Close links** turns off every link in that batch.
2. **Shared link (New shared link).** One link anyone can use, for a GroupMe or newsletter. Alumni type their own info, including their email, and you match each response to an alum when you review it.
3. **Review (To review tab).**
   - Each submission shows which alum it updates and why ("email they entered matches"), with a "Change" control to pick someone else or create a new alum.
   - Each changed field is listed with old → new values and a checkbox. For personal links, only fields the alum actually changed start ticked, so an approval can't undo a newer edit.
   - "Apply N changes" approves; Reject moves it to the Rejected tab without changing the alum.
4. **Approved and Rejected tabs** keep the history.

### Editing alumni (`/alumni`)

1. **Open and edit.** Click a card, then "Edit details". The editor has Name and status (Active, Retired, Deceased), Work, Contact, Chapter and Location sections, plus a History tab.
2. **Save conflicts.** If someone else saved first, you're told to reload rather than overwrite them.
3. **Archive** hides the alum from everyone. Restore them from the Archived filter.
4. **Add alum and Export CSV** are in the page header.

## Admin

Admins can do everything above, plus the People page (`/admin/people`):

1. **Roster import.** Paste a sheet with name, email and optionally a `PC` or `Pledge Class` column (Fall 2025, Fall '25, F25, FA25, SP26 and so on) and a `Standing` or `Year` column (Freshman, Jr, 3rd year…), and choose whether it's for pledges or brothers.
   - **Preview first:** the import shows who would be added, updated or left unchanged, and who's missing from the sheet, before anything is saved.
   - **Unreadable PC or standing values** still import the person, with a note.
2. **Add person** adds one person with role and PC.
3. **Each row has:**
   - role;
   - PC;
   - Grad / Year: graduation (their undergraduate semester, Spring or Fall) and class year;
   - "Edits alumni";
   - a Resume button (view, upload, replace or remove that person's PDF, including for people who haven't signed up);
   - status (Signed up or Not signed up);
   - a control to remove their access.
4. **Removing a photo.** "Remove photo" appears under the email of anyone with a photo, for inappropriate uploads.
5. **Bulk actions.** Select several people to change role, PC or access. Removing access signs that person out everywhere. The chapter always keeps at least one active admin.

## Alum

Alumni never get accounts.

1. **Personal link** (from a personal-links CSV, delivered by the chapter's mail merge):
   - The form opens already filled in with what the chapter has: name, work, email, LinkedIn, graduation and pledge terms, major, chapter positions and location.
   - The alum changes what's out of date and presses Send update, then sees "Thank you".
2. **Shared link:** the same form, but empty, and email is required.
3. **Expired or closed links** show "Link not valid" with a note to ask the VP of Alumni Relations.
4. **Nothing changes in the directory** until a committee member approves the update.

## Semester transitions (cross over / graduate)

Both tools are on People (`/admin/people`) and only admins see them. The usual order each semester is: import the new roster, cross over last semester's pledges, then graduate brothers.

### Importing new pledges

1. On People, open **Import roster**, choose **Pledges**, and paste the list.
2. Anyone without a PC column, or with one the importer can't read, gets the current pledge class (Spring for January–July, Fall for August–December). The preview marks it "(current)".
3. Save. The new pledges can now sign up with their email.

### Cross over pledges

1. Click **Cross over pledges**. Active pledges are listed by pledge class, with the current class ticked.
2. Untick anyone who depledged or isn't crossing over, then confirm.
3. They become brothers. Their resumes move from Pledges to Brothers on their own.

### Graduate brothers

1. Brothers and pledges set **Graduation** (Spring or Fall, plus the year) on their profile. It's their Georgia Tech undergraduate date, not a master's. Admins can fill it in from the Grad / Year column on People or inside the graduate window.
2. Click **Graduate brothers**. Everyone whose semester has ended or ends this semester is ticked. Each row says whether they get a new alumni record or will fill in an existing one.
3. Leave **Email each graduate their update link** ticked to email them, or untick it to download the links as a CSV instead.
4. In a spring semester, **Advance everyone's class year** is ticked too. It moves every remaining pledge and brother up one year (Freshman → Sophomore → Junior → Senior; seniors stay seniors). It only happens once per spring, even if you graduate people in several goes. You can also run it with nobody ticked to graduate.
5. Confirm twice. For each graduate the app:
   - creates or fills in their alumni record (name, contact email, phone, LinkedIn, major, class, PC);
   - deletes their account, resume, photo and experiences;
   - makes a batch of personal links for them, so their link opens the alumni form already filled in.
6. Their answers come back through **Alumni → Updates** like any other personal link.

## Rough edges

- **Profile (`/profile`), Brothers cards:** when the PDF parser can't read a major, company or graduation year (the seed PDFs hit this), the card and the Resume details form come out mostly empty. Members have to type them in, and nothing on the page asks them to.
- **Alumni update form:** only Spring and Fall are offered. A few imported records still carry Summer or Winter from the old spreadsheet; those still show and save as-is, but can't be picked for new input.
- **People page:** checked only lightly here because it was being changed at the same time. It needs its own pass once the cross-over and graduate tools are in.
