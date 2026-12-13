import {
  authClient,
  config,
  privateHeaders,
  requiresEmailConfirmation,
  student,
} from "../../../lib/auth-server";
import type { AuthError } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: privateHeaders });
const fail = (message: string, status = 400) => reply({ message }, status);
const unavailable = () =>
  fail(
    "Couldn’t reach Supabase Auth. Check the project URL, publishable key and connection, then retry.",
    503,
  );
const confirmation =
  "Enable the Email provider and Confirm email in Supabase Authentication before continuing.";
function authError(error: AuthError) {
  if (error.status === 429)
    return fail(
      "Too many requests. Please wait before trying again. Your project may have reached its email limit.",
      429,
    );
  switch (error.code) {
    case "email_not_confirmed":
      return reply(
        { pending: true, message: "Verify your email before signing in." },
        403,
      );
    case "invalid_credentials":
      return fail("The email or password is incorrect.", 401);
    case "weak_password":
      return fail(
        "Choose a stronger password that meets this project’s password requirements.",
      );
    case "email_address_invalid":
      return fail("Enter a valid email address.");
    case "email_address_not_authorized":
      return fail(
        "This project’s email service cannot deliver to that address. Check Supabase SMTP settings.",
      );
    case "signup_disabled":
      return fail("New registrations are disabled for this project.", 403);
    case "email_provider_disabled":
      return fail(confirmation, 503);
  }
  return error.status && error.status < 500
    ? fail(
        "We couldn’t complete that request. Check your details or try signing in.",
      )
    : unavailable();
}

export async function GET(request: Request) {
  const cfg = config();
  if (!cfg) return reply({ configured: false, user: null });
  try {
    const auth = await authClient(cfg, request);
    const { data, error } = await auth.getUser();
    if (
      error &&
      error.name !== "AuthSessionMissingError" &&
      (!error.status || error.status >= 500)
    )
      return unavailable();
    return reply({ configured: true, user: error ? null : student(data.user) });
  } catch {
    return unavailable();
  }
}

export async function POST(request: Request) {
  const cfg = config();
  if (!cfg)
    return fail(
      "Set the two Supabase values in .env.local and restart the app.",
      503,
    );
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !/^https?:\/\/[^/]+$/.test(origin) ||
    origin.split("://")[1] !== request.headers.get("host") ||
    !/^application\/json(;|$)/i.test(request.headers.get("content-type") || "")
  )
    return fail("Please submit this form from the app.", 403);
  const body = await request.json().catch(() => null);
  const action = body?.action;
  if (!["register", "login", "resend", "logout"].includes(action))
    return fail("Invalid request.");
  try {
    const auth = await authClient(cfg, request);
    if (action === "logout") {
      const { error } = await auth.signOut({ scope: "local" });
      return error ? authError(error) : reply({ signedOut: true });
    }
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return fail("Enter a valid email address.");
    if (action !== "resend" && (!password || password.length > 1024))
      return fail("Enter a valid password.");
    if (action === "register" && password.length < 8)
      return fail("Use at least 8 characters for your password.");
    if (!(await requiresEmailConfirmation(cfg))) return fail(confirmation, 503);
    const options = { emailRedirectTo: origin + "/auth/confirm" };
    if (action === "login") {
      const { data, error } = await auth.signInWithPassword({
        email,
        password,
      });
      if (error) return authError(error);
      const user = student(data.user);
      if (!user) {
        await auth.signOut({ scope: "local" });
        return reply({ pending: true }, 403);
      }
      return reply({ user });
    }
    const pending = () => reply({ pending: true });
    if (action === "resend") {
      const { error } = await auth.resend({ type: "signup", email, options });
      return error ? authError(error) : pending();
    }
    const { data, error } = await auth.signUp({ email, password, options });
    if (error)
      return ["user_already_exists", "email_exists"].includes(error.code ?? "")
        ? pending()
        : authError(error);
    if (data.session) {
      await auth.signOut({ scope: "local" });
      return fail(confirmation, 503);
    }
    return pending();
  } catch {
    return unavailable();
  }
}
