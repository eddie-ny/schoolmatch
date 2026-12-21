# Jamba (WEMK, SchoolMatch) handoff

Last updated: 8 Dec 2026 (about 12:10 UTC) by Claude (claude.ai session, Ghana programmes audit).

**This is the ONE handoff. There are no copies.**
- It lives only here: `docs/HANDOFF.md` on branch `main` (public repo github.com/eddie-ny/schoolmatch).
- The claude.ai project doc `claude/handoff-2026-11-03.md` is only a pointer to this file (since 7 Dec). claude.ai sessions read this file from the repo and edit it here.
- `mobile/HANDOFF.md` on branch `mobile` is old mobile history (13 to 29 Nov). It points here.

**Rules for every session (Claude Code or claude.ai):** follow `CLAUDE.md` at the top of the repo: run `bash scripts/session-check.sh` first, read this file, and at the end merge your work and update this file on `main` in the same push. Add new items under "Log" with the date. Keep "Open work" current. No secrets in this file (the repo is public).

## 1. What it is
Jamba (jambaconsult.com) helps students, mainly from Ghana, find schools, programmes and scholarships and check if they qualify. Two sides: Local (Ghana public schools, WASSCE aggregates) and International (SAT, WASSCE grades, English tests; public and private schools outside Ghana). Paid plans on the website only (Paystack, live). Mobile app (Expo) on the same database; it never shows prices or payment links (store rules).
- Developer: Edward Ayirebi Acquah (super_admin on the site). Client and owner role: Mary Alorh Tomodjei (founder). Caleb Bawa: admin.
- Contact shown on site and app: +233205658716 (also WhatsApp), info@inbox.jambaconsult.com.

