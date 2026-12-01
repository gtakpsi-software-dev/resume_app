# Alumni data mapping

How the chapter's alumni spreadsheet becomes the `alumni` collection behind the Alumni page. The import lives in `backend/src/scripts/importAlumni.js` and the cleanup rules in `backend/src/utils/alumniNormalize.js`.

The Spring 2026 export has 1,373 rows and 16 columns. Most rows are sparse: 556 have nothing beyond a name.

## Column mapping

| CSV column | Field | Visibility | Rule |
|---|---|---|---|
| First Name | `firstName` | Members | Trimmed. All-lowercase or all-caps names are title-cased. |
| Last Name | `lastName` | Members | Same as first name. `name` is both joined. |
| Industry | `industry`, `industryRaw` | Members (`industry` only) | 180 free-text values grouped into about 25 industries. "Deceased", "Passed away", or an obituary link in any column sets `status: deceased`. "Retired" sets `status: retired`. "NA" and "Not listed" are dropped. |
| Company/School Name | `company` | Members | Trimmed, otherwise as written. |
| Current Position | `position` | Members | Trimmed. Shown as "Position at Company". |
| Email Address | `email` | Restricted | Lowercased and kept only if it looks like an email. |
| Phone # | `phone` | Restricted | Digits only, formatted `(xxx) xxx-xxxx`. Only 10-digit US numbers are kept. |
| Phone Helper Column | `phone` | Restricted | Used when Phone # is empty or invalid. |
| LinkedIn | `linkedin` | Members | Kept only if it is a `linkedin.com/in`, `/pub`, or `/profile` URL. `https://www.` is added when missing. |
| LinkedIn Helper Column | `linkedin` | Members | Used when the LinkedIn cell holds the word "LinkedIn" instead of a URL. |
| Graduating Class | `graduation.year`, `graduation.term` | Members | "Spring 2026", "2020 Spring", "2018", and "Spring 25" all parse. |
| Major | `major`, `majorRaw` | Members (`major` only) | Degree words (BS, BA, Bachelor of Science) are removed. Abbreviations and typos are fixed (IE, CS, ISYE, Buisness). Values that were only a degree become empty. |
| AKPsi Pledge Class | `pledgeClass.year`, `pledgeClass.term` | Members | Dates like 1/13/2000 become Spring 2000. Months July to December become Fall. |
| AKPsi History | `chapterRoles` | Members | As written. Shown under "In the chapter". |
| City | `city` | Members | Trimmed. |
| State | `region` | Members | Full state names become codes, and typos are fixed (PN to PA, KA to KS). Countries are kept as written. |

Fields added by the import:

- **`importKey`:** the stable identity used to update records on re-import. It is a hash of the email, or of name plus pledge class when there is no email.
- **`status`:** active, retired, or deceased.
- **`possibleDuplicate`:** true when another row has the same full name.
- **`resume`:** empty for now. It is reserved for linking an alum to their resume.

## Display rules

- **Class line:** "Class of 2023" when a graduation year exists, otherwise "Pledged Fall 1987", otherwise nothing.
- **Decade filter:** uses graduation year, falling back to pledge year.
- **Empty fields:** hidden, never shown as "N/A" or "Not found".
- **Name-only records:** show the name and the sentence "This is all the chapter has on file".
- **LinkedIn:** a button appears only when the URL passed validation.

## Privacy rules

- **Members** see every member-visible field above. Restricted fields are not sent to their browser at all.
- **Email and phone** go to every signed-in member by default. Setting `ALUMNI_CONTACT_ACCESS=editors` on the backend limits them to admins and alumni editors. When contacts are hidden that way and the alum has one on file, members see "Ask an officer to connect you".
- **Deceased alumni** are hidden from members and still visible to admins and alumni editors so the data can be corrected.
- **Archived alumni** are hidden from everyone's directory. Editors find them under the Archived filter and can restore them.
- **The spreadsheet** must never be committed. The import reads it from a path you pass in.

## Identity and duplicates

