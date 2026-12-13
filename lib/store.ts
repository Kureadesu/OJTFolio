import { openDB } from "idb";
import { State, fresh, sample } from "./model";
const connect = () =>
  openDB("ojtfolio", 1, {
    upgrade(db) {
      db.createObjectStore("workspace");
    },
  });
export async function load(demo?: boolean) {
  const db = await connect();
  const mode = demo ?? (await db.get("workspace", "demo")) ?? true;
  const saved = await db.get("workspace", mode ? "example" : "student");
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
        const res = await fetch("/examples/" + key + num + ".pdf");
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
    );
    await db.put("workspace", data, "example");
  }
  await db.put("workspace", mode, "demo");
  return { data, mode };
}
export async function save(data: State, demo: boolean) {
  const db = await connect();
  await db.put("workspace", data, demo ? "example" : "student");
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
