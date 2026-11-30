# 1:1 feedback plan

Draft plan for moving the pledge 1:1 feedback form (the F26 Google Form) into the app. Nothing here is built yet.

## Goals

- Brothers log a 1:1 in about a minute, right after it ends, on their phone.
- Nobody picks a brother name or a chapter date. The app knows who is signed in and works out which week a 1:1 counts toward.
- Pledge eds set the semester's calendar, quotas, skips and rules, and see each pledge's progress and averages.
- Pledges see their own progress, averages and summary.
- Nobody sees an individual 1:1's ratings or notes except the brother who wrote it.

## Roles

| Who | Can do |
|---|---|
| Brother | Submit 1:1 feedback for active pledges. See and edit their own submissions until that week's deadline. |
| Pledge | See their own weekly progress, rating averages and approved summaries. |
| Pledge ed (`pledgeEd` flag on People, like "Edits alumni") | Edit pledge profiles. Build the calendar, quotas, skips and rules. Approve virtual 1:1s. See the dashboards. |
| Admin | Everything a pledge ed can do, plus granting the pledge ed flag. |

## The form

Brothers start from a pledge's card on the Pledges page ("Log 1:1"), or from a "Log a 1:1" button that opens a searchable pledge picker. The form is split into short steps with a progress bar, and a draft is kept on the device so a refresh doesn't lose anything.

1. **Basics:** type (Networking or Brotherhood), on time?, at least 25 to 30 minutes?, in person or virtual? A virtual 1:1 goes to the pledge ed approval queue.
2. **Brotherhood:** "Was the email appropriate for a brotherhood 1:1?" and optional notes. Then submit. This matches the current form, where a brotherhood 1:1 skips from page 1 to page 6.
3. **Networking** continues instead, one section per step:
   - **Email:** Clarity of Intent & Personalization, Professional Tone & Grammar, Writing Structure & Fundamentals, Meeting Request & Scheduling. Notes required.
   - **Content:** Conversation Structure, Intent & Outcome, Balance & Contribution. Notes required.
   - **Delivery:** Verbal Clarity & Tone, Conversational Transitions, Presence & Engagement. Notes required.
   - **Wrap-up:** resume reviewed?, cold call question asked?, optional additional notes. Review and submit.

Each rating is five chips (Poor, Weak, Adequate, Strong, Exceptional). The chosen chip shows that score's rubric line from the current form, so nobody reads rubric images.

## Weeks, quotas and skips

- **Semester plan:** pledge eds create the weeks at the start of the semester. Each week has a chapter date and a deadline (default Thursday 12 PM), plus a quota per type (networking, brotherhood, alumni).
- **Default quota:** one default applies to every week, for example 3 networking and 2 brotherhood. Pledge eds then change single weeks, such as 3 total over a holiday or 6 in hell week.
- **Per-pledge changes:** pledge eds can change one pledge's quota for one week, for illness or an excused absence.
- **Which week a 1:1 counts toward:** the first deadline after it was submitted. Anything after Thursday noon counts for the next week.
- **Carry-over:** a switch per semester. When it's on, 1:1s past a type's quota count toward the next week's quota of that type.
- **Skips:** pledge eds set how many skips each pledge gets this semester. Using one marks one owed 1:1 as excused, and the dashboard shows how many each pledge has left.
- **Later:** pledge eds type the plan in plain English ("5 a week, 3 the week of Thanksgiving, 6 hell week, chapter every Wednesday") and an AI turns it into weeks they can edit. The manual editor comes first.

## Dashboards

- **Pledge:** this week's progress ("4/5, 2 brotherhood left"), skips left, the average for each rating over the semester and week by week, and their latest approved summary.
- **Pledge ed:**
  - A grid of each pledge by week showing met, behind or skipped.
  - Each pledge's averages and trend.
  - How often each pledge was late, ran short or met virtually.
  - Which brothers are logging 1:1s, as counts only.
  - Pending virtual approvals.
- **Minimum before showing:** an average or summary only appears once at least 3 1:1s count toward it, so a single brother's scores can't be singled out.

## Summaries

- Once a week, for each pledge, combine that week's notes and send them to a hosted model with no brother names attached.
- The model writes general themes, strengths and things to work on, with no quotes or specific details.
- Summaries are saved and shown to the pledge and to pledge eds. They're generated once a week, not on every page view, so the cost stays at a few cents a week.

## Data retention

Individual notes and ratings are deleted a few weeks after the semester ends. Only weekly totals, averages and summaries are kept.

## Thank-you email confirmations (phase 2)

Pledges already cc pledge eds on thank-you emails with subjects like "Networking 1:1", "Alumni 1:1" or "Brotherhood 1:1", and pledge eds match those to feedback by hand. The app can do that matching:

1. Give the app an address such as `1on1@brothers.gtakpsi.org`, and pledges cc it instead of (or as well as) the pledge eds.
2. An inbound email service forwards each email to the API as a signed webhook. Options include Cloudflare Email Routing with a Worker, or Postmark, Mailgun or SendGrid inbound.
3. The app reads the sender (which must be a pledge's email), the recipient (a brother or an alum) and the type from the subject:
   - **Networking or brotherhood:** marks the brother's feedback for that pledge in the last few days as confirmed.
   - **Alumni:** counts as an alumni 1:1 toward that quota. Alumni don't log feedback.
4. Emails without matching feedback, and feedback without a confirming email after a few days, show up in a "Needs attention" list for pledge eds.

This needs DNS access to set up the address on the chapter domain. Reading a Gmail inbox instead would need Google's restricted Gmail scopes. Until the app is verified by Google, those sign-ins expire every 7 days, so the inbound address is the simpler route.

## Open questions

- Do skips excuse one 1:1 or a whole week? Do pledge eds apply them, or do pledges request them for pledge ed approval?
- Do alumni 1:1s need any form, or does the thank-you email alone count (phase 2)? Until then, should pledge eds log alumni 1:1s by hand?
- Should pledges see their averages for each rating, or only per section (Email, Content, Delivery)?
