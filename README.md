# OJTfolio

**Start with [supabase/AUTH.md](supabase/AUTH.md)** to enable student registration, email confirmation and sign-in. Use the two Supabase values in .env.local and add the callback URL to Supabase Auth. No new SQL is needed for sign-in. Until you configure Supabase, you can use Explore demo with fictional data.

This release uses Supabase Auth for student accounts and browser storage for portfolio data. Use a personal device. Earlier unowned local data stays separate. Export any important files from the previous build before switching versions.

## 1. Run it locally

Use Node.js 24 LTS and npm. From the extracted folder run the following.

```sh
npm ci
npm run dev
```

Open http://localhost:3000 in a current Chrome or Edge browser. The install script copies the matching PDF.js worker into public/. If you install with scripts disabled, run `node setup.mjs`. For a production check, stop the development server and run `npm run check`, `npm run build` and `npm start`. Use HTTPS outside localhost for browser APIs.

### Windows EPERM while renaming a Next.js manifest

Windows sometimes blocks the replacement of a file under `.next/dev/server`. The retry count does not identify the process. Stop this project's development servers with Ctrl+C, open PowerShell in the folder containing package.json, and rename the generated cache before starting again.

```powershell
Rename-Item -LiteralPath .next -NewName (".next-backup-" + (Get-Date -Format yyyyMMdd-HHmmss)) -ErrorAction Stop
npm run dev
```

If renaming fails, search for `server-reference-manifest.js` under Resource Monitor → CPU → Associated Handles. Close the application holding this project's file and retry the rename. If the Desktop folder is managed or synced, use a writable local development directory such as `C:\Users\your-name\source\OJTfolio`. Keep your own .env.local file. Leave .next and node_modules out of a fresh copy and run `npm ci` before starting it. Use the same localhost port to access any browser-local data. No Supabase reset is needed.

## 2. Follow one week end to end

1. Select Explore demo or open the sample from the account menu. Open Week 5, go to Review and finalize. The total rises from 160 to 184 because only finalized weeks count. Download both Word forms. Blank supervisor fields are intentional.
2. Return to that week and upload a PDF or image for each reviewed form. For testing use public/examples/A1.pdf and B1.pdf. Those files are explicitly unsigned examples. A scan replaces just its own generated section. The app does not verify signatures. The original Word download remains available.
3. Download the blank Appendix C Word form from the sign-in page or Documents. Under Documents, choose **Fill from profile** to use saved details and optionally enter the evaluation dates. Have the supervisor complete and sign the form. Scan it, then use Documents → Upload document → Appendix C and choose the evaluation month. Only uploaded copies enter the portfolio. The next upload for that month replaces the previous one. Use one multi-page PDF per scan or month. Keep the originals. Additional supporting files can be uploaded separately.
4. Open Preview portfolio and choose a section, or open a file under Documents and select View in portfolio. Four pages shows consecutive sheets. Click any sheet to enlarge it. Save PDF or Save Word. The contents page reflects actual page numbers and skips absent attachments. Review all pages before printing. The Word portfolio uses fixed page images rendered locally at 180 dpi. Text inside these images cannot be edited or searched in Word. Use the individual DOCX forms for editing. Prefer signed scans for the final copy.
5. Sign in to open your own portfolio. If you are signed in and viewing the sample, use the account menu → Open my own portfolio. Complete your student and placement details and save. Use the same menu to edit front matter. The demo is isolated. The Documents page can override the generated title page, acknowledgement and host profile with prepared copies.
6. Start a new weekly report. In A enter the monitoring date and reflection. In B use one day per date and one group per type of work. Hours belong to each group. Type one task per line. Use Save draft before closing. To revise a finalized week, keep a copy of any scans, remove those scans, and reopen the week as a draft.
7. Check off requirements only after meeting them at school. Adviser review and submission happen outside this app. The checklist is manual, including the weekly and monthly items. Use the upload counts to cross-check. The app does not infer holidays or enforce a complete schedule.

**Local storage is temporary.** Records belong to this browser profile and origin. They do not follow you from the hosted preview to localhost. Clearing site data, storage eviction, ending a private session or losing access to the preview can remove access to your data. Do not use shared computers for actual records. Avoid simultaneous editing in multiple tabs. Keep your original scans and download copies regularly. The student account alone cannot restore a lost local portfolio. Drafts require an explicit save.

## 3. Trace the code

| File | Responsibility |
| --- | --- |
| lib/model.ts | Profile, weekly tasks, hour totals, checklist groups, sample records |
| lib/store.ts | Browser database, example and personal workspace selection, file downloads |
| app/page.tsx | Sign-in, registration, verification instructions and session checks |
| app/api/auth/route.ts | Supabase registration, login, resend, logout and session endpoint |
| app/auth/confirm/route.ts | Email verification callback |
| lib/auth-server.ts | Supabase server client, confirmation checks and cookie handling |
| app/Workspace.tsx | Dashboard, forms, navigation, checklist and document management |
| app/Forms.tsx | Draft and finalization rules, profile and upload validation |
| lib/word.ts | JSZip and WordprocessingML edits to the three supplied templates |
| lib/portfolio.ts | PDF assembly with pdf-lib and fontkit, scan precedence and contents |
| lib/portfolio-word.ts | Word portfolio with one fixed picture per sheet |
| app/Preview.tsx | PDF.js rendering, page navigation and download |
| supabase/001_student_portfolios.sql | Proposed database and private file policies for the next stage |