- **CSV row numbers are not stable IDs.** Sorting the sheet or inserting a row changes every row number after it, so re-importing by row would attach data to the wrong person. The import matches on `importKey` instead.
- **Repeated names are flagged, not merged.** Four first-and-last-name pairs appear twice. They may be two brothers with the same name, so the import sets `possibleDuplicate` and keeps both.
- **Repeated emails merge.** One email appears on two rows. Those rows share an `importKey`, so the second row updates the first.

## Sample records (fictional)

Populated:

```json
{
  "name": "Jordan Example",
  "industry": "Consulting",
  "company": "Example Partners",
  "position": "Senior Consultant",
  "classLabel": "Class of 2019",
  "major": "Industrial Engineering",
  "location": "Atlanta, GA",
  "linkedin": "https://www.linkedin.com/in/jordan-example",
  "chapterRoles": "VP of Professional Development (2017 - 2018)",
  "hasContact": true
}
```

Sparse, name and pledge class only:

```json
{
  "name": "Casey Sample",
  "industry": null,
  "company": null,
  "position": null,
  "classLabel": "Pledged Fall 1984",
  "major": null,
  "location": null,
  "linkedin": null,
  "chapterRoles": null,
  "hasContact": false
}
```

## Editing in the app

Admins, and anyone an admin marks as an alumni editor on the People page, can add, edit, archive and restore alumni from the Alumni page. This is meant to replace editing the spreadsheet.

- **Change log:** every add, edit, archive and restore is recorded with who did it, when, and each field's old and new value. Open an alum, choose Edit details, then History.
- **Validation:** email, phone and LinkedIn go through the same cleanup as the import, so bad values are rejected instead of saved.
- **Two editors at once:** if someone else saved the same alum after you opened it, your save is refused and you're asked to reopen it, so nobody silently overwrites anyone.
- **Export:** Export CSV downloads every non-archived alum in the spreadsheet's column layout, plus a Status column. The file can be opened in Sheets or fed back into the importer. Cells that start with `=`, `+`, `-` or `@` get a leading `'` so the spreadsheet doesn't run them as formulas.
- **Re-importing after editing in the app:** the import skips any alum with edit history in the app, and any row whose email was changed in the app, so it can't undo those edits. Other rows are refreshed from the sheet. The app is the source of truth now, so re-import only to pick up alumni who aren't in the directory yet.

## Update form for alumni

Alumni don't have accounts. Editors send them a private link instead, and every response waits in a review queue until an editor approves it. Responses never change the directory directly.

- **Links:** an editor creates a link on Alumni → Updates, gives it a name ("Spring 2027 grads") and picks how long it stays open (7, 14, 30 or 90 days). The full link is shown once, and only a hash is stored. Closing a link stops it immediately.
- **Link format:** `https://<site>/alumni-update#<code>`. The code is after `#`, so browsers never send it to the server and it can't leak through server logs or referrers. The bare page, a wrong code, and an expired or closed link all show the same "link not valid" message.
- **The form:** the same fields as the editor except status. Email is required so responses can be matched. It is not indexed by search engines, and the header shows only the logo.
- **Abuse limits:**
  - 60 requests an hour per network;
  - a hidden field that bots fill and people don't (those responses are silently dropped);
  - the same length limits as the editor;
  - at most 1,000 unreviewed responses per link.
- **Review:** Alumni → Updates is an inbox, with the response list on the left and the selected response on the right. Approving or rejecting moves to the next response.
  - **Matching:** each response is matched to an existing alum by email, or flagged "Check match" when only the name matches. Archived alumni are never matched automatically. The editor can pick a different alum or add the person as new.
  - **Approving:** only the ticked changes are applied, and nothing else on the record is touched. Claiming the response and saving the record happen in one database transaction, so a failure leaves the response waiting.
  - **History:** applied changes appear in the alum's history as "from an update form".
- **Contact info:** emails aren't secret, so anyone with a link could send a real alum's email with their own phone or LinkedIn. Changes that would replace contact info already on file therefore start unticked and carry a warning.
- **Spam:** the Links tab can reject everything still waiting from one link at once. Rejected responses are deleted automatically after 90 days.

### Personal links (one prefilled link for every alum)

A batch of personal links gives every alum their own link, so the VP of Alumni Relations can email the whole directory in one mail merge. The app never emails alumni itself; the VP sends from the chapter Gmail.

