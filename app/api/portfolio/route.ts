import { eligibleChecks } from "../../../lib/checklist";
import {
  config,
  serverClient,
  student,
  privateHeaders,
} from "../../../lib/auth-server";

const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: privateHeaders });
const fail = (message: string, status = 400) => reply({ message }, status);
const setup =
  "Check the Supabase project and run the OJTfolio SQL setup through 005_dtr_months.sql.";
async function handle(req: Request) {
  const cfg = config();
  if (!cfg) return fail("Configure Supabase in .env.local.", 503);
  if (
    req.method !== "GET" &&
    req.headers.get("origin")?.split("://")[1] !== req.headers.get("host")
  )
    return fail("Use the app to save.", 403);
  try {
    const db = await serverClient(cfg, req);
    const { data, error } = await db.auth.getUser();
    const user = student(data.user);
    if (error || !user || user.id !== req.headers.get("x-ojt-owner"))
      return fail("Account changed or session expired. Sign in again.", 401);
    const bucket = db.storage.from("ojt-files");
    const path = new URL(req.url).searchParams.get("path");
    const own = (key: string) =>
      typeof key === "string" &&
      key.startsWith(user.id + "/") &&
      !key.includes("..") &&
      !key.includes("\\");
    if (path !== null) {
      if (!own(path)) return fail("Invalid file path.", 403);
      if (req.method === "GET") {
        const file = await bucket.download(path);
        if (file.error || !file.data)
          return fail(
            "A portfolio file is unavailable. Check private Storage and retry.",
            502,
          );
        return new Response(file.data, {
          headers: {
            ...privateHeaders,
            "Content-Type": file.data.type,
            "Content-Disposition": "attachment",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
      const type = req.headers.get("content-type") || "";
      if (!["image/jpeg", "image/png", "application/pdf"].includes(type))
        return fail("Unsupported file type.");
      const limit = 25 * 1024 * 1024;
      if (Number(req.headers.get("content-length")) > limit)
        return fail("Maximum file size is 25 MB.", 413);
      const bytes = await req.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > limit)
        return fail("Check file size.", 413);
      const result = await bucket.upload(path, bytes, {
        contentType: type,
        upsert: false,
      });
      return result.error
        ? fail(
            "File upload failed. Check the ojt-files bucket, quota and connection.",
            502,
          )
        : reply({ ok: true });
    }
    if (req.method === "GET") {
      const result = await db.rpc("ojt_load");
      return result.error ? fail(setup, 503) : reply(result.data);
    }
    const { expected, payload, removed } = await req.json();
    if (
      !Number.isSafeInteger(expected) ||
      !Array.isArray(removed) ||
      !removed.every(own) ||
      !Array.isArray(payload?.docs) ||
      !payload.docs.every((d: { path: string }) => own(d.path))
    )
      return fail("Invalid save request.");
    payload.checked = eligibleChecks(payload);
    const result = await db.rpc("ojt_save", { expected, payload });
    if (result.error) {
      if (result.error.code === "PT409")
        return fail(
          "Another session saved changes. Copy any unsaved text, reload and try again.",
          409,
        );
      return fail(
        result.error.code === "PGRST202"
          ? setup
          : "Save failed. Check your entries and retry.",
        422,
      );
    }
    let cleanup = false;
    if (removed.length) {
      try {
        cleanup = !!(await bucket.remove(removed)).error;
      } catch {
        cleanup = true;
      }
    }
    return reply({ revision: result.data, cleanup });
  } catch {
    return fail(
      "Could not reach Supabase. Check your connection and retry.",
      503,
    );
  }
}
export { handle as GET, handle as POST };
