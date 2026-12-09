# GR Concierge: guide for Claude (read this first)

This repo is the live **GR Concierge** site at **https://www.gr-concierge.com**, used by the concierge team for the GR GT program. Two people direct changes to it, each with their own Claude: **Logan** (built it, Lead Concierge) and **Rob** (his boss). Client users log in to part of it, so anything that ships is seen by the client.

This repo is public, so never write private details (names of client contacts, guests, emails, keys) into it. Everything below is how the site works today and the rules that were agreed while building it. Follow them unless Logan or Rob says otherwise in the conversation.

## Working together (two people, one live site)
* Always `git pull origin main` before starting and again right before pushing. The other person may have pushed since.
* Keep each change small and push it when it's done; don't sit on a long running branch. Pushing to `main` publishes to the live site within a minute or two.
* If a pull brings in changes to the same lines you edited, stop and show the person both versions instead of picking one.
* Never rewrite history (`git push --force`, rebase of pushed commits).
* After a push, tell the person exactly what changed, any SQL they need to run, and to hard refresh (Ctrl+Shift+R).

## The three tools
Use these exact names everywhere on screen (Rob, Dec 2026): **Concierge CRM**, **Guest Tracker**, **Sales Dashboard**. On narrow screens the switch shortens them to CRM, Tracker, Dashboard.

One site, one Supabase database, one login. The switch at the top left of each tool jumps to the others (it only shows the tools that person can open).

