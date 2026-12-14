export const sections = [
  {
    name: "Initial requirements",
    items: [
      ["application", "Application Letter"],
      ["recommendation", "Recommendation Letter"],
      ["proof", "Proof of Acceptance"],
      ["moral", "Good Moral Character"],
      ["enrollment", "Certificate of Enrollment"],
      ["grades", "Certificate of Grades"],
      ["cv", "Curriculum Vitae"],
      ["waiver", "Notarized Waiver"],
    ],
  },
  {
    name: "Upon commencement",
    items: [
      ["accept", "Acceptance Letter"],
      ["A", "Weekly Report"],
      ["B", "Job Accomplishment Report"],
      ["time", "Daily Time Sheet"],
      ["C", "Monthly Student-Trainee Performance Evaluation"],
      ["photos", "OJT Accomplishment Pictures"],
    ],
  },
  {
    name: "Completion of required hours",
    items: [
      ["hte", "Performance Evaluation Sheet (HTE)"],
      ["trainee", "Performance Evaluation Sheet (Trainee)"],
      ["cert", "Certification of Completion"],
    ],
  },
];
export const extra = [
  ["assessment", "Pre-OJT self-assessment screenshot"],
  ["receipt", "Proof of recommendation letter receipt"],
  ["duties", "Signed duties and responsibilities, if applicable"],
  ["results", "Competency assessment results"],
  ["post", "Post self-assessment"],
  ["other", "Other supporting documents"],
];
export const front = [
  ["cover", "Soft-binding cover"],
  ["thanks", "Acknowledgement"],
  ["host", "Host Training Establishment Profile"],
  ["hostLogo", "Host company logo"],
];
export const types = [...front, ...sections.flatMap((s) => s.items), ...extra];
export const title = (key: string) =>
  types.find((x) => x[0] === key)?.[1] || key;