## 2. Where things live
- Repo: github.com/eddie-ny/schoolmatch (public). Web on `main` (Vercel team "Jamba", project "jamba", deploys `main` in 1 to 2 minutes). This is the ONLY Vercel project to use. The old "schoolmatch" project (Vercel team eddie-nys-projects, a separate Vercel login by email, not jambaconsult@gmail.com) was deleted by the owner at 13:25 UTC on 7 Dec; PR 10 afterwards deployed only through jamba. Never remove the repo from the Vercel GitHub app: jamba deploys through it. Mobile app in `mobile/` on branch `mobile`. SQL step files in `supabase/` on both.
- Public lists and searches are served through `api/catalog.js` and `api/rpc.js` (Vercel functions, anon key only, CDN cache 10 minutes). Staff read the database directly. A staff edit shows on the public site within about 10 minutes. Only the four functions in the `ALLOWED` list in `api/rpc.js` go through the cache; a new public search function must be added there (and must not depend on who calls it).
- Supabase project "Pathfinder", id `zzuoqdeeegzmgtuvspgz`, eu-west-1, Postgres 17.
- Expo: `@jambaconsult/jamba`, project id `dc69ab66-c16d-4dd2-8223-6b604b0e1ce9`, package `com.jambaconsult.app`.
- Sentry: org `wemk` (region https://de.sentry.io), project `schoolmatch`.
- Email: Resend (site email, Supabase auth email, team inbox forwarding). Zoho is not used.
- SMS: Hubtel (chosen 30 Nov), code in `supabase/functions/_shared/sms.ts`. OFF until the secrets exist.
- Alerts: Telegram bot, see `docs/TELEGRAM-ALERTS.md`.
- Staff area URL: jambaconsult.com/team-2ccc72aff0b7/admin.
- Client docs (claude.ai Docs): proposal and contract 1C6sbVsij8zs2yHEZT73mX (individual version), company version Lq1NbNtXQs3fakTt4KQxCv (use only after the company is registered), documentation pack FcFRX7MXKtUkszngtCjbkr, talking points Pa43yqLgV9J5cUto9VvfpW.

## 3. Working rules with the owner (Edward)
- No em dashes. Direct, no flattery; say when something is wrong. Short replies.
- Truthful data only, from official pages. Scholarship "Full" only when the official page says so. Delete wrong scholarship rows; keep out-of-date ones and update them.
- Ghana: public schools only. Outside Ghana: public and private. Asia: English-taught degrees only.
- SQL: give the owner a file AND paste the SQL in chat; he runs it in the Supabase SQL editor. Run SQL yourself only when he says so. Schema changes, grants, settings, DELETE and DROP need his approval. Read-only queries are fine.
- Deploying an edge function needs his explicit yes for each new version.
- Mobile: one step at a time; show him through Expo Go (section 6). No prices, "Subscribe", "renew" or website payment links anywhere in the app or store listing.
- Contract and proposal hold only what the client needs; notes for Edward go in the talking points doc.
- PDFs: never let a clause, paragraph or table split across pages.
- Do not ask about Eden Softworks registration unless he brings it up.
- Commit trailers: `Co-Authored-By: Claude <model> <noreply@anthropic.com>` plus the `Claude-Session:` line given to the session.
- When adding a NEW file, `git add` it. `git commit -a` skips new files (this broke an Expo publish on 7 Dec).

## 4. Deliverables (contract, renumbered 29 Nov)
Contract: GHS 16,000, 4 months free maintenance after completion, one paid package GHS 4,000 a month after that, bank transfer only. The mobile app is not in the contract. Completion = client accepts D1 to D5.
- D1 Premium booking: agreed as WhatsApp (student contacts Jamba). Done.
- D2 Live payment test: client tests (with the refund test, 7-day refund window).
- D3 Staff customer page and record refund: built (StaffPerson.jsx, step219, staff-users refund email). Client tests.
- D4 New countries (private schools outside Ghana; China, Japan, South Korea): data loaded (files 1 to 6, steps 220 to 227). Logos for 46 Asian schools still missing (section 8).
- D5 Documentation pack: keep updated as work is done.
- D6 Phone confirmation by SMS: built, not live. Waits on the client's Hubtel account. Does not delay completion or payment (contract 6(d), 6(f)).

## 5. Current state (checked 7 Dec 2026)
- Data (8 Dec): 1,115 schools, 92,099 programmes (Ghana 3,839 after the 8 Dec audit), 1,030 scholarships (3 unverified on purpose: Northern State 9813d266, GETFund 1dbb901f and 0ff9f4f5).
- SQL applied up to step307, EXCEPT step289 (Hubtel tables, not run). step306 (self delete) applied by the owner (checked 21 Dec). step307 (admin age and gender numbers) applied 15 Dec. step308 (eligibility speed) applied 20 Dec. step309 (17 Irish schools, no programmes) applied 19 Dec 23:12 UTC by Claude at the owner's request (test passed first; 17 rows). step310 (1,411 Irish programmes from the CAO list) applied 21 Dec by the owner in the SQL editor (TEST then load; checked live: 1,411 rows, 17 schools, 0 duplicates). step311 (Irish photos, logos, descriptions) applied 21 Dec by the owner (checked live: 17 photos, 7 logos, 17 descriptions). step312 to step314 (Netherlands: 13 universities, 1,257 English-taught programmes, photos/logos/text) applied 21 Dec by the owner in the SQL editor (checked live: 13 schools, 1,257 programmes at 12 schools, 0 duplicates, 13 photos, 8 logos, 13 descriptions). Next free number: step315. Duplicate numbers exist (214, 215, 223): always name the full file.
- Edge functions live (Supabase version numbers): paystack 16, parent-confirm 17 (29 Nov), staff-users 19 (4 Dec, purge-archived), role-alerts 8, resend-inbox-forwarder 16, welcome-email 8 (18 Nov), plan-reminders 8 (about 25 Nov), purge-trash 8, telegram-alerts 8 (1 Dec).
- Built but NOT deployed (need the owner's yes, best done together with Hubtel): contact-confirm (new), plan-reminders (trial-ended notice from 1 Dec, SMS), welcome-email (SMS), parent-confirm (SMS, plus the 7 Dec "use the newest link" wording). Check whether staff-users 19 includes the refund SMS hook (it was deployed from main on 4 Dec, so probably yes; SMS stays off without secrets).
- Telegram alerts (checked 7 Dec): working. Outbox has database checks (10), Sentry errors (2), a Sentry alert (1) and the test (1), all sent. Sentry alert rules "Telegram: site down" and "Telegram: repeated errors" exist with the webhook action. Payment trigger `telegram_payment_alert` is on `payments` (step292). Not verifiable from Claude: the GitHub build-failure webhook (no build has failed since 1 Dec, so no message yet; the GitHub hooks API is blocked for Claude).
- Cron jobs: 1 catalogue refresh (every 30 min, only when programs or schools changed since step290), 2 plan reminders 08:00 UTC, 3 purge-trash hourly, telegram-alerts every 5 min.
- Phone numbers: step294 (applied 7 Dec) cleans and checks every new or changed number in the database. 17 stored; 1 old test number breaks the rules (test student "Be" parent 7896541234) and stays until someone edits it.

## 6. Mobile app
- Branch `mobile`, folder `mobile/`. Expo SDK 58, React Native 0.88, no router library (`src/Shell.js` runs its own screen stack and 5 bottom tabs). Old detailed history: `mobile/HANDOFF.md` on `mobile`.
- Show the owner a change: push to `mobile`. Since 7 Dec the preview publishes BY ITSELF on every push to `mobile`, for Android and iOS (`mobile/.eas/workflows/preview-update.yml`, `on: push: branches: [mobile]`, a newer push cancels an older run). Check with Expo `workflow_list` / `workflow_info`; if FAILURE read `workflow_logs` (job key `update`, section CUSTOM). A run can sit IN_PROGRESS with no logs for several minutes and still publish. Owner (Android) and the iOS tester close and reopen Expo Go to see it.
- NEVER run the preview by hand (`workflow_run`, `eas workflow:run`). Expo still allows it, but phones would then show code that is not in `mobile`, and it disappears at the next push (this happened on 7 Dec, see Log). To republish with no code change, push an empty commit to `mobile`.
- Parked branches: `feat/mobile-scope-switch-ios` and `claude/project-thread-4t3c5j` hold db0c862 "set up iOS builds" (2 Dec). Its content is now in `mobile` (768f4d7, 12 Dec: bundle id com.jambaconsult.app, iPhone only (`supportsTablet: false`, owner chose 12 Dec), `production` and `ios-simulator` profiles, `appVersionSource: remote`), so both branches hold nothing new; keep them until the owner says delete. An iOS tester has been invited to the Expo account (owner, 7 Dec; Claude cannot see members). `ccr-c8ad9be8-z5uit6` holds older copies of the incident-triage agent and store-listing docs (main and mobile already have versions of both). These three are the known parked branches; `scripts/session-check.sh` will list them every time. Do not delete any branch without the owner's yes.
- Website APK (16 Dec, owner): Android users download the app from jambaconsult.com/app (iPhone gets a note). `/download/jamba.apk` (vercel.json) redirects to GitHub Releases `latest/download/jamba.apk`. Built with eas profile `website` (APK, `EXPO_PUBLIC_PAYMENTS=1`: plans and Paystack checkout in a WebView on My plan; also on in the Expo Go preview; NEVER in the `production` store profile). New APK: the app reads `/app-version.json` and shows "A new version of Jamba is ready" when `build` there is higher than its own versionCode (expo-application; builds 2 and 3 used a code constant instead). Build `website` (owner's go; autoIncrement gives the next versionCode), put the build number and EAS artifact URL in `.github/apk-release.json` on main (workflow `apk-release.yml` makes the release; the Claude container cannot reach expo.dev), then raise `build` in `public/app-version.json`. Live: build 4 (release android-build-4). QUICK FIXES (since build 4, owner chose 16 Dec): expo-updates on channel `website`. Workflow `mobile/.eas/workflows/website-update.yml` publishes ONLY on a push to branch `app-release`: test on `mobile` in Expo Go, get the owner's yes, then `git push origin mobile:app-release`. Goes straight to the public; counts toward the 1,000 update users a month (Free). Builds 2 and 3 have no expo-updates and only get the banner. A change to native packages or app.json needs a new APK and a higher `version` in app.json (runtimeVersion policy appVersion), so quick fixes never reach a build that cannot run them. Build 4 also: Jamba logo splash (expo-splash-screen) and website-style plan cards. Google developer verification reaches all countries from Jan 2027: register com.jambaconsult.app or installs get harder. When moving to Play, upload the EAS key as app signing key or website users must uninstall first.
- Menu pages live in the `PAGES` map in `src/Shell.js`. A menu item missing from PAGES falls through to the current tab (that was the 7 Dec "My plan opens Find a school" bug).
- Done: everything in the web student side, search (header magnifier, follows the Local/International switch, ranked by name match), My plan page (status only, no prices), document upload in Profile, new app icon (shows only in a real build, not Expo Go), Confirm email/phone card, phone rules on sign-up and Profile (7 Dec).
- Not done by choice: QR picture for 2-step (a QR on the same phone cannot be scanned by that phone; the setup key and "Open in authenticator app" button work).
- Store readiness (audit 12 Dec, project file store/store-readiness-2026-12-12.md): DONE iOS bundle id and store profiles (768f4d7), Google feature graphic (`mobile/store/feature-graphic-1024x500.png`, 0f1e82f). DONE account deletion: step306 applied by the owner (dry run passed 14 Dec), website /delete-account page and Privacy wording (PR 16), app Delete account wording (mobile 5da5886; website APK users get it only through an `app-release` push with the owner's yes). WAITING: screenshots (iPhone 1179x2556, at least 2 Android); Privacy page (lawyer); target audience (13 to 17 or adults); a new Expo build budget; the client's Google Play and Apple developer accounts. Google personal accounts made after 13 Nov 2023 need a 14-day closed test with 12 testers before production. Reviewers need a demo login that keeps full access. Support URL for the stores: https://jambaconsult.com/contact (`/support` is the staff area). Apple 3.1.3(b) risk (website subscription unlocked in the app without In-App Purchase) is accepted by the client for now. Store listing draft: `mobile/STORE-LISTING.md`.

## 7. Database notes
- `admin_users.role`: owner, super_admin (rank 3, same powers), admin (rank 2), support (rank 1). `my_staff_rank()` is 0 unless signed in with 2-step (aal2). Owner role only via SQL.
- `parent_contacts` has column-level SELECT grants: never `select('*')` on it.
- `profiles` needs column-level UPDATE grants for new editable columns.
- `program_groups`, `program_group_counts`, `program_field_counts` are materialized views. Since step290 cron refreshes them only when programs or schools changed. After a big load you can still run `refresh materialized view concurrently public.program_groups;` then `analyze public.program_groups;`.
- `search_schools` and `search_programs_c` take scope `local` or `intl` only. `search_schools` also matches programme names.
- `subscriptions.status` allows active, canceled, expired, refunded. Plans ended by hand ('canceled') DO get the "plan ended" email: the owner wants that.
- Archive: "Delete permanently" (step293, owner and super_admin only, reason required) clears personal data but keeps payments.
- The Supabase `execute_sql` tool returns only the last statement's result: run checks one at a time.
- Local Postgres for testing SQL in the claude.ai sandbox: `/usr/lib/postgresql/16/bin`; initdb refuses root, so `useradd pgtest` and run as that user, port 5499, socket /tmp.

## 8. Open work

### Waiting on the client
1. Hubtel: account in Jamba's name, fund it, approved sender ID, then add Supabase secrets `HUBTEL_CLIENT_ID`, `HUBTEL_CLIENT_SECRET`, `HUBTEL_SENDER_ID`. Then the owner runs step289 and says deploy for contact-confirm, plan-reminders, welcome-email, parent-confirm. Test: sign up with a Ghana number and pick SMS, check `public.sms_log`, then Confirm email on Profile.
2. Client tests D2 (live payment and refund) and D3, then signs the contract and accepts D1 to D5 in Schedule 4.
3. Legal: Privacy and Terms bracket placeholders, lawyer review, accountant to confirm the VAT sentence, Data Protection Commission registration.
4. Formspree notification email to info@inbox.jambaconsult.com (client's Formspree dashboard). SAT classes content.

### Waiting on the owner (Edward)
0. Security (7 Dec): turn on 2FA for the jambaconsult Vercel login (owner: not now). Remove the unused Supabase service role key, JWT secret and Postgres password from Vercel env (not started).
1. Phone test in Expo Go (My plan confirmed working 7 Dec): search tabs, phone rules on sign-up and Profile, 2-step code box.
5. Supabase Pro or not (backups, more users).

### Claude can do
1. After the contract is signed: private-school scholarships (48 US left, then UK, Canada, Australia, Japan, Korea, China). Official pages only.
2. More data when asked (last, owner 7 Dec): English-taught master's for Fudan, Shanghai Jiao Tong, KAIST and Keio, which have 0 master's loaded (Tokyo 19, Tsinghua 28, Waseda 14, Kyoto 15, Peking 4 already have some); Yonsei UIC majors (robots blocked), CUHK-Shenzhen list (not on its page), Amherst aid (page would not load): these three were blocked before.
3. Clean-up when approved: dev_ helper functions, Sentry issues, the dead 'cancelled' check in plan-reminders (on next deploy).
4. Keep the documentation pack (D5) and this file current.
5. Netherlands (21 Dec): Tilburg University has no programmes (its site blocks our cloud requests with a Cloudflare check); retry or ask the owner. Universities of applied sciences (Hanze, Fontys, Saxion, The Hague UAS and others) not added yet; same method, each school's own course pages.
6. Ghana audit leftovers (8 Dec, details in the Log): About 28 schools had no readable official source (23 colleges of education, 5 nursing colleges; Takoradi TU, Dr Hilla Limann TU and most nursing colleges are names only, no requirements): retry later. "Unconfirmed" items in `data/audit-2026-12-08/*.json` need an official page before loading.

### Not wanted
- A site-wide search box on the website (owner, 7 Dec: no need).
- Scholarship deadline emails (owner rejected 25 Nov).
- Prices or payment links in the app.

## 9. Log (newest first; short entries)

### 21 Dec 2026, Netherlands universities and programmes (claude.ai)
- Owner chose: official register plus each school's own course pages. step312 (13 Dutch research universities from the DUO open data register, CC BY; Open Universiteit left out as Dutch-only distance learning), step313 (1,257 English-taught programmes at 12 of them: 194 bachelor, 1,063 master, each with its course link; a programme is in only if its own page says English; Dutch, mixed Dutch/English, part-time only, online, pre-master, minor and honours left out; generator `scripts/gen_nl_programmes.py`, data `scripts/data/nl_programmes_2026-12-21.json`), step314 (13 photos, 8 logos, 13 descriptions from Wikipedia/Commons). All APPLIED 21 Dec by the owner (checked live: 13 schools, 1,257 programmes, 0 duplicates, 13 photos, 8 logos, 13 texts); TESTs passed on local Postgres, reruns add nothing. Files also in project folder netherlands/.
- Why not DUO alone: its language column is wrong or empty for several schools (Twente 5 of 54 programmes, TU Delft English master's marked Dutch). Nuffic's Study in NL list is CC BY-NC (non-commercial), so not used.
- Ghana notes from Nuffic (https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas): WASSCE with C6 or better in 6 subjects = Dutch HAVO (research-university bachelor's are built on VWO, so WASSCE alone is often not enough); a 4-year Ghanaian bachelor = Dutch HBO bachelor or 2 years of a research-university bachelor.
- Tilburg (Cloudflare) blocked; Utrecht shows a bot check on its list pages, so its course pages came from its sitemap. Environment "schoolmatch (Irish universities)" now also allows onderwijsdata.duo.nl, www.nuffic.nl, www.studyinnl.org, www.studyfinder.nl and the 13 university sites.

### 21 Dec 2026, Ireland photos, logos and text (claude.ai)
- step311 APPLIED 21 Dec by the owner in the SQL editor (checked live: 17 schools, 7 logos, 17 photos, 17 descriptions, all credited): photos for all 17 Irish schools, logos for 7 (DCU, DkIT, NCAD, RCSI, SETU, TU Dublin, TUS), descriptions for all 17, same way as UK step178 and Asia step295 (Wikipedia lead shortened by hand, Commons files with each licence read; the other 10 logos are non-free fair-use files on English Wikipedia, so left out). Fills empty fields only. TEST passes on local Postgres; rerun changes nothing; existing text kept. Wikimedia's API (api.php, rest_v1) answers 429 to this container; `index.php?action=raw` works. Environment "schoolmatch (Irish universities)" now allows en.wikipedia.org, commons.wikimedia.org, upload.wikimedia.org.

### 20 Dec 2026, Ireland programmes (claude.ai)
- step310 APPLIED 21 Dec by the owner (checked live: 1,411 rows, 17 schools, 34 Diploma, 0 duplicates). Written 20 Dec: 1,411 programmes for the 17 Irish schools from the CAO course lists for 2027 entry (www.cao.ie/courses.php, one page per school; CAO is the national undergraduate admissions body and links each course to the school's own page). Level 8 and 7 are 'Undergraduate' (Level 7 named "(Ordinary degree)"), Level 6 is 'Diploma' "(Higher Certificate)"; level 7 or 6 from the CAO page or the CAO Handbook 2027 PDF. Campus from CAO. Field from title keywords (2 left null). No fees, durations or grades. Generator: `scripts/gen_ie_programmes.py`. Tested on local Postgres: TEST passes, rerun adds nothing.
- Ghana entry note per school (official pages, 19 and 20 Dec): TCD (foundation programme; WASSCE not listed), UCD (foundation), UCC (WASSCE plus 1 year at university), Galway (WASSCE for foundation; year 1 needs 1 year at a GTEC university or HND), TU Dublin (WASSCE plus foundation or 1 year of a degree), DCU (International Foundation Year), ATU (6 x C6 plus foundation 60% for Level 8), TUS (WASSCE for foundation; year 1 needs foundation or 1 year at university), MIC (Ghana GCE A Levels). Not confirmed, note says so: UL, Maynooth, SETU, MTU, RCSI, NCAD, IADT, DkIT.
- UCD, Maynooth and SETU sites refuse cloud requests (CloudFront/Cloudflare 403), so their own pages could not be checked; CAO covers their courses. Taught master's not loaded (no national list).

### 19 Dec 2026, International eligibility page faster (claude.ai)
- Owner found /international/eligibility slow. The database parts are fast (search 0.06 to 1 s, details 0.06 to 0.13 s). The waits were in the browser: (1) every signed-in visit downloaded the full `schools` and `scholarships` tables (`*`, about 3.3 MB) to use a few columns; now only those columns (schools 2.3 MB to 0.12 MB, scholarships 1.0 to 0.8 MB). This helps every page. (2) Programme details were fetched in parts one after another; now at the same time. (3) Programmes at the about 440 abroad schools with a scholarship were asked for in one 16 KB address; now in groups of 100 at once. (4) The check started before the catalogue had loaded and then ran again; now it waits once. No database change. Could not load the live site from Claude's sandbox (network blocked), so not timed in a browser.

### 19 Dec 2026, Europe: Ireland first (claude.ai)
- Client wants more European schools. Compared sources: Ireland (all English-taught, ~17 public HEIs, no bulk programme file, CAO lists are PDF only), Netherlands (DUO "Erkenningenoverzicht ho" CSV, public, daily, but no teaching-language or website column), Germany (Hochschulkompass downloads personal use only, commercial needs HRK approval; DAAD no export), France (mostly French-taught). Owner chose Ireland.
- step309 applied 19 Dec 23:12 UTC (owner said run; TEST passed, then 17 rows): 17 schools from the HEA institutions list (Royal Irish Academy left out), websites from each HEA page, multi-campus TUs list their campus towns. Tested on local Postgres (17 rows, rerun adds nothing).
- WASSCE: TCD, UCD and UCC do NOT take WASSCE alone for undergraduate entry (foundation year, or WASSCE plus one year at university for UCC; official country pages checked 19 Dec). Programme rows must say so.
- Programmes not loaded yet: the Irish university sites are blocked from the default cloud network. A personal cloud environment "schoolmatch (Irish universities)" was created with the sites allowed; it is missing www.rcsi.ie, www.iadt.ie and www.dkit.ie (has www.rcsi.com by mistake).

### 19 Dec 2026, eligibility check timeouts (claude.ai)
- Sentry SCHOOLMATCH-R: a student in Ghana got "Could not check eligibility." twice (Postgres 57014, both calls stopped at the 8 s limit). Two causes. (1) `check_eligibility` built its result lists with `jsonb || item` in the loop, which copies the list for every programme: 2.5 s for the 1,515 Ghana programmes, of which 0.08 s is table reads. step308 collects into `jsonb[]` instead: 0.22 to 0.24 s, output identical on live data (3 grade sets). Applied 20 Dec with the owner's yes (definition md5 checked against the file); live check 0.23 to 0.25 s. (2) /local/eligibility defaulted to scope Both (about 63,500 programmes, 62,000 of them abroad), which can never finish in 8 s. The website PR makes that page Ghana only (removes the Local / International / Both switch); /international/eligibility covers abroad. The app always sends `local`, so only step308 matters there.

### 16 Dec 2026, Android app download on the website (Claude Code)
- Owner asked for an APK download for Android (iOS not possible) with Paystack inside the app, as a stopgap until the store accounts exist. Website: /app page, footer link, redirect, app-version.json, release workflow (PR 18). App (mobile 434945, f80813d, 308dfa4): `website` build profile, PayCard on My plan (react-native-webview 14.0.1; app sends Origin https://jambaconsult.com to paystack/init, no edge function change), new-version banner. EAS builds: 2 (testing, no banner) and 3 (website). Owner tested payment in the APK on 16 Dec: works. PR 18 merged. Then (owner) "Get the Android app" added to the phone menu (highlighted) and the signed-in account menu; hidden on iPhone (`src/lib/device.js`).

### 16 Dec 2026, optional gender at sign-up (claude.ai)
- Owner chose to ask gender at sign-up, optional ("Prefer not to say" is the default), so the admin gender chart fills in. Website `/signup` and the app sign-up both send `gender` in the sign-up metadata; the existing `handle_new_user` trigger (step17) already saves it, so no SQL. Checked with a rolled-back insert on the live database: female saved, skipped stays null.

### 15 Dec 2026, age and gender on the admin numbers (claude.ai)
- Client asked for age and gender in the admin analytics. Website only: the app has no admin area. New `supabase/step307_admin_age_gender.sql` adds staff-only `admin_age_gender()` (accounts not in the trash, by age group from date of birth and by gender). `step307_admin_age_gender_TEST.sql` passed on the live database and rolled back (45 accounts; gender known for 13, because sign-up does not ask it and only Profile does). Admin page shows "People by age" bars and a "People by gender" ring. step307 applied 15 Dec with the owner's yes.

### 14 Dec 2026, Ghana home Browse shows Ghana only (claude.ai)
- Web `/local` Home: the Browse section had an All / Local / International switch that started on All, so the Ghana page listed schools abroad (998 results). Owner wants each page to show only its own side. Removed the switch; Browse now shows only Ghana schools and scholarships, and its school-type chips come from Ghana schools only (so "Institutes and TAFE", an Australian-style category, no longer shows there). Same as the app and the web Schools page.
- App Home (`mobile` branch): the Ghana school-type chips included "Institutes and TAFE"; now left out, as the app's Schools tab already did.

### 21 Dec 2026, account deletion live (claude.ai)
- step306 applied (checked live: close_my_account trashes, purge cuts the Archive copy). App wording pushed to `mobile` (5da5886).

### 12 Dec 2026, store readiness (claude.ai)
- Audit: not ready for the stores. Owner chose to fix account deletion, screenshots, feature graphic, iOS setup and builds; Privacy page waits on the lawyer; iPhone only.
- step306 (NOT applied): the student's own Close account becomes Delete account: 7-day Trash (step223), then erased by purge-trash, and the Archive copy is cut down at once with the step293 core (payments kept). Supabase tool test timed out (confirmation never reaches the owner), so the owner runs `step306_self_delete_account_DRYRUN.sql` (ends with "TEST PASSED, rolled back") then the apply file.
- Website (this PR, merge only after step306 is applied): new public page /delete-account (Google needs a web link), footer link, Settings wording.

### 8 Dec 2026, Ghana programmes audit (claude.ai)
- Owner noticed UDS had no veterinary programme. UDS's own 2025/2026 programmes PDF lists BSc Veterinary Nursing (no DVM intake is advertised; the Department of Veterinary Medicine exists, so DVM was not added). The 13 Oct UDS load had skipped it and about 50 others.
- UDS: step300 (Vet Nursing), step301 (34 programmes: Economics, Journalism, French, Microbiology, Political Science, Sociology, History, 4 engineering degrees, 10 diplomas, nursing/MLS/PA top-ups, GEMP, post-diplomas, 3-year LLB), step302 (16 IDCL distance programmes at Tamale; 3-year LLB set to Evening). All applied by Claude at the owner's request. UDS now 214 programmes.
- Audit of every other local school against official sources only (school sites and PDFs, Nursing and Midwifery Council accredited list, KNUST/UCC/UEW brochures), 8 background agents, read-only. Raw results and the brief: `data/audit-2026-12-08/`.
- step303 (applied by the owner): 719 programmes, 694 requirements, notes with JHS subject options on 8 colleges of education, Tamale TU 4 top-ups Regular to Weekend, GCTU 2 renames (BSc Accounting with Computing; BSc Business Administration (Banking and Finance)). step304 (applied by the owner): 15 KNUST Obuasi Campus programmes with "(Obuasi Campus)" in the name and campus Obuasi, plus 15 cut-offs (step303 skipped them because the names matched main-campus rows).
- Owner decisions: non-tertiary (CTVET), professional and access courses go in at level Certificate (Kumasi TU non-tertiary diplomas carry "(CTVET)" in the name); colleges of education keep one "B.Ed. JHS Education" with subject options in its note; name-only programmes (no published requirements) are added anyway.
- Left out on purpose: the "Public Nursing and Midwifery Training Colleges (MoH)" entry's 7 programmes (same as NMTS Korle-Bu's), 2 Kumasi TU BTech top-ups that may duplicate existing rows, all "unconfirmed" items, Masters.
- step305 (applied by the owner, 24 added): owner agreed to add the 24 JHS subject programmes the 5 colleges' own sites list (they already store each JHS subject as a programme).
- Flagged, not changed: CK Tedam "BSc Network Science" and some UCC/UEW/Kintampo rows are no longer on official lists (`not_in_source` in the JSON files). Kintampo's 6 diplomas stored as Regular appear only as Sandwich on its site.

### 8 Dec 2026, outage fix: CDN cache (Claude Code)
- Cause of the 7 Dec 19:24 to 19:54 UTC outage (and smaller ones on 2 to 3 Dec): 119 IPs made 9,418 Supabase requests in one hour (about 79 each), 303 failed with 5xx. The database is the smallest size (2 workers, 384 MB cache, 60 connections; Free plan = Nano per Supabase docs, owner to confirm). Each visit downloaded the whole catalogue (8 requests), each auth event reloaded the account (7 requests), program search costs 0.05 to 2.8 s of CPU even when idle, and the browser retried failures 3 times.
- Fix (website only, no SQL, no edge functions): `api/catalog.js` and `api/rpc.js` serve schools_summary, scholarships_summary, search_schools, search_programs_c, program_fields and program_countries from Vercel's CDN (10 minutes, stale copy served while refreshing; errors not cached). Browser falls back to Supabase directly if the endpoint is missing. Visitors no longer request the full schools/scholarships tables (refused for anon anyway). No account reload on TOKEN_REFRESHED. claim_staff_invite once per tab after email confirmation. One retry after 1 to 2.5 s instead of 3 quick tries. vercel.json rewrite no longer catches /api/.
- Checked on the branch preview: an anonymous visit to /local/schools made 3 requests (all /api, second request a CDN HIT) and 0 to Supabase; 1,115 schools and 1,030 scholarships returned. Signed-in and staff paths not tested in a browser (no test login).
- Merged into main (a092909), production READY. Live check: /local/schools and /international/programs load with 0 direct Supabase calls (only /api); the function answers from dub1 (x-vercel-id ...::dub1::...).
- Faster search: step299 rewrites search_schools so matching programme groups are found by index first. The old one read every programme of every school (0.6 s in EXPLAIN for "computer science"). 22 test searches gave identical rows; International searches 3 to 5 times faster, Local about the same. search_programs_c left as is (2 to 18 ms warm; a rewrite did not help). The slow programme searches seen on 7 Dec were CPU contention under load, not the query itself.
- step299 applied by Claude at the owner's request (8 Dec ~11:45 UTC): check 597, still security definer, anon can execute. Live timings: nursing 25 ms, computer science 39, Health 26, engineering+Engineering+Masters 47 (were 71 to 177).
- Rate limit: owner asked for it, but the Vercel connector got 403 (no permission to change the firewall) and there is no Vercel CLI login. Owner added it in the dashboard and published it (8 Dec ~11:46 UTC, firewall version 2): rule "Rate limit /api per IP", path starts with /api/, 600 requests per 60 s per IP, fixed window, 429, no persistent action. Checked active by Claude; site still loads normally.
- Load test against production (8 Dec 16:03 to 16:10 UTC, from Claude's container): 450 mixed visitor requests in 59 s, all 200, 426 CDN HITs (95%), p50 63 ms; Supabase saw only 27 requests in that minute, 0 errors. Rate limit: one connection, 1,390 requests in 95 s gave 148 x 429 (first at request 803; counters are per region and fixed-window, so a little over 600 gets through). The 429 is text/plain, so the site's browser code falls back to Supabase directly for a blocked real user. Limit: an attacker rotating many IPs is not stopped by a per-IP rule (the container's own egress rotated over a pool of IPs).
- Whole-site browser test (8 Dec 16:12 UTC, 8 virtual visitors at once, not signed in, 34 steps each: every public page, searches, filters, page 2, detail pages, SAT test, pricing, login, signup): no page showed an error message; Supabase got 195 requests in the 2 minutes, 0 errors. Found and fixed (main 9efb708): programme detail made 4 database calls (2 always refused, 401) only to show "Sign in to see more", and getSchool asked visitors for the members-only schools table (401). Not changed: pricing reads plans and fx_rates directly (2 small calls each per visit); eligibility checks and signed-in pages not tested (no test account). Test scripts are not in the repo (one-off). Chosen because the busiest real shared IP on 7 Dec made 415/min under the old code (Ghana mobile networks share IPs). A blocked browser falls back to calling Supabase directly. Vercel is on Pro (owner, 8 Dec).
- Owner decisions: Supabase compute upgrade (not done) (paid plans include a $10 compute credit, which covers Micro at about $10/month, per supabase.com/pricing); faster program search (SQL, needs approval); functions moved to dub1 (Dublin, next to the database in eu-west-1) in vercel.json at the owner's request.

### 7 Dec 2026, evening, Sentry and database load (claude.ai)
- Sentry D and H resolved by Claude at the owner's request; both came back within minutes (see next point).
- vite.config.js: `build.modulePreload.polyfill: false`. The polyfill's preload fetch had no catch, so a dropped connection showed as unhandled "Load failed" (SCHOOLMATCH-J/K). Checked: the polyfill fetch is gone from the build.
- 19:05 to 19:35 UTC traffic spike: about 7,500 Supabase requests from 111 IPs (mostly GH). The database slowed: search_schools and search_programs_c up to about 8 s, statement timeouts, 504s, Auth 504s (Sentry D regressed, M, N, P). Back to normal by 19:35. Not fixed: compute size and the slow search RPCs (owner decision, section 8 "Supabase Pro or not").

### 7 Dec 2026, Local / International switch (Claude Code)
- Tester feedback: make the switch borders bright so people see it is a switch. App only (PR 13 into mobile, merged; the push publishes the preview): `ScopeSwitch` in `mobile/src/ui.js` is now one two-part toggle with a 2px brand orange border, chosen side green; header Ghana / Abroad pill border is 2px orange instead of 1px grey. Website not changed: it has no Local / International toggle in the header (side is picked on the start page).

### 7 Dec 2026, security audit (Claude Code)
- Done: Email OTP Expiration 1800 s and both email templates pasted (owner). Sign-up note corrected (PR 10): users cannot change their name; phone is on Profile, password in Settings. App got the same note and 30-minute wording (PR 11 into mobile, preview published by the push).
- PR 8 merged and deployed by Vercel project jamba (production). step298 applied by the owner (check: timestamp with time zone, true). Old Vercel project "schoolmatch" deleted by the owner, yet it still built a PR 9 preview at 13:04 UTC (see section 2).
- Two Supabase settings look alike: "Email OTP Expiration" (Sign In / Providers > Email) is how long email codes and reset links work; "Access token expiry time" (Sessions) is how long a signed-in session token lasts before refresh. Supabase's 3600 recommendation is for the access token; for email OTP it only advises under 1 hour, so 1800 fits.
- Read-only audit, report in project files `security/security-audit-2026-12-07.md`. Weekly (Mondays 09:30 UTC) and monthly (1st, 09:40 UTC) read-only security check scheduled tasks created with the owner's yes. No Supabase Pro, so leaked-password check and backup restore test are dropped. Vercel firewall stays in log mode until the logs are reviewed (owner).
- Finding 1: anon can call `discard_unconfirmed_signup`, so anyone could cancel someone else's unfinished sign-up. step298 (not run) clears an unfinished sign-up only once it is 30 minutes old and returns the time a fresh start is allowed. The sign-up code page then explains that the first try's details and password are kept, what can be changed in Settings, and that date of birth and parent details cannot. Codes and reset links now say they work for 30 minutes (needs the Supabase OTP expiry set to 1800 s). Mobile app not changed yet (same rpc in mobile/src/lib/api.js; old app keeps working, without the note).
- Other findings, not acted on: unused Supabase service role, JWT secret and Postgres password stored in Vercel env; react-router 2 high advisories (SSR only, fix 7.18.5); OTP expiry was over 1 hour.

### 7 Dec 2026, later (claude.ai)
- Process changes after the switch mix-up (owner approved): (1) preview publishes automatically on push to `mobile`, both platforms, newest wins (mobile branch, workflow validated with Expo); (2) `scripts/session-check.sh` lists side-branch work, newest commits and newest SQL steps; (3) `CLAUDE.md` on main and mobile: start-of-session check, end-of-session merge or record, no hand publishing, no branch deletes; (4) the project doc is now a pointer, this file is the only handoff. The both-platform publish of cc68d2e finished 12:36 (Android and iOS updates).
- Previews publish for both platforms from 7 Dec (owner: Android phones get Android, iPhones get iOS). CORRECTION: Claude first said every earlier preview was Android only; wrong. The Expo run list shows the 2 Dec (db0c862) and 4 Dec (a8fe2e5) publishes came from the iOS-setup branch and published BOTH platforms, so the iOS tester saw the app on his iPhone. All other publishes (including 7 Dec ones before cc68d2e) were Android only, so the iPhone stayed on the 4 Dec version until the 7 Dec both-platform publish. Not confirmed yet: whether App Store Expo Go supports SDK 58. If not, iOS testing needs a TestFlight build.
- iOS: the app code is shared, but nothing has been seen on an iPhone yet (previews publish Android only). Platform-specific code: fixed top padding 60 on iOS (ui.js topPad; not checked on notch / Dynamic Island phones), keyboard padding on iOS, and the Android back button (iPhones use the on-screen Back links). Test on an iPhone or the iOS simulator before the App Store step.
- MISTAKE, fixed: the Ghana / Abroad header switch, the "Studying abroad? / Studying in Ghana?" Home card, the one-time tip and the remembered choice (401aab2, Claude Code, 4 Dec) lived only on branch feat/mobile-scope-switch and had been published to Expo Go from feat/mobile-scope-switch-ios (a8fe2e5, both platforms). It was never merged into `mobile` and not in any handoff. The 7 Dec publishes from `mobile` replaced it on the owner's phone. Merged into mobile (64030d9) and republished. The owner was not told beforehand because Claude did not check side branches; rule added in section 6.
- Owner pasted the updated confirm-signup and reset-password templates into Supabase (12:16 UTC).
- step297 applied by the owner (GIST and Korea University photos, check true).
- Parent links: owner agreed to change nothing. Instead, every place a code or link can be sent again now says a new one cancels the one before and to use the newest: website sign-up code page, forgot password, Profile Confirm codes, staff Email parent / Create link (main 8e6e10d); app sign-up code, forgot password, Profile Confirm (mobile 829286d); Supabase email templates confirm-signup and reset-password (owner pastes them); parent-confirm email and SMS, contact-confirm SMS and email (not deployed). Supabase keeps one sign-up and one reset token per user, and verify_codes keeps one row per user and channel, so the wording is true.
- Other-language Wikipedia run: only 2 usable photos (GIST, Korea University) -> step297. SUNY Korea and Eikei pages have no free images; 5 titles did not exist.
- step296 applied by the owner (5 descriptions, check shows true). My plan confirmed working on his phone.
- step296 written (not run): descriptions for Mason Korea, Ghent Global Campus, Utah Asia Campus, SUNY Korea and Eikei, written in Claude's own words from each official site (facts the pages state only); credit "Description: Jamba, from the school's official website (...)". Fills empty only.
- Asia script: `python fetch_school_media_asia_retry.py other` tries Korean, Japanese and Chinese Wikipedia titles (images only, no description) for 10 schools still missing a logo or photo; writes asia_other_wiki_media.csv. Only the SUNY Korea title was confirmed to exist.
- step294 applied by the owner (2 `clean_phone` triggers present). step289 still not run (waits on Hubtel).
- Asia retry run by the owner. step295 built (main) from asia_retry_media.csv, checked by hand: Eikei left out (title redirected to "Hiroshima Prefecture"), Harbin logo left out (it is a campus photo), Meiji Gakuin description cut at a whole sentence, logo credits start "Logo:". 4 Korean branch campuses have no Wikipedia page. Tested on local Postgres with the live empty-field flags: fills only empty fields.
- 2-step code boxes (web MfaChallenge and MfaSettings, main 4f44813; app MfaChallenge, mobile 44bac15) now keep digits only, at most 6. Before, the box allowed 7 characters (so "123 456" with a space fits), which also let 7 digits in; Supabase then refused the code. The email sign-up code boxes were already limited to 6.
- Before 7 Dec the app saved phone numbers as typed (only trimmed); the website already checked them.
- Parent links: advised NOT to change. The only case seen (28 Nov) was staff pressing Email parent twice; the expired page already says a newer link may have replaced it. One working link at a time is the safer default. The other one-time codes (sign-up email code, SMS and Confirm codes in verify_codes) also keep only the newest code.
- Extra data (Fudan, SJTU, KAIST, Keio master's) waits until everything else is done (owner).
- step295 applied by the owner; his check matches the expected numbers exactly: China 17 schools / 4 logos / 16 photos / 17 text, Japan 39 / 25 / 38 / 38, South Korea 12 / 7 / 4 / 8. Still missing: most Chinese logos (no free-licence file on Commons), 4 Incheon branch campuses (no English Wikipedia page; Korean Wikipedia has pages, e.g. SUNY Korea, not checked for free images), Eikei. Options given to owner: Korean Wikipedia pass via the script, descriptions written from official About pages, logos/photos only from official brand or press pages with permission.

### 7 Dec 2026 (claude.ai)
- Handoffs merged into this one file; `CLAUDE.md` added on `main` and `mobile` so Claude Code reads it; project doc now holds the same text.
- Mobile: My plan menu item opened the current tab (Schools) because `plan` was missing from `PAGES` in Shell.js. Fixed (mobile a9a53e5). Phone rules (`src/lib/phone.js`, copied from web) on sign-up (own and parent phone) and Profile. The first Expo run failed because phone.js was not committed; fixed in b9e8449 and republished.
- Asia retry script extended with the 16 schools from step227 (main e7f2067). All 46 Asian schools still miss at least one of logo, photo, description.
- step294 written (main 22be1b3), not run: `normalize_phone()` mirrors `src/lib/phone.js`; trigger `clean_phone` on profiles and parent_contacts cleans a new or changed number and refuses an invalid one. Covers sign-up, Profile, staff edits and staff-created students. Existing numbers untouched until changed.
- Parent links, what it would take to stop new links cancelling old ones: one change in `issue_parent_token` (drop or narrow the `update public.parent_confirmations set expires_at = now()` line, for example only expire links of the same method, or keep the newest 3). `confirm_parent_token` must still refuse once the parent has confirmed (check before changing). No front-end change except the "expired" wording. It is a function change, so it needs the owner's approval. Trade-off: more live links at once means more ways in if an email is forwarded.
- Telegram setup checked (section 5): working.

### 1 to 4 Dec 2026 (Claude Code)
- step290 (applied): faster catalogue. Programme counts stored per school, Ghana programmes fetched in one call, views refreshed only when data changed, school and scholarship lists paged past the 1000-row cap. Mobile 05ea494 loads the eligibility list in one call.
- step291 and step292 (applied): Telegram alerts (database checks, staff role changes, Sentry errors, payments, failed builds, site down). Function `telegram-alerts`, verify_jwt off.
- step293 (applied): Archive "Delete permanently" for owner and super_admin, payments kept, reason required; staff-users `/purge-archived` removes leftover document files.
- `.claude/agents/incident-triage.md` added (incident triage agent).

### 1 Dec 2026
- App search follows the Local/International switch; results ranked by name match. My plan page (status only). Trial-ended notice by email and SMS in plan-reminders (not deployed). Store rule chosen: no prices or payment links in the app.

### 30 Nov 2026
- Hubtel chosen. D6 built: contact-confirm function (email OR phone confirms a new account; the other can be confirmed later on Profile), step289 (verify_codes, sms_log). SMS hooks in welcome-email, plan-reminders, parent-confirm, staff-users refund email. Field boxes are type-or-pick (ComboBox). Contract hardened (both versions).

### 29 Nov 2026
- Staff roles live (step286): Mary Alorh owner, Edward super_admin, Caleb admin; role alert emails. Scholarship check files 228 to 288 run (1,030 rows). Sign-in shows WhatsApp/email/call help for disabled accounts. Deliverables renumbered (D1 to D6 as in section 4).

### 28 Nov 2026
- D10/D3 staff person page and Record refund (step219), refund email. Parent emails for under-18s and the Reject button (step224, step226). Files 1 to 6 of new countries and media applied (steps 220 to 227). Phone rules in the website forms (src/lib/phone.js).

### Before 28 Nov
- See git history, `mobile/HANDOFF.md` on `mobile`, and the project docs `claude/mobile-app-handoff-2026-11-13.md` and `claude/d10-staff-customer-page-spec-2026-11-28.md`.