The Word forms in public/templates use bookmarks prefixed with `ojt_` to fill the ruled fields. Keep their names and the adjacent formatted text runs when editing the templates. The last table holds the weekly report, job log, or evaluation. The blank monthly form is publicly downloadable at `/templates/Appendix-C.docx`. Keep personal information out of public templates. Prefilled copies are generated in the browser. The weekly From and To fields use the week dates. Appendix A uses the monitoring date and B shows the week as the rating period. The generated PDF shares these values through `appendixFields` in lib/model.ts. Uploaded scans are preserved. If your institute revises the forms, compare their structure, update lib/word.ts and test multi-page exports before replacing them. Original template metadata was cleared. Confirm permission before redistributing institutional forms and branding.

## 4. Confirm the school requirements

The supplied follow-up outline controls the three checklist groups and assembly order. Proof of Acceptance and Acceptance Letter stay separate. The introduction consists of Title Page, Acknowledgement, Host Training Establishment Profile and a generated Table of Contents. Extra files follow the three sections. Empty acknowledgement or profile text yields a heading until you enter text or upload a replacement.

The supplied 2024 manual, printed pages 5, 11–12, 15–16 and 34, informs the editable 486-hour default, extra reminders, paper size, signature and reporting workflow. Verify your program, batch, host arrangements, logo requirements and current forms with an adviser. The app covers one placement per portfolio. Additional manual items are separate from the supplied outline.

The Word templates retain their Letter page size and school header and footer. The portfolio PDF and DOCX use long bond paper (8½ × 13 inches), a 1½-inch left content margin and a 1-inch right margin for generated text. Each supporting page is scaled proportionally under the letterhead and requirement title. Its original remains available in Documents. A custom title page, acknowledgement or host profile retains its own full-page design. Liberation Sans is used in the PDF as an Arial-compatible font. The cover follows the screenshot and uses the template footer. Supply your own approved title page if school and ICS logos are required. Confirm fonts and physical margins before binding. Uploaded images need captions where applicable. Include captions inside uploaded photo PDFs. For reliable imports, flatten annotations and signatures to visible page content before uploading. Digitally signed originals must be retained separately. Check unusual fonts, rotated scans and long reports in the preview. The browser needs enough memory for all attachments, with a 25 MB limit per file.

## 5. Extend verified accounts with portfolio sync

1. Follow [the Supabase setup guide](supabase/SETUP.md). Run the SQL files in order, copy .env.example to .env.local, then run the connection check. The app still uses local browser storage until the integration steps below are complete.
2. The app uses HTTP-only cookies. Add database and Storage calls on the server using the verified signed-in user and the publishable key. Never accept an owner ID supplied by the browser as proof of identity.
3. Start with profile persistence only. Map each account to its own portfolio. Replace the personal branch of lib/store.ts with a repository that loads the profile and checklist. Keep sample data local. Test with two accounts. Account B must be unable to read or update A’s rows even if it knows an ID.
4. Persist weeks individually. Validate dates, overlaps, hours, ownership, snapshot freezing and transitions on the server. Add a database exclusion constraint or transactional check for overlapping periods. Store the student and host snapshot at finalization. Use optimistic concurrency to prevent stale edits. The starter SQL enforces ownership and uniqueness, not every business rule.
5. Upload files to the private bucket using paths like user-id/portfolio-id/random-uuid.pdf. Validate content, size and access on the server. Scan files before processing. Store metadata only in documents. Use month-start dates for C. Save new objects under new keys, commit the row change and only then clean up old objects. Use short-lived signed URLs or authenticated downloads. Verify that a second user cannot list, download, replace or delete another user's files.
6. Before a pilot, decide retention, deletion, backup and incident procedures with your school. Add an explicit opt-in import if moving browser data into accounts. For large portfolios, move assembly to an authenticated background job with temporary storage and cleanup. For fully editable reports with identical layouts in the assembled PDF, render finalized DOCX forms with an isolated office converter and approved fonts before merging.
7. Only add adviser access if the school wants a digital review workflow. Model explicit assignments, submitted versions, timestamps and feedback. Grant narrowly scoped access to assigned submissions. Do not expose all student portfolios to a shared role.

## 6. Regression checks

Run `npm test` for model checks, then `npm run check` and `npm run build`. Test draft restoration, date overlap rejection, multi-line tasks, hour totals, reopen and re-finalize, Word output in the school's actual editor, scan replacement, Appendix C replacement, and page numbers after multi-page uploads. Verify a second browser starts empty in personal mode. Check that clearing the demo never changes the personal record. Test with fictional data before any real student records.