| Address | Tool | Who sees it |
|---|---|---|
| `/crm/` | **Concierge CRM**: Meisters (dealer contacts), conversations log, follow ups, nominated guests per Meister, analytics, guest map report | Admin and Full access only |
| `/profiles/` | **Guest Tracker** (called Applicant Profiles, then Applicants CRM, before Dec 2026; the URL and code still say `profiles`): applicant interview form and Buyer Profile PDF, **Referrals**, **Inquiries**, **Level 3 Data**, analytics, inquiry map report, notifications, Account / Team and access | Everyone, including clients |
| `/dashboard/` | **Sales Dashboard** (called Guest Dashboard before Dec 2026; Rob's buyer list dashboard, being built in steps; the URL and code still say `dashboard`): the FileMaker (GIH) buyer list, Levels 1 to 3. Rob's screens ported as they were (Overview, Trends, Geography, People, PDF). Its own tables (`dashboard_imports`, `dashboard_records` = one row per export row, as jsonb); shares no guest data with the other two tools, except the Level 3 hand off below | Admins, plus anyone with the Sales Dashboard box ticked (`profiles.dashboard_access`, checked by `has_dashboard_access()`) |

Access (Guest Tracker → Account → Team and access, admins only) is shown as a checkbox per tool for each user: Admin, Concierge CRM, Guest Tracker (everyone, locked) and Sales Dashboard. Behind the first two are the access levels: **Admin** (everything, deletes, manages users, resets passwords), **Full access** (Concierge CRM and Guest Tracker), **Guest Tracker only** (shown as level `profiles` in code; clients: Applicants, Inquiries, Level 3 Data, Analytics; no CRM). Client users must never see CRM data: the database enforces this (see Security), and any RPC that Guest Tracker calls returns Meister details only when `has_crm_access()` is true.

## Stack and deploying
* Plain HTML, CSS and JavaScript ES modules. No framework, no build step, no npm. Hash routing (`#/meister/<id>`, `#/inquiries/<id>`, ...).
* Hosted on **GitHub Pages** from `main` (custom domain in `CNAME`).
* Data, logins, file storage and live updates: **Supabase** project `bauelctcokdanunxahpn`. Both apps' `js/config.js` hold the same URL and publishable key (safe to publish; access is enforced by login + Row Level Security).
* **Before every push, run `./bump-version.sh`.** It stamps `?v=` on every css/js reference so browsers load the new files instead of cached ones. Forgetting it means people keep running old code.
* Commit, then `git push origin main`.

## Repo map
```
CLAUDE.md                    this guide
index.html                   root: opens whichever tool was used last on that computer
bump-version.sh              run before every push
crm/index.html, css/, js/
  js/app.js                  every CRM screen (dashboard, Meister page and its tabs, guests, activity log,
                             follow ups, analytics, notifications, account, import)
  js/api.js                  every CRM database call
  js/sitesearch.js           Sitewide search (Search button / Ctrl+K in all three tools): names across
                             every tool the person can open; Guest Tracker and Sales Dashboard import it
  js/guestmap.js             CRM guest map / 2 page PDF report (guestmap-legacy.js = the old heat map, kept)
  js/export.js, import-export.js   Excel export / old CRM import
dashboard/index.html, css/, js/  Sales Dashboard: js/app.js sign in + access check, js/buyerlist.js Rob's screens and
                             counting (ported from his file) plus the import cleaning, js/api.js database calls;
                             css/buyerlist.css Rob's look, css/dashboard.css site additions
profiles/index.html, css/, js/
  js/app.js                  every Guest Tracker screen (applicants list, interview form, inquiries, Level 3 Data
                             and its Excel import, analytics, notifications, account, team and access)
  js/api.js                  every Guest Tracker database call (fetchAll pages past Supabase's 1000 row cap)
  js/outputs.js              text summary + Buyer Profile PDF  (DO NOT CHANGE, see rules)
  js/inquirymap.js           Inquiries / Level 3 map report (2 page PDF)
  js/pipeline.js             Pipeline tab data + Guest Pipeline PDF (everyone by stage: Applicants, Inquiries, Level 3)
  js/pipelinemap.js          Analytics → Pipeline across the country (map and funnel panel)
  js/geo.js                  ZIP → location helpers
sql/schema.sql               Guest Tracker tables (applicants, inquiries, ...)
sql/crm_schema.sql           CRM tables and every later feature block
sql/crm_import.sql           one time import of the old CRM (already done)
supabase/functions/admin-users/index.ts   Edge Function: create logins, reset passwords (admins only)
dev/test-server.sh, dev/fake-supabase.js  local test copy with a fake database (see Testing)
.github/workflows/keepalive.yml           daily ping so the Supabase project doesn't pause
```

## Database
Main tables: `profiles` (logins: full_name, is_admin, crm_access, concierge), `meisters`, `interactions` (conversation log; `guest_id`/`kind='guest_invite'` when it was with a guest), `interaction_comments`, `follow_ups`, `status_history`, `guests` (nominated guests per Meister), `guest_status_history`, `applicants` (interview profiles), `applicant_changes`, `inquiries` (both Inquiries, `source='direct'`, and Level 3 Data, `source='website'`), `inquiry_notes`, `inquiry_files`, `inquiry_imports`, `inquiry_seen`, `notifications`, `question_categories`, `applicant_photos` (one saved photo per profile for the Buyer Profile PDF). Storage buckets: `inquiry-files`, `guest-files`, `applicant-photos`.

**How SQL gets applied:** Claude does not have database access. Write the SQL, then give the person the full SQL to paste into the Supabase SQL Editor (https://supabase.com/dashboard/project/bauelctcokdanunxahpn/sql/new) and click Run. Rules for SQL:
* Add new work as a new block at the **end** of `sql/crm_schema.sql` with a header comment saying what it does, and also hand it to the person. Never edit old blocks in place; to change a function, `create or replace` it again in the new block.
* Every block must be safe to run twice (`if not exists`, `create or replace`, `drop trigger if exists` before `create trigger`, `drop function if exists` when a return type changes).
* End blocks with `notify pgrst, 'reload schema';`.
* Front end code must degrade gracefully until the SQL is run (catch the error, show "run the ... SQL in Supabase first").
* Test SQL against a local Postgres when you can.

**Security:**
* RLS is on for every table. CRM tables also carry a restrictive policy `crm_access_only` using `public.has_crm_access()`, so Guest Tracker only users get nothing from them even if the front end asks.
* Cross tool lookups are `security definer` functions that check `auth.uid()` / `has_crm_access()` and null out Meister details for clients (`meister_guest_matches`, `inquiry_guest_links`, ...). Revoke execute from `anon` on new functions.
* The Supabase **service role key** lives only in the Edge Function's environment and in the `grc-backups` repo secret. Never put it in this repo, the front end, or a chat.

**Edge Function `admin-users`:** source in `supabase/functions/admin-users/index.ts`. Deploying is manual: Supabase → Edge Functions → admin-users → Code → paste the file → Deploy.

**Backups:** the private repo `lwilliamsjd/grc-backups` runs nightly: database dump plus uploaded files (storage buckets).

## Product rules agreed so far (keep these)
* **Do not change the Applicant Profile interview form's PDF output or `profiles/js/outputs.js`** (the Buyer Profile PDF and text summary). Logan was explicit: no changes to the PDF profile tool or the PDF itself unless he asks. (He has since asked for two things: an ASAP option for Target Delivery Quarter, and the Outputs page photo being saved per profile; both done without touching `outputs.js`.)
* **Buyer Profile PDF rework (Logan, Dec 2026):** What Drives You was removed from the form, PDF and text summary (the `what_drives_you` column is kept, unused). Page 2 bottom right no longer has the Leadership Decision box (it stays on the form): it shows TMC / TMNA Relationships plus **Tags** (the Inquiries tags minus VIP: ME List, LFA Owner, AG Approved, Do Not Contact, from the profile and its moved inquiries). Page 1, where TMNA was, shows **Delivery Interest** (`applicants.delivery_interest`, DELIVERY INTEREST SQL): Japan/Fuji Experience, Track Experience, GREC, Custom Delivery, multi select in the Buyer Profile section of the form. ME List now does show on the PDF (as a tag).
* Spec considerations in an applicant profile are only considerations. Never auto copy them into a guest's Build in the CRM.
* **Same email = same person.** A Meister guest, an Inquiries entry and a Level 3 Data entry with the same email (any capitals or spaces) are merged automatically and share: invite email sent, GIH Level 3, a blank ZIP or phone, and moved to profiles status. Database triggers do this (`link_same_email`). Same email merges have no Unmerge.
* **Merge by hand** (Logan, Dec 2026; MERGE TWO ENTRIES BY HAND SQL): an Inquiries / Level 3 / Referrals entry flagged as a possible match (same name or phone, different email) has a Merge button. The direct inquiry is the main record (then Referrals, then Level 3; older on a tie); the other gets `merged_into`. Both stay on their pages marked Merged and share GIH 3, invite email, blank ZIP / phone / email and moved to profiles (`sync_merged_pair`, trigger `inquiries_merged_sync`). A Level 3 entry merged with an open inquiry counts once on the Pipeline. Unmerge removes only the link.
* A **sure match** for any automatic change is the same email, or the same first name + last name + ZIP. A name only match is just flagged for a person to review (Merge button).
* **Level 3 Data import** (Excel from the website): new people are added with GIH 3; anyone already on Inquiries or a Meister's guest list gets the GIH 3 badge; name only matches are reviewed by hand. Only the most recent import can be undone, and undo takes back exactly what that import did.
* **Invite Email Sent** checkbox (timestamp + who) on Meister guest cards and on Level 3 entries that aren't on a Meister's guest list. On a guest it also logs an outbound Email on that Meister's Activity (marked "To guest") and counts in CRM Analytics as a conversation with a guest, not with the Meister (it doesn't affect Meisters contacted, going quiet, or Last Contact). Unchecking removes the log entry.
* When an applicant profile is **linked to a Meister guest**, that person's Inquiries / Level 3 entries leave the open list and show under **Moved to profiles** (`moved_via = 'guest'` / `'email'`). They come back on their own if the link is removed.
* **Notifications** (bell, shared by both tools, per user): only when a teammate @mentions you in a comment, and when a new inquiry is saved with **Notify team**. Never for your own actions; not for logged calls/texts/emails.
* Geography: say **Area**, never "Region" (US Census areas: South, Northeast, West, Midwest). The inquiry map report has no Closest Dealer tables. Map colors: Inquiries red, Level 3 Data green, VIP gold.
* Guest statuses: Submitted, Nominated, Waitlist, Denied, Allocated, Delivered.
* **Inquiry tags** (Rob, Dec 2026): **LFA Owner** (`inquiries.lfa_owner`) and **ME List** (`inquiries.me_list`, a list from the Lexus marketing lead; keep the person's name out of this public repo). Ticked in the form's "VIP status and tags" panel, independent of VIP; shown as badges on the list, as filters, in the Excel export, and as tags on the Pipeline: LFA Owner on every stage (applicants also get it from a linked inquiry). **ME List on applicants too** (Rob, Dec 2026; `applicants.me_list`, APPLICANT ME LIST SQL): a toggle beside VIP in the profile's Bio, a badge and filter on the Applicants list, a column in its Excel export. Since Dec 2026 (Logan) it shows as a tag on page 2 of the Buyer Profile PDF, and it may show on every other report: the Pipeline (screen and PDF) shows ME on every stage (applicants also get it from a linked inquiry), with an "ME List only" filter on screen and an ME List count on the PDF summary. Pipeline tags shorten (AG, ME, LFA, DNC, with a key in the page header) only when the full labels would not fit.
* **Pipeline tab** (Guest Tracker, after Analytics; Rob, Dec 2026): everyone in Guest Tracker in three stages. Applicants = interviewed (applicant profiles); Inquiries = open direct inquiries (direct contact); Level 3 = open Level 3 Data entries (profile completed online, not yet contacted). Moved entries count under Applicants only; a Level 3 entry with the same email as an open inquiry counts once, under Inquiries. Green / Yellow / Red = Concierge Recommendation Approve / Waitlist / Decline. Toyota contact = the inquiry's Handler. Applicants carry VIP, AG Approved, Do not contact, Toyota/Lexus owner, LFA Owner and Toyota contact over from their inquiries (moved to the profile, or merged into their Meister guest). Applicants also get Toyota/Lexus owner from the interview (a vehicle under Toyota / Lexus History, or an older Previous Toyota / Lexus note that isn't "none"). GIH boxes = levels on the record plus the levels that email reached in the Sales Dashboard buyer list (`pipeline_gih_levels()`, levels only, only for emails already in Guest Tracker), because the Level 3 hand off only sends Level 3. Dealer relationship = a Meister guest link (names for CRM users only; others see "Dealer nominated"), else the applicant's preferred dealer, else the nearest dealer (labelled Nearest, not a relationship). **Create PDF** builds a landscape report (summary page, then each stage) for sharing with Toyota sales: no leadership, review or approval wording on it.
* **Analytics → Pipeline across the country** (Rob, Dec 2026; replaced the old Top States and By area cards): the Pipeline stages on a US map (the Sales Dashboard's bundled `usmap.js`), one stage at a time: Everyone, Level 3, Inquiries, Applicants, Green, Yellow, Red, or **% Approved** (= Green, of the applicants interviewed in that state; grey = in the pipeline, no applicants yet). Beside it a funnel for the country or a clicked state, where each step is everyone who got at least that far: In the pipeline → Contacted (inquiry or interview) → Interviewed → Approved (Green), with the % that moved on from the step before. (The By area and By state tables that sat below were removed, Rob Dec 2026: the map and funnel cover them.) The Analytics VIP filter applies; the status filter is applicants only. Its colors stay clear of Green / Yellow / Red: Everyone light grey, Level 3 teal, Inquiries orange, Applicants blue (the inquiry map report keeps its own colors).
* **Referrals** (Logan, Dec 2026): the Guest Tracker tab that was **New Profile** is now **Referrals** (`#/referrals`; New Profile is still the button on the Applicants page). Referrals = guests the client referred who aren't actively engaged with us; Inquiries = people actively reaching out. Same `inquiries` table and same form, `source = 'referral'` (REFERRALS SQL). Inquiries and Referrals both have tick boxes and a bulk **Move to Referrals / Move to Inquiries** bar, plus a Move button on each record; Start a profile works the same as on Inquiries. `was_referral` stays true for good once someone was on Referrals: a Referral tag and a "Came from Referrals" filter on Inquiries, and "From a referral" in the started profile's call notes. Referrals are not a Pipeline stage and are left out of the inquiry analytics and map (they are in sitewide search).
* **Assessment dot** (Logan, Dec 2026): the Applicants list shows the Concierge Recommendation (`concierge_rec`) as a green / yellow / red dot in its own Assessment column between Flags and Status (Pipeline colors, tooltip only, no label; nothing when not set), with an "Any assessment" filter including Not assessed.
* **Sitewide search** (Logan, Dec 2026): one Search button in every tool's top bar (Ctrl+K in the CRM and Guest Tracker; the Sales Dashboard keeps Ctrl+K for its own people search). Every word typed must match, in any order. Searches Applicants, Inquiries, Level 3 Data (everyone), Meisters, Meister guests and logged conversations (CRM access only), and the buyer list (Sales Dashboard access only, one row per email, opens via `#person=<email>`). No SQL; RLS still decides what comes back.
* Interface wording: short, plain, few hyphens; match the existing dark GR look (CSS variables at the top of each `styles.css`). The client sees these pages, so keep it clean and professional.

## Testing before pushing
* `./dev/test-server.sh` serves a copy of both apps on http://localhost:8770 with `dev/fake-supabase.js` standing in for the database (data lives in the browser's localStorage under `fakedb`). Use `?u=u1` (admin), `?u=u2` (full access), `?u=u3` (client, Guest Tracker only). Seed data with `localStorage.setItem("fakedb", JSON.stringify({...}))`. Playwright with Chromium works well against it for click throughs and screenshots.
* The fake database doesn't run SQL triggers or most RPCs. When a feature depends on a new RPC, add a small emulation for it in `dev/fake-supabase.js` and test the real SQL in Postgres.
* Never test against the live site's data with made up records.
* Show the person a screenshot of anything visual before or right after pushing.

## Merging Rob's tracking tool into this site (now Sales Dashboard, in progress)
Decided Dec 2026: it is its own tool, **Sales Dashboard** at `/dashboard/`, with its own per user access, and no data links to the CRM or Guest Tracker for now. Rob's HTML and FileMaker exports hold personal data (and Acxiom household estimates): never commit them or any export to this repo. Data comes in through the admin only Import export button (browser side xlsx read) into `dashboard_records`. The import drops everyone with RTDFlag = Y and leaves out phones, street addresses, Acxiom income / net worth / home value / affordability, and the deceased / prison / profanity / dispute flags (`DROP_KEY` in buyerlist.js). Each import replaces the whole list; new rows go in before old ones are deleted. The **last 3 imports** are kept (the current list plus two as a safety copy; Rob, Dec 2026); older rows go in batches of 5000 through `dashboard_prune_old_records()` (admins only), because one big delete ran past the 8 second limit and failed silently, so until Dec 2026 every past import stayed stored. The import rows themselves are kept as history. **Drop-off check** (KEEP THE LAST 3 LISTS SQL): right after an import, `dashboard_check_dropoffs()` puts anyone on the previous list but missing from the new one into `dashboard_dropped` (name, email, city, state, ZIP, highest level, last seen); a **Dropped off** button in the Sales Dashboard header opens them for review (To review / Reviewed / Back on the list; admins mark Reviewed, Reopen, or Delete for a Right to Delete request). People who reappear on a later list are marked back automatically. Never keep someone silently: the usual reason for dropping off is Right to Delete. Anything that reads `dashboard_records` should read only the current import (newest completed, not undone), as `pipeline_gih_levels()` does, and match emails on the `em` column (lower case, trimmed `rec->>'em'`, filled in by the database) with the `(import_id, em)` index: reading `rec` for every row is slow when the table isn't in memory. Rob's named Toyota/agency people list is not in the code (public repo).
* **Level 3 first + US map + dealers (Rob, Dec 2026):** the Sales Dashboard leads with Level 3: maps open on L3, the rate measure is called **"% reached L3"** (never "L3 share": people read share as a state's part of all L3), defined on screen and in the PDF as "of the people from each state, the percent who reached Level 3"; the state's part of everyone with a location is "% of all located" (falls back to L2 if the data has no Level 3), Geography tiles and state / ZIP tables lead with L3; L1, L2 and the funnel are unchanged. In Unique people mode, level counts by state / ZIP are people (each person once), not records. Map views: **US map** (default; shaded states or a ZIP **Heat map**), Grid map, Bar chart. The US map is drawn by the page from `dashboard/js/usmap.js` (us-atlas state shapes pre-projected, plus a d3.geoAlbersUsa port checked against d3 on every ZIP) and ZIP points from `crm/js/zip5.js`; no map service or connector, so it works the same on screen and in the PDF. **Dealers**: `dashboard_dealers` (name, city, state, ZIP; read = Sales Dashboard access, write = admins), managed in the Manage dealers window (paste a list, or add the Concierge CRM participating dealers via `dealer_locations()`); the Dealers toggle overlays them on the US map, Geography shows a dealer table with L3 people within 50 / 100 miles, and the PDF has Map / Map shows / Dealers options.
* **Level 3 hand off (Dec 2026, Logan):** after a Sales Dashboard import, the admin is asked to send everyone who reached Level 3 (not test, not Toyota/agency) to Guest Tracker → Level 3 Data. It passes name, email, phone, ZIP and first Level 3 date through `localStorage` key `grc-l3-handoff` (removed as soon as it's read) and opens `#/level3/import`, which runs the normal Level 3 import on them (same matching, review, Import button, undo). Re-sending is safe: people already there are matched and skipped.
* **Reopening that review (Dec 2026, Logan):** each Sales Dashboard import also saves its Level 3 list in `level3_handoffs`, and the Same person / Different person choices made in review go in `level3_decisions` (key = email, or name + ZIP + phone). Admins and Sales Dashboard users see **Review Sales Dashboard list** on Level 3 Data (and a banner on the import page) until nothing is left to review, so someone other than the uploader can do the merges later. Reopening reruns the normal matching; people already imported are skipped, earlier choices are not asked again. Undoing an import forgets its choices.

Original suggested approach:
Rob has a separate HTML tool with a more detailed breakdown of the program, built from this CRM's design, so it shares the same look and layout. The plan is to bring it into this site. Suggested approach:
1. Read Rob's HTML first and list its screens, data and calculations. Ask Rob what is the source of truth for each piece of data and who should see it (Admin / Full access / clients).
2. Map its data onto the existing tables first (Meisters, guests, applicants, inquiries) instead of duplicating them. Only add new tables for data that truly doesn't exist yet, with RLS (and `crm_access_only` if clients must not see it).
3. If it stores data in the browser (localStorage) or in the HTML itself, plan a one time import into Supabase, like `crm_import.sql` did for the old CRM.
4. Add its screens as new routes/tabs in the CRM (`crm/js/app.js` router, nav and `crm/css/styles.css`), reusing existing components and styles rather than pasting a second stylesheet.
5. Do it in small steps, each tested and pushed, and agree the plan with Rob (and Logan) before building, since both use the live site daily.
