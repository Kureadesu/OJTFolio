import type { State, Doc } from "./model";

type Rule = { unit: "weeks" | "months" | "files"; required: number };
// Edit these targets for your program. One file is the default for other
// document categories. Use null for a requirement confirmed manually.
export const checklistRules: Record<string, Rule | null> = {
  A: { unit: "weeks", required: 16 },
  B: { unit: "weeks", required: 16 },
  time: { unit: "months", required: 4 },
  C: { unit: "months", required: 4 },
  photos: { unit: "files", required: 3 },
  accredit: null,
  interview: null,
  print: null,
};
type Evidence = {
  docs: Pick<Doc, "id" | "key" | "week" | "month">[];
  weeks: Pick<State["weeks"][number], "id" | "snapshot">[];
};
export function progress(s: Evidence, key: string) {
  const rule = Object.hasOwn(checklistRules, key)
    ? checklistRules[key]
    : { unit: "files", required: 1 };
  if (!rule)
    return { ready: true, count: 0, required: 0, label: "Manual confirmation" };
  const docs = s.docs.filter((d) => d.key === key);
  const { unit, required } = rule;
  let count = new Set(docs.map((d) => d.id)).size;
  let note = "";
  if (unit === "weeks") {
    const finalized = new Set(
      s.weeks.filter((w) => w.snapshot).map((w) => w.id),
    );
    count = new Set(
      docs.filter((d) => finalized.has(d.week)).map((d) => d.week),
    ).size;
    note = " · " + finalized.size + " finalized";
  } else if (unit === "months") {
    const dated = docs.filter((d) => /^\d{4}-(0[1-9]|1[0-2])$/.test(d.month));
    count = new Set(dated.map((d) => d.month)).size;
    if (dated.length < docs.length)
      note = " · Assign missing months in Documents";
  }
  const noun =
    unit === "weeks"
      ? "weeks scanned"
      : unit === "months"
        ? "months uploaded"
        : required === 1
          ? "file uploaded"
          : "files uploaded";
  return {
    ready: count >= required,
    count,
    required,
    label: count + " / " + required + " " + noun + note,
  };
}
export function eligibleChecks<T extends Evidence & { checked: string[] }>(
  s: T,
) {
  return s.checked.filter((k) => progress(s, k).ready);
}
export const done = (s: State, key: string) =>
  s.checked.includes(key) && progress(s, key).ready;
