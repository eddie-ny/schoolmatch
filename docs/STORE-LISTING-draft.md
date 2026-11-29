# Jamba app: store listing and privacy answers (draft, 29 Nov 2026)

Draft for the owner and client to check before uploading. Based on what the app code actually does (branch `mobile`, commit fc428b0). Nothing here mentions prices or paying on the website: both stores forbid pointing to another way to pay, in the app and in the store listing (Apple 3.1.1, Google Play Payments policy). Not legal advice.

## 1. Listing text

**App name** (Google max 30, Apple max 30): `Jamba: Schools & Scholarships` (29)

**Short description** (Google, max 80): `Find schools, programmes and scholarships your WASSCE or SAT results can reach.` (79)

**Apple subtitle** (max 30): `Find where your results fit` (27)

**Full description** (Google max 4,000; Apple max 4,000):

> Choosing where to study is one of the biggest decisions you will make. Jamba shows you the schools, programmes and scholarships your results can really reach, in Ghana and abroad.
>
> SCHOOLS AND PROGRAMMES
> - Universities and colleges in Ghana, the USA, the UK, Canada and Australia, plus some in China, Japan and South Korea
> - Search programmes by field, level and country
> - School pages with admission requirements, entry rules and official links
>
> CHECK YOUR ELIGIBILITY
> - Ghana: enter your WASSCE grades to see your aggregate and how you match each programme
> - Diploma or HND holders and Masters applicants: check top-up and masters entry
> - International: use your WASSCE grades, SAT score and English test (IELTS, TOEFL or Duolingo)
>
> SCHOLARSHIPS
> - Fully and partly funded scholarships, with who can apply, deadlines and official links
>
> MORE
> - Save the programmes you like and come back to them
> - Keep your documents in one private place
> - Try a short SAT practice test
>
> New accounts start with a 24-hour free trial of every feature. Under 18? A parent or guardian confirms your account.
>
> Jamba uses official school and funder pages. Always check the school's own page before you apply.

(Checked 29 Nov 2026 in the database: programmes in the USA 48,905, UK 20,579, Australia 9,966, Canada 8,381, Ghana 2,708, China 218, Japan 152, South Korea 59. Update this line if countries change.)

**Category:** Education. **Contact:** info@inbox.jambaconsult.com, +233 20 565 8716. **Website:** https://jambaconsult.com. **Privacy policy URL:** https://jambaconsult.com/privacy (both stores require it).

**Screenshots to take on a phone** (Google: at least 2, Apple: required sizes for iPhone 6.7" and 6.5"): Home, Programs list with a field picked, a Program page, Eligibility result, Scholarships list, SAT test result.

## 2. Google Play: Data safety form

Answers from the app code. The app has no ads, no analytics, no crash reporting and no location, contacts or camera access.

| Data type (Google's names) | Collected? | Why | Optional? |
|---|---|---|---|
| Personal info: Name | Yes | Account management, App functionality | Required |
| Personal info: Email address | Yes | Account management (sign-in code) | Required |
| Personal info: Phone number | Yes | Account management | Required at sign-up |
| Personal info: Other info (date of birth, gender, school attended, funding, study plans; parent or guardian name, phone and email for under 18s) | Yes | App functionality, Account management | Date of birth required; the rest optional except parent details for under 18s |
| Files and docs (uploaded documents) | Yes | App functionality | Optional |
| App activity: Other user-generated content (saved programmes, exam results and scores) | Yes | App functionality | Optional |
| Financial info | No (payments are not in the app) | | |
| Location, Contacts, Photos and videos, Audio, Health, Messages, Calendar, Device IDs | No | | |

- **Shared with third parties:** No. Supabase (database, sign-in, file storage) and Resend (account emails) process data for Jamba as service providers, which Google does not count as sharing.
- **Encrypted in transit:** Yes (HTTPS only).
- **Can users ask for their data to be deleted?** NOT YET, see section 6. Checked 29 Nov: the app's "Close account" (`close_my_account`) only disables and bans the account; nothing is ever erased. Only staff Delete puts an account in the 7-day Trash, after which the hourly `purge-trash` job erases it (a private copy is kept in the Archive and payment records are kept).

## 3. Apple: App Privacy ("nutrition label")

- **Data used to track you:** None.
- **Data linked to you** (all for App Functionality, Account management is covered by App Functionality): Contact Info (Name, Email Address, Phone Number), User Content (Other User Content: documents, saved programmes, results), Other Data (date of birth, gender, study details, parent or guardian contact).
- **Data not linked to you:** None.
- Apple also requires account deletion inside the app for apps that create accounts (guideline 5.1.1(v)): "Close account" must delete the account, not only disable it. OWNER TO CONFIRM, same as above.

## 4. Age and audience (needs a decision)

- The app accepts under 18s with a parent's confirmation. On Google Play, choosing an audience that includes 13 to 17 brings the Families policy into play; choosing 18+ only would mean turning away under 18s in the app. Apple age rating questionnaire: no violence, no gambling, no user-to-user contact, so it should come out as 4+ (owner to answer the questionnaire).
- Decision needed: target 13 to 17 as well as adults, or adults only?

## 5. Accounts the client needs

- Google Play Console developer account (one-time fee; I last knew it as USD 25 but cannot confirm today's fee: check Google's sign-up page).
- Apple Developer Program (yearly fee; I last knew it as USD 99 but cannot confirm today's fee: check Apple's page). Only if an iPhone version is wanted.
- Both in the client's (Jamba's) name, not a developer's.

## 6. Account deletion: what exists and what the stores need (checked 29 Nov 2026)

- **Student taps Close account (app or website):** `close_my_account` sets `disabled_at` and bans sign-in. The account stays forever. Not erased.
- **Staff Delete (website staff area, step223, applied by the owner 28 Nov):** moves the account to the Trash (signed out, blocked, hidden). A super admin can restore it within 7 days. After 7 days the hourly cron job `purge-trash` (edge function `purge-trash`) calls `purge_trashed_account`: erases the account, keeps a private copy in the Archive, keeps payment records, removes uploaded files.
- **Stores:** Apple 5.1.1(v) wants account deletion started inside the app; Google wants an in-app way plus a web page to ask for deletion. A disabled-only account does not meet that.
- **Simplest fix (needs owner approval, function change):** make `close_my_account` also set `trashed_at = now()`, so a student's own Close account goes through the same 7-day Trash and is then erased by the existing job. Change the Close account wording in the app and website to say the account and files are erased after 7 days and can be restored by contacting Jamba before then. The Privacy page then needs to say what the Archive copy and payment records keep, and for how long (lawyer item).