export const blank = {
  first: "",
  middle: "",
  last: "",
  number: "",
  course: "",
  degree: "",
  company: "",
  office: "",
  address: "",
  start: "",
  end: "",
  goal: "486",
  adviser: "",
  term: "",
  submission: "",
  thanks: "",
  host: "",
};
export type Profile = typeof blank;
export type Task = { category: string; notes: string; hours: string };
export type Day = { date: string; tasks: Task[] };
export type Week = {
  id: string;
  num: number;
  start: string;
  end: string;
  monitor: string;
  reflection: string;
  days: Day[];
  snapshot?: Profile;
};
export type Doc = {
  id: string;
  key: string;
  week: string;
  month: string;
  caption: string;
  file:
    | File
    | {
        name: string;
        type: string;
        resolve: () => Promise<File>;
        arrayBuffer: () => Promise<ArrayBuffer>;
      };
};
export type State = {
  profile: Profile;
  weeks: Week[];
  docs: Doc[];
  checked: string[];
};
export const fresh = (): State => ({
  profile: { ...blank },
  weeks: [],
  docs: [],
  checked: [],
});
export function add(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const fmt = (
  v: string,
  month: "short" | "long" = "short",
  year = true,
) =>
  v
    ? new Date(v + "T12:00:00").toLocaleDateString("en-US", {
        month,
        day: "numeric",
        year: year ? "numeric" : undefined,
      })
    : "—";
export const range = (w: Week) =>
  fmt(w.start, "short", w.start.slice(0, 4) !== w.end.slice(0, 4)) +
  " – " +
  (w.start.slice(0, 7) === w.end.slice(0, 7)
    ? Number(w.end.slice(-2)) + ", " + w.end.slice(0, 4)
    : fmt(w.end));
export const full = (p: Profile) =>
  [p.first, p.middle, p.last].filter(Boolean).join(" ");
export const hours = (w: Week) =>
  +w.days
    .flatMap((d) => d.tasks)
    .reduce((n, t) => n + (Number(t.hours) || 0), 0)
    .toFixed(2);
export function task(): Task {
  return { category: "", notes: "", hours: "" };
}
export function newWeek(s: State): Week {
  const prev = s.weeks[0];
  const start = prev
    ? add(prev.start, 7)
    : s.profile.start || new Date().toISOString().slice(0, 10);
  return {
    id: crypto.randomUUID(),
    num: (prev?.num || 0) + 1,
    start,
    end: add(start, 4),
    monitor: add(start, 4),
    reflection: "",
    days: [{ date: start, tasks: [task()] }],
  };
}
export const report = (k: string) => k === "A" || k === "B";
export const scan = (s: State, w: Week, k: string) =>
  s.docs.find((d) => d.key === k && d.week === w.id);
export const status = (s: State, w: Week) =>
  !w.snapshot
    ? "Draft"
    : scan(s, w, "A") && scan(s, w, "B")
      ? "Scanned"
      : scan(s, w, "A") || scan(s, w, "B")
        ? "Partial"
        : "Finalized";

export function sample(): State {
  const s = fresh();
  const p = (s.profile = {
    ...blank,
    first: "Alex",
    last: "Reyes",
    course: "4th Year BSIS",
    degree:
      "Bachelor of Science in Information Systems with Specialization in Aviation Information System",
    number: "2023-0001",
    company: "Skyline Aviation Services",
    address: "Pasay City, Metro Manila",
    office: "Information Technology Department",
    start: "2026-11-09",
    end: "2027-02-19",
    term: "Second Semester, SY 2026–2027",
    adviser: "Prof. M. Santos",
    submission: "March 2027",
    thanks:
      "I thank my supervisor and the IT team for taking the time to explain their work and for reviewing my progress each week.",
    host: "Skyline Aviation Services is a fictional host company used for this sample portfolio. Its IT team supports office equipment, network access and user requests.",
  });
  s.checked = [
    "application",
    "recommendation",
    "proof",
    "moral",
    "enrollment",
    "grades",
    "cv",
    "waiver",
    "accept",
    "time",
    "A",
  ];
  const topics = [
    "Workplace orientation",
    "Technical support",
    "Asset management",
    "User support",
    "Documentation",
  ];
  const notes = [
    "Reviewed office procedures with the training supervisor.",
    "Set up a workstation and tested its connection to the printer.",
    "Recorded equipment details in the inventory sheet.",
    "Answered support calls and logged service requests.",
    "Prepared a short guide for the incoming trainees.",
  ];
  for (let i = 0; i < 5; i++) {
    const w = newWeek(s);
    w.days = Array.from({ length: i === 4 ? 3 : 5 }, (_, j) => ({
      date: add(w.start, j),
      tasks: [{ category: topics[i], notes: notes[(i + j) % 5], hours: "8" }],
    }));
    w.reflection =
      "This week I focused on " +
      topics[i].toLowerCase() +
      ". I learned to record the steps I took and confirm the result with the person who requested help. Next week I will ask a teammate to review my notes.";
    if (i < 4) w.snapshot = { ...p };
    s.weeks.unshift(w);
  }
  return s;
}

// The From/To fields describe this report's period, not the full placement.
export type ReportPeriod = Pick<Week, "start" | "end" | "monitor">;
export function appendixFields(
  profile: Profile,
  period: ReportPeriod,
  rating = false,
) {
  const short = (value: string) => (value ? fmt(value, "short", false) : "");
  const { last, first, middle, course, number, company, address } = profile;
  const start = short(period.start),
    end = short(period.end);
  const sameMonth = period.start.slice(0, 7) === period.end.slice(0, 7);
  const covered =
    start === end
      ? start
      : start + "–" + (sameMonth ? Number(period.end.slice(-2)) : end);
  return {
    last,
    first,
    middle,
    course,
    number,
    company,
    address,
    start,
    end,
    review: rating ? covered : short(period.monitor),
  };
}

// Printed front matter starts with the unnumbered inner title as i.
export function romanPage(page: number) {
  if (!Number.isSafeInteger(page) || page < 1)
    throw RangeError("Expected a positive page number");
  let result = "";
  for (const [value, symbol] of [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ] as const) {
    result += symbol.repeat(Math.floor(page / value));
    page %= value;
  }
  return result;
}