- **Making personal links:** Alumni → Updates → Links → Make personal links. Pick a name and how long the links stay open. The site makes one link for every alum who has an email and isn't archived or deceased, and immediately downloads a CSV with First Name, Last Name, Email and Link.
- **The CSV is the only copy.** Only hashes are stored, so the links can't be shown again. If the file is lost, close that batch and make new links.
- **Sending:** open the CSV in Google Sheets from the chapter Gmail and run a mail merge (YAMM, GMass, or Gmail's built-in mail merge on Google Workspace). The Make personal links dialog has a template that uses `{{First Name}}` and `{{Link}}`.
- **What alumni see:** the form opens filled in with what the chapter has on file for them, including their email and phone, so they only change what's out of date. Email isn't required on a personal link.
- **Review:** responses from a personal link are tied to that alum, so the review card picks them automatically and labels it "from their personal link". Every change starts ticked, contact info included. The editor can still choose a different alum.
- **One response per link:** sending the form again replaces the waiting response instead of adding a second one.
- **Tracking:** the personal links list shows how many links were opened at least once, how many responses came in, and how many are waiting.
- **Close links** stops every link in that batch at once. A link also stops working if its alum is archived or marked deceased.
- **Forwarding:** a personal link shows that alum's details to whoever has it, so the email asks them not to forward it, and links expire with their batch.

## LinkedIn check

The alumni committee keeps the directory current by looking alumni up on LinkedIn. Alumni → LinkedIn check (`/alumni/verify`) turns that into a queue, so nobody hunts through the spreadsheet for who is out of date. Committee members need the "Edits alumni" box ticked on the People page.

- **Claiming:** each member claims a batch (10, 15 or 25) of the alumni who have gone longest without a check, never-checked first. A claim lasts 48 hours, so two people never get the same alum. Members can skip one or release the whole batch for someone else.
- **Checking:** the page opens the alum's LinkedIn profile, or a LinkedIn people search for "name Georgia Tech" when no profile is on file, plus a Google search as a fallback. The member fixes company, position, industry, city, state or the profile URL, then saves. If nothing changed, "No change" marks them checked. Enter saves and moves to the next alum.
- **What counts as up to date:** anyone checked in the last 6 months. Those alumni aren't handed out again until that runs out. Archived and deceased alumni are never in the queue.
- **History:** edits appear in the alum's history as "while checking LinkedIn", and a check with no changes appears as "Checked on LinkedIn". Saves use the same conflict check as the editor.
- **Why there's no scraper or browser extension:** LinkedIn's User Agreement bans software, scripts and browser plugins that scrape or copy profile data, including on a profile you are already viewing. Using one risks restrictions on the committee members' own LinkedIn accounts. A person still reads each profile; the app only removes the busywork around it.

## Importing

```bash
cd backend
npm run alumni:import -- /path/to/alumni.csv
npm run alumni:import -- /path/to/alumni.csv --write
```

Without `--write` the script prints counts only and writes nothing. With `--write` it prints which database it is writing to. The import is safe to run again: it adds new alumni, refreshes ones nobody has edited in the app, and reports how many it skipped. Cells that start with the `'` the app's CSV export adds in front of `=`, `+`, `-` or `@` have it removed.

## Known data gaps

- **89 LinkedIn cells** contain the word "LinkedIn" with the hyperlink lost on export, and no URL in the helper column. Exporting the sheet as `.xlsx`, or adding a column that extracts each hyperlink's URL, would recover them.
- **Two pledge class values** are not dates or terms and are skipped.
- **Graduation year exists for only 357 rows.** Pledge class covers 1,165 rows and is the main source for era.

## Decisions for the chapter

1. **Contact access:** should all members see alumni email and phone, or only officers? The current default is officers only.
2. **Deceased alumni:** hide them entirely, as now, or show them on an "In memoriam" list?
3. **Source of truth:** decided. Officers edit alumni in the app, and the spreadsheet becomes an export.
4. **Opt-out:** how does an alum ask to be removed or to hide their details?
5. **Duplicate names:** who confirms whether the four repeated names are the same person?
