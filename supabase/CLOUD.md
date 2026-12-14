OJTfolio • Supabase portfolio storage

This patch is for the previous OJTfolio release with the soft-binding cover and
photo captions. Back up your project and export important documents first.
Keep the original browser data and your existing .env.local file.

1. Stop Next.js. Place Cloud.patch alongside package.json, open a terminal in
   that directory and run the following commands, stopping if the check fails.

   git apply --check Cloud.patch
   git apply Cloud.patch

   If your code differs, merge with the full release instead. The SQL files
   are also included in this ZIP for convenience.

2. In your existing Supabase project, open SQL Editor. If you previously ran
   001 and 002, run only 004_cloud_save.sql. If you have Auth users but none
   of the OJT tables, run 001_student_portfolios.sql, 002_permissions_and_indexes.sql,
   then 004_cloud_save.sql. Run 003_verify.sql to check the base setup.
   Do not rerun 001 on existing tables. If 004 finds multiple portfolios for
   one owner, stop and review those records before proceeding.

3. Keep the same NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
   Use the publishable key only. Keep Confirm email enabled. Run npm run dev.

4. Open the same localhost address in the original browser. Sign in with the
   original verified account. Use Import to Supabase before the first cloud save
   to copy the existing personal profile, weeks, checklist and files. Samples,
   unowned browser data and other accounts are never imported. Keep a backup.
   A previously saved cloud portfolio takes precedence. Import does not merge.

5. Edit profile and title page, then Save profile. Verify the profile JSON in
   Table Editor → portfolios. Reopen the account in a second browser to verify.
   Files are stored in the private ojt-files bucket under the user UUID.
   A new account has no portfolio row until its first save or import.

Reload to see saves from another device. Conflicting writes require a reload.
Keep original scans. Downloads happen when opening the portfolio and may be
slow for large collections. File transfers pass through Next.js. Check hosting
request limits (some are below the app's 25 MB limit). Interrupted saves can
leave unreferenced private files. Check references before removing any files.
