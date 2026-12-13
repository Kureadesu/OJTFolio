# Student registration and email verification

OJTfolio uses Supabase Auth for email and password accounts. The project includes both Supabase packages. This update uses the managed auth.users table. **No new SQL is required for authentication.** Keep your existing database and .env.local.

## 1. Update your project

If you used the previous download, save any edits and export important reports from that version first. Extract this release into a separate folder. Keep your original project until you have tested the update. Copy your existing .env.local beside the new package.json. Do not put it inside public/.

If you modified your own copy, compare app/page.tsx, app/Workspace.tsx, app/style.css, app/api/auth/route.ts, app/auth/confirm/route.ts, lib/auth-server.ts and lib/store.ts. The dashboard moved from app/page.tsx into app/Workspace.tsx. Merge your edits and install the two dependencies with `npm install @supabase/supabase-js @supabase/ssr` if you are keeping your existing package.json. The complete ZIP already contains the dependency and lockfile changes.

The previous local workspace has no verified owner. Its records remain in the original browser database and are not assigned to the first person who signs in. You can still open the previous build on the same browser and origin to export those records. Do not clear site data. Use a private device because browser storage is accessible to anyone who controls that browser profile.

## 2. Check Supabase Authentication

1. Open your project in the Supabase dashboard. Go to **Authentication → Sign In / Providers**. Enable Email, allow new users to sign up, and turn **Confirm email** on. Keep anonymous sign-ins disabled. Set a minimum password length of at least 8 in your project's password settings so direct API requests follow the same policy as the form.
2. In **Authentication → URL Configuration**, for local development set **Site URL** to `http://localhost:3000`. Add `http://localhost:3000/auth/confirm` to **Redirect URLs** and save. Use the exact scheme, hostname and port in your browser. If a different port is in use, update the URL accordingly. For a deployed app, use the HTTPS site as Site URL and add its exact /auth/confirm address to the allowlist.
3. In **Authentication → Email Templates → Confirm signup**, use the default confirmation link. If you have a custom template, the button should link to `{{ .ConfirmationURL }}` so Supabase first verifies the email and then redirects to the app. Do not replace it with just the local app address.
4. Supabase's built-in mailer restricts recipients to project team addresses and applies low rate limits. Start with an address you own that belongs to the project team. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) with a verified sender before inviting students outside your project team. Keep SMTP credentials in the Supabase dashboard. This release assumes CAPTCHA is disabled for development. Add CAPTCHA support and review request limits before a public rollout.

## 3. Start Next.js

Use Node.js 24. Make sure .env.local contains the two values from **Connect** for this Supabase project. The new publishable key starts with sb_publishable_. Never add a database password, service_role or secret key here.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

In a new checkout run these commands from the directory with package.json.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Restart Next.js if you change the environment. If the connection notice appears, check the file name, URL, and key format. With no configuration, **Explore demo** opens a temporary workspace without collecting passwords.

## 4. Test the workflow

1. Choose **Create an account**, enter your email and a password twice, and submit. Under **Authentication → Users** look for the pending account. The original tab will show **Check your email**.
2. Before confirmation, try signing in. The app should ask for email verification. Request a new email only if necessary. Use the newest link and check spam folders and the project's Auth logs if delivery fails.
3. Open the confirmation link in the same browser profile. Supabase verifies the address and redirects to /auth/confirm. The app exchanges the one-time code and opens the portfolio. If you opened the link elsewhere or used an older resend flow, sign in with your password after verification.
4. Reload the page. The verified session should persist. Use **Account menu → Sign out**, then sign in again. Test a second account with fictional data to verify that it starts with its own workspace.
5. If a verification link has expired or has already been used, try signing in first. Choose **Resend verification email** if the address remains unconfirmed. A link pointing to the wrong site usually indicates a redirect allowlist mismatch.

## What this release stores

Supabase stores the student's account and confirmation status. The Next.js route handlers use the Supabase server client to manage HTTP-only session cookies and call getUser() to validate the signed-in user. The email callback uses PKCE, which ties automatic sign-in to the browser that requested the link. No passwords or session tokens are saved in the portfolio records. Sign-out ends the current browser session. It does not erase local documents.

The portfolio profile, forms, checklist and uploads still live in IndexedDB under the student's account ID. These records do not sync across devices. Student registration verifies control of an email address. It does not establish school enrollment or limit accounts to one domain. The database and Storage migration is separate from this release. See SETUP.md for that schema.
