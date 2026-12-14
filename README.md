# OJTfolio

**Start with [supabase/AUTH.md](supabase/AUTH.md)** to enable student registration, email confirmation and sign-in. Use the two Supabase values in .env.local and add the callback URL to Supabase Auth. No new SQL is needed for sign-in. Until you configure Supabase, you can use Explore demo with fictional data.

Personal workspaces use Supabase PostgreSQL and private Storage. Follow [the installation guide](supabase/CLOUD.md) and run migrations 004 and 005 before signing in.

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
5. Sign in to open your own portfolio. If you are signed in and viewing the sample, use the account menu → Open my own portfolio. Complete your student and placement details and save. Use the same menu to edit front matter. The demo is isolated. The Documents page can override the outer cover, acknowledgement and host profile with prepared copies. The separate inner title always comes from the student profile.
6. Start a new weekly report. In A enter the monitoring date and reflection. In B use one day per date and one group per type of work. Hours belong to each group. Type one task per line. Use Save draft before closing. To revise a finalized week, keep a copy of any scans, remove those scans, and reopen the week as a draft.
7. Check off requirements only after meeting them at school. Adviser review and submission happen outside this app. Edit lib/checklist.ts to set required counts. By default A and B each require 16 distinct finalized weeks with scans. DTR and C each require four distinct months. Other documents require one file and offline reminders stay manual. These are example targets. Assign missing DTR months in Documents → Edit month or replace. Click Save month to keep the original file. The app does not infer holidays or enforce a complete schedule.

**Import existing data** in the original browser before your first cloud save. The sample workspace stays separate.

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

The supplied follow-up outline controls the three checklist groups and assembly order. Proof of Acceptance and Acceptance Letter stay separate. Print the outer cover separately for soft binding. Only the outer cover has the logo footer. Previously uploaded Title Page files now replace that cover. The introduction consists of the inner Title Page (i, number hidden), Acknowledgement (ii), Host Training Establishment Profile (iii) and a generated Table of Contents (iv). Longer sections shift the subsequent page numbers automatically. The preview navigation counts physical sheets including the cover. Printed numbering excludes it. All three requirements groups have a dedicated divider, including empty groups. The Initial Requirements divider counts as page 5 in the standard layout and hides the printed number. Later dividers have the usual number and rules. In Documents → Upload document → OJT Accomplishment Pictures, choose one or more JPG or PNG files and type a description of up to 140 characters for each. The portfolio places up to two images on each sheet in selection order. Previously uploaded PDF albums are preserved. Under Documents → Upload document, choose Host company logo for a JPG or PNG to display above the generated host profile. A full host profile upload takes precedence over the logo and profile text. Extra files follow the three sections. Empty acknowledgement or profile text yields a heading until you enter text or upload a replacement.

The supplied 2024 manual, printed pages 5, 11–12, 15–16 and 34, informs the editable 486-hour default, extra reminders, paper size, signature and reporting workflow. Verify your program, batch, host arrangements, logo requirements and current forms with an adviser. The app covers one placement per portfolio. Additional manual items are separate from the supplied outline.

The Word templates retain their Letter page size and school header and footer. The portfolio PDF and DOCX use long bond paper (8½ × 13 inches), a 1½-inch left content margin and a 1-inch right margin for generated text. Each supporting page is scaled proportionally under the letterhead and requirement title. Its original remains available in Documents. An uploaded cover, acknowledgement or host profile retains its own full-page design, including any headers, footers and page numbers. Liberation Sans is used in the PDF as an Arial-compatible font. The cover follows the screenshot and uses the template footer. Supply your own approved cover if additional logos are required. Confirm fonts and physical margins before binding. Uploaded images need captions where applicable. Include captions inside uploaded photo PDFs. For reliable imports, flatten annotations and signatures to visible page content before uploading. Digitally signed originals must be retained separately. Check unusual fonts, rotated scans and long reports in the preview. The browser needs enough memory for all attachments, with a 25 MB limit per file.

## 5. Account storage

See [cloud setup](supabase/CLOUD.md). The Next.js route in app/api/portfolio/route.ts validates the session and uses the student's Supabase permissions. lib/cloud.ts loads personal records and uploads new files. PostgreSQL applies profile, checklist, week and document metadata changes in one transaction. The browser keeps the sample workspace separate. Keep original scans and check your school's retention and privacy requirements before collecting student records.

## 6. Regression checks

Run `npm test` for model checks, then `npm run check` and `npm run build`. Test draft restoration, date overlap rejection, multi-line tasks, hour totals, reopen and re-finalize, Word output in the school's actual editor, scan replacement, Appendix C replacement, and page numbers after multi-page uploads. Verify a second browser starts empty in personal mode. Check that clearing the demo never changes the personal record. Test with fictional data before any real student records.
