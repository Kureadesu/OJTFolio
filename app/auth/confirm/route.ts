import {
  authClient,
  config,
  privateHeaders,
  student,
} from "../../../lib/auth-server";

export const dynamic = "force-dynamic";
function finish(outcome: "confirmed" | "signin" | "expired" | "unavailable") {
  // Never forward the code, raw Auth errors or a caller-provided redirect.
  return new Response(null, {
    status: 303,
    headers: { ...privateHeaders, Location: "/?auth=" + outcome + "#_" },
  });
}

export async function GET(request: Request) {
  const cfg = config();
  if (!cfg) return finish("unavailable");
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  if (params.has("error") || params.has("error_code")) return finish("expired");
  // Some older GoTrue versions confirm resends without a PKCE code.
  // Discard any implicit fragment and require the user's password.
  if (!code) return finish("signin");
  if (code.length > 2048) return finish("expired");
  try {
    const auth = await authClient(cfg, request);
    const { data, error } = await auth.exchangeCodeForSession(code);
    // On a different device the inbox link can confirm the address, but that
    // device lacks the PKCE verifier. Require a normal password login there.
    if (error)
      return finish(
        error.name === "AuthPKCECodeVerifierMissingError"
          ? "signin"
          : "expired",
      );
    if (!student(data.user)) {
      await auth.signOut({ scope: "local" });
      return finish("expired");
    }
    return finish("confirmed");
  } catch {
    return finish("unavailable");
  }
}
