import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  Pragma: "no-cache",
  "Referrer-Policy": "no-referrer",
};

export function config() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } =
    process.env;
  const url = NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (
    !url ||
    !key ||
    url.includes("your-project-ref") ||
    key.includes("REPLACE_ME") ||
    !/^sb_publishable_[\w-]+$/.test(key) ||
    (!/^https:\/\/[a-z0-9.-]+$/i.test(url) &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url))
  )
    return null;
  return { url, key };
}
type Config = NonNullable<ReturnType<typeof config>>;

// This check prevents signup from silently skipping email verification on
// projects with auto-confirm enabled. Supabase controls delivery and rate limits.
export async function requiresEmailConfirmation({ url, key }: Config) {
  const res = await fetch(url + "/auth/v1/settings", {
    headers: { apikey: key },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Auth settings unavailable");
  const settings = await res.json();
  return (
    settings.external?.email === true && settings.mailer_autoconfirm === false
  );
}

// Only call in a route handler. Cookies must be writable during token refresh.
export async function serverClient({ url, key }: Config, request: Request) {
  const jar = await cookies();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(
    request.headers.get("host") ?? "",
  );
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: !local || request.headers.get("x-forwarded-proto") === "https",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(batch) {
        for (const { name, value, options } of batch)
          jar.set(name, value, options);
      },
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(
            request.url.includes("/api/portfolio") ? 90000 : 12000,
          ),
        }),
    },
  });
}
export function student(user: User | null) {
  if (!user?.email || !user.email_confirmed_at || user.is_anonymous)
    return null;
  return { id: user.id, email: user.email };
}

export async function authClient(cfg: Config, request: Request) {
  return (await serverClient(cfg, request)).auth;
}
