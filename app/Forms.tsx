import { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  ArrowRight,
  Check,
  CloudUpload,
  Download,
  FileCheck2,
  PenLine,
  ChevronLeft,
} from "lucide-react";
import {
  add,
  Doc,
  Profile,
  State,
  task,
  Week,
  hours,
  fmt,
  types,
  title,
  report,
  scan,
  range,
  full,
} from "../lib/model";
import { BlankEvaluation } from "./Evaluation";
import { download } from "../lib/store";
type Act = (s: State, msg: string) => Promise<void>;
export function ProfileForm({ s, commit }: { s: State; commit: Act }) {
  const [p, set] = useState(s.profile);
  function field(
    key: keyof Profile,
    label: string,
    type = "text",
    optional = false,
  ) {
    const props = {
      required: !optional,
      value: p[key],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => set({ ...p, [key]: e.target.value }),
    };
    return (
      <label>
        {label}
        {optional ? " (optional)" : ""}
        {type === "area" ? (
          <textarea {...props} rows={5} />
        ) : (
          <input
            {...props}
            type={type}
            min={key === "goal" ? "1" : key === "end" ? p.start : undefined}
            maxLength={120}
          />
        )}
      </label>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        commit({ ...s, profile: p }, "Profile saved");
      }}
    >
      <p className="hint">
        These details fill your soft-binding cover, inner title page and new
        reports. Finalized weeks keep the details you used when you finalized
        them.
      </p>
      <h3>Student details</h3>
      <div className="fields">
        {field("first", "First name")}
        {field("last", "Last name")}
        {field("middle", "Middle name", "text", true)}
        {field("number", "Student number")}
        {field("course", "Year and course")}
        {field("goal", "Required hours", "number")}
      </div>
      {field("degree", "Degree and specialization", "text", true)}
      <h3>Host training establishment</h3>
      {field("company", "Company name")}
      {field("office", "Office or department", "text")}
      {field("address", "Company address")}
      <div className="fields">
        {field("start", "OJT start", "date")}
        {field("end", "OJT end", "date")}
      </div>
      <h3>Portfolio details</h3>
      {field("adviser", "OJT adviser", "text")}
      <div className="fields">
        {field("term", "Semester and school year", "text", true)}
        {field("submission", "Submission date or month", "text", true)}
      </div>
      {field("thanks", "Acknowledgement", "area")}
      {field("host", "Host training establishment profile", "area")}
      <p className="hint">
        To add a company logo above the host profile, upload a PNG or JPG under
        Documents → Host company logo.
      </p>
      <div className="actions">
        <button className="primary">
          <Check /> Save profile
        </button>
      </div>
    </form>
  );
}
export function Editor({
  s,
  week,
  commit,
  upload,
  view,
}: {
  s: State;
  week: Week;
  commit: Act;
  upload: (k: string) => void;
  view: (d: Doc) => void;
}) {
  const [w, set] = useState(week),
    [step, go] = useState(0),
    [err, fail] = useState(""),
    [confirm, ask] = useState("");
  const next = (n: number) => {
    go(n);
    fail("");
    document.querySelector("dialog")?.scrollTo(0, 0);
  };
  const update = (x: Partial<Week>) => set({ ...w, ...x });
  const change = (
    i: number,
    j: number,
    key: "notes" | "category" | "hours",
    value: string,
  ) => {
    const days = structuredClone(w.days);
    days[i].tasks[j][key] = value;
    update({ days });
  };
  const remove = (i: number, j?: number) => {
    const days = structuredClone(w.days);
    if (j === undefined) days.splice(i, 1);
    else days[i].tasks.splice(j, 1);
    update({ days });
  };
  async function store(final: boolean) {
    const p = s.profile;
    if (
      !w.start ||
      !w.end ||
      w.end < w.start ||
      +w.num < 1 ||
      !Number.isInteger(w.num)
    )
      return fail("Enter a week number and valid date range.");
    if (
      s.weeks.some(
        (o) =>
          o.id !== w.id &&
          (o.num === w.num || (o.start <= w.end && o.end >= w.start)),
      )
    )
      return fail("That week number or date range is already in use.");
    if (final) {
      if (!p.first)
        return fail("Save a draft and complete your student profile first.");
      if (w.start < p.start || w.end > p.end)
        return fail(
          "The week must be within your OJT dates. Check your profile or adjust the dates.",
        );
      if (!w.reflection.trim() || !w.monitor)
        return fail(
          "Complete the reflection and monitoring date in Appendix A.",
        );
      if (
        w.days.some(
          (d, i) =>
            !d.date ||
            d.date < w.start ||
            d.date > w.end ||
            (i > 0 && d.date <= w.days[i - 1].date),
        )
      )
        return fail("Enter each workday in date order within this week.");
      if (
        w.days.some(
          (d) =>
            d.tasks.some(
              (t) =>
                !t.category.trim() ||
                !t.notes.trim() ||
                +t.hours <= 0 ||
                !Number.isFinite(+t.hours),
            ) || d.tasks.reduce((n, t) => n + Number(t.hours), 0) > 24,
        )
      )
        return fail(
          "Complete all task groups with positive hours, up to 24 hours per day.",
        );
    }
    const value = { ...w, snapshot: final ? { ...p } : undefined };
    await commit(
      {
        ...s,
        weeks: [value, ...s.weeks.filter((v) => v.id !== w.id)].sort(
          (a, b) => b.num - a.num,
        ),
      },
      final ? "Reports finalized" : "Draft saved",
    );
  }
  async function docx(k: "A" | "B") {
    try {
      download(
        await (await import("../lib/word")).word(w, k),
        "Appendix-" + k + "_Week" + w.num + ".docx",
      );
    } catch {
      fail("The Word file could not be created. Please retry.");
    }
  }
  const alert = err && <p role="alert">{err}</p>;
  if (w.snapshot)
    return (
      <>
        <p className="hint">
          {range(w)} · {hours(w)} hours · {full(w.snapshot)}
        </p>
        <p>
          Download both forms for supervisor signatures and school review.
          Upload each signed scan to include it in your portfolio.
        </p>
        {(["A", "B"] as const).map((k) => {
          const d = scan(s, w, k);
          return (
            <div className="block" key={k}>
              <h3>
                Appendix {k} · {title(k)}
              </h3>
              {d && (
                <button className="link" onClick={() => view(d)}>
                  <FileCheck2 />
                  {d.file.name}
                </button>
              )}
              <div className="inline">
                <button onClick={() => docx(k)}>
                  <Download /> Download Word
                </button>
                <button className="primary" onClick={() => upload(k)}>
                  <CloudUpload /> {d ? "Replace" : "Upload"} scan
                </button>
              </div>
            </div>
          );
        })}
        {alert}
        <details>
          <summary>View finalized inputs</summary>
          <Review w={w} />
        </details>
        {s.docs.some((d) => d.week === w.id) ? (
          <p className="hint">
            This week has scans attached. Remove them in Documents before
            reopening it for edits.
          </p>
        ) : confirm ? (
          <div className="block">
            Reopening removes the generated forms from the portfolio until you
            finalize again.
            <div className="actions">
              <button onClick={() => ask("")}>Cancel</button>
              <button
                onClick={() =>
                  commit(
                    {
                      ...s,
                      weeks: s.weeks.map((o) =>
                        o.id === w.id ? { ...o, snapshot: undefined } : o,
                      ),
                    },
                    "Week reopened as a draft",
                  )
                }
              >
                Reopen week
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => ask("open")}>
            <PenLine /> Reopen as draft
          </button>
        )}
      </>
    );
  return (
    <>
      <div className="tabs">
        {["Appendix A", "Appendix B", "Review"].map((t, i) => (
          <button
            key={t}
            className={step === i ? "selected" : ""}
            onClick={() => next(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {step === 0 ? (
        <>
          <h3>Weekly report</h3>
          <div className="fields">
            <label>
              Week number
              <input
                type="number"
                min="1"
                value={w.num || ""}
                onChange={(e) => update({ num: +e.target.value })}
              />
            </label>
            <label>
              Monitoring date
              <input
                type="date"
                value={w.monitor}
                onChange={(e) => update({ monitor: e.target.value })}
              />
            </label>
            <label>
              Week start
              <input
                type="date"
                value={w.start}
                onChange={(e) => {
                  const date = e.target.value;
                  update({
                    start: date,
                    ...(date &&
                    w.days.length === 1 &&
                    w.days[0].date === w.start
                      ? {
                          days: [{ ...w.days[0], date }],
                          end: add(date, 4),
                          monitor: add(date, 4),
                        }
                      : {}),
                  });
                }}
              />
            </label>
            <label>
              Week end
              <input
                type="date"
                value={w.end}
                onChange={(e) => update({ end: e.target.value })}
              />
            </label>
          </div>
          <label>
            Observations, learning and reflection
            <textarea
              rows={8}
              value={w.reflection}
              placeholder="What did you observe, what did you learn, and how did it relate to your training plan?"
              onChange={(e) => update({ reflection: e.target.value })}
            />
          </label>
        </>
      ) : step === 1 ? (
        <>
          <h3>Job accomplishment report</h3>
          <p className="hint">
            Group each day’s tasks by category. Leave ratings to your
            supervisor.
          </p>
          {w.days.map((day, i) => (
            <div className="block" key={i}>
              <div className="spread">
                <strong>Day {i + 1}</strong>
                <input
                  aria-label={"Day " + (i + 1) + " date"}
                  type="date"
                  min={w.start}
                  max={w.end}
                  value={day.date}
                  onChange={(e) => {
                    const days = structuredClone(w.days);
                    days[i].date = e.target.value;
                    update({ days });
                  }}
                />
                {w.days.length > 1 && (
                  <button
                    className="icon"
                    aria-label="Remove day"
                    onClick={() => remove(i)}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              {day.tasks.map((t, j) => (
                <div key={j} className="group">
                  <div className="fields">
                    <label>
                      Category
                      <input
                        placeholder="Technical support"
                        value={t.category}
                        onChange={(e) =>
                          change(i, j, "category", e.target.value)
                        }
                      />
                    </label>
                    <label>
                      Hours
                      <input
                        type="number"
                        min="0"
                        step=".25"
                        max="24"
                        value={t.hours}
                        onChange={(e) => change(i, j, "hours", e.target.value)}
                      />
                    </label>
                  </div>
                  <label>
                    Tasks performed · one per line
                    <textarea
                      rows={3}
                      value={t.notes}
                      onChange={(e) => change(i, j, "notes", e.target.value)}
                    />
                  </label>
                  {day.tasks.length > 1 && (
                    <button
                      className="link danger"
                      onClick={() => remove(i, j)}
                    >
                      Remove group
                    </button>
                  )}
                </div>
              ))}
              <button
                className="link"
                onClick={() => {
                  const days = structuredClone(w.days);
                  days[i].tasks.push(task());
                  update({ days });
                }}
              >
                <Plus /> Add task group
              </button>
            </div>
          ))}
          <div className="spread">
            <button
              onClick={() =>
                update({
                  days: [
                    ...w.days,
                    {
                      date: add(
                        w.days.at(-1)!.date || w.start || "2000-01-01",
                        1,
                      ),
                      tasks: [task()],
                    },
                  ],
                })
              }
            >
              <Plus /> Add day
            </button>
            <strong>{hours(w)} hours</strong>
          </div>
        </>
      ) : (
        <>
          <Review w={w} />
          <p className="hint">
            Finalizing adds both forms to your portfolio and unlocks Word
            downloads. You still need to submit them to your adviser.
          </p>
        </>
      )}
      {alert}
      {confirm === "delete" ? (
        <div className="actions">
          Delete this draft?<button onClick={() => ask("")}>Cancel</button>
          <button
            className="danger"
            onClick={() =>
              commit(
                { ...s, weeks: s.weeks.filter((o) => o.id !== w.id) },
                "Draft deleted",
              )
            }
          >
            Delete draft
          </button>
        </div>
      ) : (
        <div className="actions">
          {step > 0 ? (
            <button
              className="icon"
              aria-label="Back"
              onClick={() => next(step - 1)}
            >
              <ChevronLeft />
            </button>
          ) : (
            s.weeks.some((o) => o.id === w.id) && (
              <button
                className="icon danger"
                aria-label="Delete draft"
                onClick={() => ask("delete")}
              >
                <Trash2 />
              </button>
            )
          )}
          <button onClick={() => store(false)}>Save draft</button>
          {step === 2 ? (
            <button className="primary" onClick={() => store(true)}>
              <Check /> Finalize week
            </button>
          ) : (
            <button className="primary" onClick={() => next(step + 1)}>
              {step ? "Review" : "Appendix B"} <ArrowRight />
            </button>
          )}
        </div>
      )}
    </>
  );
}
function Review({ w }: { w: Week }) {
  return (
    <div className="review">
      <h3>
        Week {w.num} · {range(w)}
      </h3>
      <h4>Appendix A · Monitored {fmt(w.monitor)}</h4>
      <p>{w.reflection || "No reflection yet"}</p>
      <h4>Appendix B · {hours(w)} hours</h4>
      {w.days.map((d, i) => (
        <div className="block" key={i}>
          <strong>
            Day {i + 1} · {fmt(d.date)}
          </strong>
          {d.tasks.map((t, j) => (
            <div key={j}>
              <h4>
                {t.category || "No category"} · {t.hours || 0} h
              </h4>
              <p>{t.notes}</p>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
function Thumbnail({ file }: { file: File }) {
  const [url, set] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(file);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url ? (
    <img
      src={url}
      alt={file.name}
      style={{ width: 96, height: 86, objectFit: "contain" }}
    />
  ) : null;
}
export function Upload({
  s,
  initial = "",
  id = "",
  commit,
  old,
}: {
  s: State;
  initial?: string;
  id?: string;
  commit: Act;
  old?: Doc;
}) {
  const [k, set] = useState(old?.key || initial),
    [week, select] = useState(old?.week || id),
    [month, period] = useState(old?.month || ""),
    [caption, describe] = useState(old?.caption || ""),
    [file, pick] = useState<File>(),
    [err, fail] = useState(""),
    [busy, wait] = useState(false);
  const batch = k === "photos" && !old;
  const [pictures, setPictures] = useState<(Doc & { file: File })[]>([]);
  function addPhotos(list: FileList | null) {
    const selected = Array.from(list ?? []);
    if (
      selected.some(
        (f) =>
          !["image/jpeg", "image/png"].includes(f.type) ||
          f.size > 25 * 1024 * 1024,
      )
    )
      return fail("Use JPG or PNG images up to 25 MB each.");
    fail("");
    setPictures((current) => [
      ...current,
      ...selected.map((file) => ({
        file,
        id: crypto.randomUUID(),
        caption: "",
        key: "photos",
        month: "",
        week: "",
      })),
    ]);
  }
  const prior =
    old ||
    s.docs.find(
      (d) =>
        d.key === k &&
        (report(k)
          ? d.week === week
          : k === "C" || k === "time"
            ? d.month === month
            : ["cover", "thanks", "host", "hostLogo"].includes(k)),
    );
  async function submit() {
    if (batch) {
      if (!pictures.length) return fail("Choose one or more photos.");
      if (pictures.some((d) => !d.caption.trim()))
        return fail("Describe each photo before saving.");
      wait(true);
      try {
        for (const d of pictures) {
          const bitmap = await createImageBitmap(d.file);
          bitmap.close();
        }
        const saved = pictures
          .map((d) => ({ ...d, caption: d.caption.trim() }))
          .reverse();
        await commit({ ...s, docs: [...saved, ...s.docs] }, "Photos saved");
      } catch {
        fail("Could not save these photos. Check your images and connection.");
      } finally {
        wait(false);
      }
      return;
    }
    if (k === "time" && old) {
      if (
        s.docs.some(
          (d) => d.key === "time" && d.id !== old.id && d.month === month,
        )
      )
        return fail(
          "A DTR already exists for this month. Edit that record instead.",
        );
      if (!file) {
        await commit(
          {
            ...s,
            docs: s.docs.map((d) => (d.id === old.id ? { ...d, month } : d)),
          },
          "DTR month saved",
        );
        return;
      }
    }
    if (!file) return fail("Choose a file to upload.");
    if (
      !["application/pdf", "image/jpeg", "image/png"].includes(file.type) ||
      file.size > 25 * 1024 * 1024
    )
      return fail("Use a PDF, PNG or JPEG up to 25 MB.");
    if (k === "hostLogo" && !file.type.startsWith("image/"))
      return fail("Choose a PNG or JPG for the logo.");
    if (k === "photos" && !caption.trim())
      return fail("Include a short caption for your pictures.");
    wait(true);
    try {
      if (file.type === "application/pdf") {
        const pdf = await (
          await import("pdf-lib")
        ).PDFDocument.load(await file.arrayBuffer());
        if (!pdf.getPageCount()) throw Error();
      } else {
        const image = await createImageBitmap(file);
        image.close();
      }
      const doc = {
        id: crypto.randomUUID(),
        key: k,
        week: report(k) ? week : "",
        month: k === "C" || k === "time" ? month : "",
        caption,
        file,
      };
      await commit(
        { ...s, docs: [doc, ...s.docs.filter((d) => d.id !== prior?.id)] },
        prior ? "Document replaced" : "Document uploaded",
      );
    } catch {
      fail(
        "Could not read that file. Use an unencrypted PDF or a valid JPG or PNG.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label>
        Document type
        <select
          required
          disabled={!!old}
          value={k}
          onChange={(e) => {
            set(e.target.value);
            fail("");
            pick(undefined);
          }}
        >
          <option value="">Select a requirement</option>
          {types.map(([key, name]) => (
            <option value={key} key={key}>
              {report(key) || key === "C" ? "Appendix " + key + " · " : ""}
              {name}
            </option>
          ))}
        </select>
      </label>
      {report(k) && (
        <label>
          Finalized week
          <select
            required
            value={week}
            disabled={!!old}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Select a finalized week</option>
            {s.weeks
              .filter((w) => w.snapshot)
              .map((w) => (
                <option key={w.id} value={w.id}>
                  Week {w.num} · {range(w)}
                </option>
              ))}
          </select>
        </label>
      )}
      {k === "time" && (
        <label>
          DTR month
          <input
            required
            type="month"
            value={month}
            onChange={(e) => period(e.target.value)}
          />
        </label>
      )}
      {k === "C" && (
        <>
          {" "}
          <BlankEvaluation />{" "}
          <label>
            Evaluation month
            <input
              required
              type="month"
              value={month}
              disabled={!!old}
              onChange={(e) => period(e.target.value)}
            />
          </label>
        </>
      )}
      {batch ? (
        <>
          <p className="hint">
            Add a short description to each photo. The portfolio places up to
            two photos per page in the order shown.
          </p>
          <label className="drop">
            <CloudUpload />
            <strong>Choose photos</strong>
            <span>JPG or PNG · Up to 25 MB each</span>
            <input
              disabled={busy}
              aria-label="Choose photos"
              type="file"
              multiple
              accept=".jpg,.jpeg,.png"
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {pictures.map((d, i) => (
            <div className="inline block" key={d.id}>
              <Thumbnail file={d.file} />
              <label style={{ flex: 1, minWidth: 0 }}>
                Description {i + 1}
                <input
                  required
                  disabled={busy}
                  maxLength={140}
                  value={d.caption}
                  onChange={(e) =>
                    setPictures(
                      pictures.map((item) =>
                        item === d
                          ? { ...item, caption: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                disabled={busy}
                className="icon"
                aria-label={"Remove photo " + (i + 1)}
                onClick={() =>
                  setPictures(pictures.filter((item) => item !== d))
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      ) : (
        <>
          <label className="drop">
            <CloudUpload size={32} />
            <strong>
              {file?.name ||
                (old && k === "time"
                  ? "Keep current scan or choose a replacement"
                  : "Choose a file")}
            </strong>
            <span>
              {k === "hostLogo" ? "JPG or PNG" : "PDF, JPG or PNG"} · Up to 25
              MB
            </span>
            <input
              aria-label="Choose a file"
              type="file"
              accept={
                k === "hostLogo" ? ".jpg,.jpeg,.png" : ".pdf,.jpg,.jpeg,.png"
              }
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
          {k !== "hostLogo" &&
            (k === "photos" || file?.type.startsWith("image/")) && (
              <label>
                Caption{" "}
                {file?.type === "application/pdf"
                  ? "· include captions inside your PDF too"
                  : ""}
                <input
                  value={caption}
                  maxLength={140}
                  required={k === "photos"}
                  onChange={(e) => describe(e.target.value)}
                />
              </label>
            )}
        </>
      )}
      <p className="hint">
        {k === "time" && old && !file
          ? "Save the month without uploading another copy. "
          : prior
            ? "This will replace " + prior.file.name + ". "
            : report(k)
              ? "Upload the signed scan. It will replace the generated pages in your portfolio. "
              : k === "C"
                ? "Upload one supervisor evaluation per month. "
                : ""}
        {k === "cover" &&
          "This replaces the outer cover only. Include the footer in your file. The inner title uses your profile. "}
        {k === "hostLogo" &&
          "This appears above the generated host profile. An uploaded host profile takes precedence. "}
        {["thanks", "host"].includes(k) &&
          "This replaces the entire generated page. Include your own letterhead and page number. "}
        Personal files use private Supabase Storage. Sample files stay local.
      </p>
      {err && <p role="alert">{err}</p>}
      <div className="actions">
        <button disabled={busy} className="primary">
          <CloudUpload />
          {busy
            ? "Checking file…"
            : old && k === "time" && !file
              ? "Save month"
              : batch
                ? "Save photos"
                : prior
                  ? "Replace file"
                  : "Upload document"}
        </button>
      </div>
    </form>
  );
}
