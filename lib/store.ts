import { openDB } from "idb";
import { State, fresh, sample } from "./model";
const connect = () =>
  openDB("ojtfolio", 1, {
    upgrade(db) {
      db.createObjectStore("workspace");
    },
  });
// Old unowned keys ("student", "example") stay untouched. Never attach
// them to a new account merely because it signed in on the same browser.
const workspaceKey = (owner: string, demo: boolean) =>
  (demo ? "example:" : "student:") + owner;
export async function load(owner: string | undefined, mode: boolean) {
  if (!mode && !owner) throw Error("Sign in to open a personal workspace.");
  const db = owner ? await connect() : null;
  const saved = owner
    ? await db!.get("workspace", workspaceKey(owner, mode))
    : undefined;
  const data: State = saved ?? (mode ? sample() : fresh());
  if (mode && !saved) {
    const entries = [
      ["time", 3],
      ["B", 2],
      ["A", 2],
      ["B", 1],
      ["A", 1],
    ] as const;
    data.docs = await Promise.all(
      entries.map(async ([key, num]) => {
        const res = await fetch("/examples/" + key + num + ".pdf", {
          signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) throw Error("Missing sample");
        return {
          id: crypto.randomUUID(),
          key,
          week: key === "time" ? "" : data.weeks.find((w) => w.num === num)!.id,
          month: "",
          caption: "Unsigned example",
          file: new File(
            [await res.blob()],
            key === "time"
              ? "Daily Time Sheet - November.pdf"
              : "Appendix " + key + " - Week " + num + ".pdf",
            { type: "application/pdf" },
          ),
        };
      }),
    ).catch(() => []);
    if (owner && data.docs.length)
      await db!.put("workspace", data, workspaceKey(owner, true));
  }

  return { data, mode };
}
export async function save(
  data: State,
  owner: string | undefined,
  demo: boolean,
) {
  if (!owner) {
    if (demo) return;
    throw Error("Sign in to save a personal workspace.");
  }
  const db = await connect();
  await db.put("workspace", data, workspaceKey(owner, demo));
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
