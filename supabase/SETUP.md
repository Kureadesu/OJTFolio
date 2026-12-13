# OJTfolio Supabase setup

Use this kit with a **new hosted Supabase project**. It also supports an existing project where you installed the original OJTfolio 001 file. No CLI, database password or paid plan is required for this setup. Supabase creates the PostgreSQL database for you.

This prepares the database and private Storage bucket. The current OJTfolio interface still saves to IndexedDB. Setting environment variables alone will not add sign-in, sync browser data or upload files to Supabase.

## 1. Create or select the project

Open https://supabase.com/dashboard and choose **New project**. Pick a region near your users and keep the database password in a password manager. Wait for the project to finish provisioning. A dedicated development project avoids conflicts with existing tables and policies.

## 2. Run SQL in order

Open **SQL Editor → New query** in that project. Paste each whole file into a separate query, then select **Run**. Use the dashboard's default administrator role. There are no placeholder IDs to edit.

| File | When to run | Expected result |
| --- | --- | --- |
| 001_student_portfolios.sql | Once on a fresh project | Creates three tables, owner policies, unique indexes and the private ojt-files bucket |
| 002_permissions_and_indexes.sql | After 001, including earlier OJTfolio installations | Limits client permissions and adds search indexes. Safe to run again |
| 003_verify.sql | Last, and whenever you want to recheck | Read-only report with 13 PASS rows for a fresh installation |

If you already ran the original OJTfolio 001 successfully, **skip 001**. Run 002 and 003. If unsure, run 003 first. Do not drop existing tables or delete the bucket to resolve a naming conflict. If a project contains unrelated tables with these names, use a separate project.

For the first two queries, a success message with no returned rows is normal. In the last query, investigate FAIL rows before using the app with real data. REVIEW means another policy exists. Check whether it grants broader access to these records or to ojt-files. A policy for a different bucket may be fine. The checks inspect configuration, so use two test accounts to verify real access after integrating login.

## 3. Configure Next.js

From the setup ZIP, copy the supabase folder and .env.example into your project beside package.json. If you downloaded the complete updated project, these files are already there. Keep any existing .env.local and merge the two settings by hand if necessary.

For a new local file on Windows PowerShell run the following from the app root.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

On macOS or Linux use `cp -n .env.example .env.local`.

In Supabase open **Connect** and copy the project URL and publishable key. The key is also available in **Project Settings → API Keys → Publishable keys**. Create a publishable key there if needed. Edit .env.local with your own two values.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

Use the base project URL without /rest/v1. Both values are visible to browsers. Never put a secret key, service_role key, database connection string or database password in NEXT_PUBLIC_ variables. Keep .env.local out of version control and out of public/. If you deploy later, set the same two public values in the hosting dashboard and rebuild.

## 4. Check the connection

From the app root with Node.js 24 run the following. The checker uses built-in fetch and needs no extra packages.

```sh
node --env-file=.env.local supabase/check-connection.mjs
```

Expect one PASS for Auth and three PASS lines for blocked anonymous reads. The checker contacts your project's Auth settings and Data API without logging in. It requests zero rows. An HTTP 401 or 403 with PostgreSQL code 42501 for a table is expected because signed-out clients have no privileges. If a different response appears, confirm the project URL, publishable key and Data API configuration. After SQL changes, allow a few seconds for the API schema cache to refresh.

When you change .env.local restart the Next.js process. On a fresh app checkout use `npm ci`, then `npm run dev`.

## 5. How the prototype maps to the database

| App data | Supabase location |
| --- | --- |
| Student, host and title page fields | portfolios.profile as a JSON object using the keys in lib/model.ts |
| Manually completed requirement keys | portfolios.checklist as text[] |
| Weekly A and B | One weeks row per portfolio and week number. A uses reflection and monitoring_date. B uses days as a JSON array of dates and task groups |
| Finalized report | Set finalized_at and snapshot together. snapshot holds the profile used at finalization |
| Reviewed A and B scans | documents.category A or B with week_id. Maximum one of each per week |
| Monthly supervisor evaluation | documents.category C with period set to the first of the month, such as 2026-12-01 |
| Supporting files | documents with a matching category from lib/model.ts. Use SQL NULL for unused week_id and period |
| Uploaded bytes | Private ojt-files bucket with object keys like USER_UUID/PORTFOLIO_UUID/FILE_UUID.pdf |

Use the signed-in user's UUID for the first folder. Store the object key in documents.path. Keep the original name in filename. The bucket accepts PDF, JPEG and PNG up to 25 MiB each, subject to your project's global limit. Removing metadata does not remove stored bytes. Manage file replacement and deletion through the Storage API.

## 6. What remains for app integration

Keep anonymous sign-ins disabled for a student-only deployment. In **Authentication → Providers** enable Email for the planned sign-in flow. For local testing set **Authentication → URL Configuration → Site URL** to http://localhost:3000 in your development project. Use your real site URL in production.

When adding Next.js sign-in, install `@supabase/supabase-js` and `@supabase/ssr`. Implement session handling and replace the personal workspace branch in lib/store.ts with authenticated database and Storage calls. Keep the sample workspace local. The database permits each authenticated owner to edit their own records. It does not validate supervisor signatures, implement adviser access, lock finalized records or enforce the app's full task validation. Add those rules before a school pilot. Test with fictional student accounts before using personal documents.
