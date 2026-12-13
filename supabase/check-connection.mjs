// Run from the app root with Node 24. No external packages or user passwords needed.
// Only public configuration is read. No rows are created or downloaded.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "";

async function check() {
  if (
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) ||
    url.includes("your-project-ref")
  ) {
    throw Error(
      "Set NEXT_PUBLIC_SUPABASE_URL to your hosted Project URL from Connect.",
    );
  }
  if (
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) ||
    key.includes("REPLACE_ME")
  ) {
    throw Error(
      "Use a Supabase publishable key starting with sb_publishable_. Never use a secret key.",
    );
  }
  async function get(path) {
    try {
      return await fetch(new URL(path, url), {
        headers: { apikey: key, Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw Error(
        "Could not reach the project. Check the URL, network and project status.",
      );
    }
  }
  const auth = await get("/auth/v1/settings");
  if (!auth.ok || !(await auth.json().catch(() => null))?.external) {
    throw Error(
      "Auth settings check failed (HTTP " +
        auth.status +
        "). Check that the URL and publishable key belong to the same project.",
    );
  }
  console.log("PASS  Supabase Auth responded.");
  for (const table of ["portfolios", "weeks", "documents"]) {
    const response = await get("/rest/v1/" + table + "?select=id&limit=0");
    const info = await response.json().catch(() => null);
    if (response.ok)
      throw Error(
        table +
          " is selectable by the unauthenticated role. Review 002, grants and RLS.",
      );
    if (![401, 403].includes(response.status) || info?.code !== "42501") {
      throw Error(
        "Unexpected response for " +
          table +
          " (HTTP " +
          response.status +
          "). Check the Data API, run 003_verify.sql and confirm your publishable key.",
      );
    }
    console.log("PASS  Anonymous SELECT denied for " + table + ".");
  }
  console.log(
    "Run 003_verify.sql in the SQL Editor for database and Storage checks.",
  );
}
check().catch((error) => {
  console.error("Setup check failed.", error.message);
  process.exitCode = 1;
});
