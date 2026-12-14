"use client";
import { done, progress, eligibleChecks } from "../lib/checklist";
import { useState, useRef, useEffect } from "react";
import {
  LayoutGrid,
  FolderOpen,
  ClipboardList,
  SquareCheckBig,
  ChevronDown,
  ChevronRight,
  CalendarDays,
  Building2,
  Eye,
  Plus,
  ArrowRight,
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  FileCheck2,
  Upload,
  Download,
  ImageIcon,
  Check,
  X,
  Trash2,
  UserRound,
  BookOpen,
  PenLine,
  HardDrive,
  LogOut,
  Clock3,
  LoaderCircle,
} from "lucide-react";
import {
  State,
  Week,
  Doc,
  sections,
  extra,
  newWeek,
  title,
  fmt,
  range,
  hours,
  status,
  report,
} from "../lib/model";
import {
  readPortfolio,
  writePortfolio,
  explain,
  type Session,
} from "../lib/cloud";
import { load, save, download } from "../lib/store";
import { ProfileForm, Upload as UploadForm, Editor } from "./Forms";
import { BlankEvaluation, Evaluation } from "./Evaluation";
import Preview from "./Preview";
const nav = ["Overview", "Weekly reports", "Documents", "Checklist"];
const icons = [LayoutGrid, ClipboardList, FolderOpen, SquareCheckBig];
const descriptions = [
  "Manage your training progress, reports, and requirements.",
  "Write and finalize both appendices for each week of training.",
  "Keep your scans, monthly evaluations, and supporting files together.",
  "Track school requirements separately from your uploaded files.",
];
const topics = [FileCheck2, BriefcaseBusiness, GraduationCap];
type Panel =
  | { type: "profile" | "menu" | "guide" | "evaluation" }
  | { type: "preview"; startAt?: string }
  | { type: "week"; week: Week }
  | { type: "upload"; key?: string; weekId?: string; old?: Doc }
  | { type: "file"; doc: Doc & { file: File } };
export default function Workspace({
  account,
  onExit,
}: {
  account: { id: string; email: string } | null;
  onExit: () => Promise<void>;
}) {
  const [leaving, setLeaving] = useState(false);
  const owner = account?.id;
  async function exit() {
    setLeaving(true);
    try {
      await onExit();
    } catch {
      warn("Unable to sign out. Check your connection and try again.");
      setLeaving(false);
    }
  }

  const [state, setState] = useState<State>(),
    [demo, mode] = useState(!account),
    [tab, select] = useState(0),
    [panel, open] = useState<Panel>(),
    [notice, say] = useState(""),
    [fault, warn] = useState(""),
    [group, toggle] = useState(0),
    [filter, filterBy] = useState("All"),
    [remove, ask] = useState(false);
  const cloud = useRef<Session | null>(null);
  const lock = useRef(false);
  const [saving, busy] = useState(false);
  const [legacy, offer] = useState<State>();
  async function start() {
    if (!owner) return (await load(undefined, true)).data;
    const session = await readPortfolio(owner);
    cloud.current = session;
    if (!session.revision) {
      const local = await load(owner, false).catch(() => null);
      const old = local?.data;
      if (
        old &&
        (old.profile.first ||
          old.docs.length ||
          old.weeks.length ||
          old.checked.length)
      )
        offer(old);
    }
    return session.data;
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () =>
        warn(
          "Still loading your portfolio and files. Check your connection if this continues.",
        ),
      10000,
    );
    start()
      .then((data) => {
        if (active) {
          setState({ ...data, checked: eligibleChecks(data) });
          warn("");
        }
      })
      .catch((error) => {
        if (active) warn(explain(error));
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const d = dialog.current;
    if (panel) {
      d?.showModal();
      d?.scrollTo(0, 0);
    } else d?.close();
    ask(false);
    warn("");
  }, [panel]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => say(""), 3200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  if (!state)
    return (
      <div className="loading">
        {fault ? (
          <>
            <p>{fault}</p>
            <button onClick={() => location.reload()}>Retry</button>
            {owner && <button onClick={exit}>Sign out</button>}
          </>
        ) : (
          <LoaderCircle className="spin" />
        )}
      </div>
    );
  const s = state,
    p = s.profile,
    profile = () => open({ type: "profile" }),
    close = () => open(undefined);
  const go = (i: number) => {
    select(i);
    filterBy("All");
    close();
    window.scrollTo(0, 0);
  };
  async function switchMode() {
    if (!owner) return exit();
    if (lock.current) return;
    lock.current = true;
    busy(true);
    try {
      const data = demo ? await start() : (await load(owner, true)).data;
      mode(!demo);
      setState({ ...data, checked: eligibleChecks(data) });
      go(0);
    } catch (error) {
      warn(explain(error));
    } finally {
      lock.current = false;
      busy(false);
    }
  }
  async function commit(data: State, msg: string) {
    if (lock.current) return;
    data = { ...data, checked: eligibleChecks(data) };
    lock.current = true;
    busy(true);
    warn("");
    try {
      if (demo) await save(data, owner, true);
      else {
        if (!owner || !cloud.current) throw Error();
        const cleanup = await writePortfolio(owner, data, cloud.current);
        if (cleanup)
          msg = "Saved. An older file may remain in private Storage.";
        offer(undefined);
      }
      setState(data);
      say(msg);
      if (panel?.type === "week" && msg === "Reports finalized")
        open({
          type: "week",
          week: data.weeks.find((w) => w.id === panel.week.id)!,
        });
      else if (panel?.type === "upload" && panel.weekId)
        open({
          type: "week",
          week: data.weeks.find((w) => w.id === panel.weekId)!,
        });
      else close();
    } catch (error) {
      warn(explain(error));
    } finally {
      lock.current = false;
      busy(false);
    }
  }
  const edit = (week: Week) => open({ type: "week", week });
  const create = () => (p.first ? edit(newWeek(s)) : profile());
  const upload = (key?: string, weekId?: string) =>
    open({ type: "upload", key, weekId });
  async function view(doc: Doc, saveCopy = false) {
    try {
      const file =
        doc.file instanceof File ? doc.file : await doc.file.resolve();
      if (saveCopy) download(file, file.name);
      else open({ type: "file", doc: { ...doc, file } });
    } catch (error) {
      warn(explain(error));
    }
  }
  const check = (key: string) => {
    if (!progress(s, key).ready) return;
    const next = {
      ...s,
      checked: done(s, key)
        ? s.checked.filter((x) => x !== key)
        : [...new Set([...s.checked, key])],
    };
    void commit(next, "Checklist saved");
  };
  const count = (items: string[][]) => items.filter(([k]) => done(s, k)).length;
  const total = +s.weeks
      .filter((w) => w.snapshot)
      .reduce((n, w) => n + hours(w), 0)
      .toFixed(2),
    percent = Math.round((total / +p.goal) * 100);
  const file = panel?.type === "file" ? panel.doc : undefined;
  const heading =
    panel?.type === "week"
      ? s.weeks.find((w) => w.id === panel.week.id)
        ? "Week " + panel.week.num
        : "New weekly report"
      : panel?.type === "evaluation"
        ? "Appendix C · Monthly evaluation"
        : panel?.type === "profile"
          ? "Student profile"
          : panel?.type === "preview"
            ? "Portfolio preview"
            : panel?.type === "menu"
              ? "Your workspace"
              : panel?.type === "guide"
                ? "OJT guide"
                : panel?.type === "upload"
                  ? panel.old
                    ? "Replace document"
                    : "Upload document"
                  : file?.file.name;
  const files = s.docs.filter(
    (d) =>
      filter === "All" ||
      (filter === "Scans"
        ? report(d.key)
        : filter === "Appendix C"
          ? d.key === "C"
          : !report(d.key) && d.key !== "C"),
  );
  const weekRows = tab === 0 ? s.weeks.slice(0, 4) : s.weeks;
  const docRows = tab === 0 ? s.docs.slice(0, 4) : files;
  const init = [p.first[0], p.last[0]].join("").toUpperCase();
  const checklist = [
    ...sections,
    {
      name: "Manual and adviser reminders",
      items: [
        ...extra.slice(0, -1),
        ["accredit", "Check HTE accreditation and signed agreement"],
        ["interview", "ICS exit interview"],
        ["print", "Yellow soft binding and final portfolio submission"],
      ],
    },
  ];
  return (
    <>
      <header inert={saving}>
        <div className="shell">
          <button className="brand" onClick={() => go(0)}>
            <img src="/mark.svg" alt="" />
            OJT<span>folio</span>
          </button>
          <nav>
            {nav.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  className={tab === i ? "active" : ""}
                  key={i}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="user">
            <button
              className="icon"
              aria-label="OJT guide"
              title="OJT guide"
              onClick={() => open({ type: "guide" })}
            >
              <BookOpen />
            </button>
            <button
              aria-label="Account menu"
              className="account"
              onClick={() => open({ type: "menu" })}
            >
              <span className="avatar">{init || <UserRound />}</span>
              <span>
                {p.first ? p.first + " " + p.last : "Set up profile"}
                <small>{demo ? "Demo student" : "Student"}</small>
              </span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="shell" inert={saving}>
        <div className="intro">
          <div>
            <h1>{tab ? nav[tab] : "Portfolio overview"}</h1>
            <p>{descriptions[tab]}</p>
          </div>
          <div className="inline">
            {tab !== 2 && (
              <button onClick={() => open({ type: "preview" })}>
                <Eye /> Preview portfolio
              </button>
            )}
            {tab < 2 ? (
              <button className="primary" onClick={create}>
                <Plus /> New report
              </button>
            ) : (
              <button className="primary" onClick={() => upload()}>
                <Upload /> Upload document
              </button>
            )}
          </div>
        </div>
        {legacy && !demo && (
          <div className="demo-banner">
            <div>
              Found a portfolio saved in this browser for {account?.email}.
              Import {legacy.weeks.length} weeks, {legacy.docs.length} files,
              profile and checklist before making your first cloud save. The
              original stays on this device.
            </div>
            <button onClick={() => commit(legacy, "Portfolio imported")}>
              Import to Supabase
            </button>
            <button onClick={() => offer(undefined)}>Start fresh</button>
          </div>
        )}
        {!panel && fault && <p role="alert">{fault}</p>}
        {!account && (
          <div className="demo-banner">
            Temporary demo · Use sample data only.
            <button className="link" onClick={exit}>
              Sign in <ArrowRight />
            </button>
          </div>
        )}
        {tab === 0 && (
          <section className="hero">
            <div className="heroInner">
              <div className="progressLabel">
                <Clock3 /> Training progress
              </div>
              <div className="measure">
                <strong>{total}</strong>
                <span>/ {p.goal} hours</span>
                <b>{percent}%</b>
              </div>
              <div className="track">
                <div style={{ width: Math.min(percent, 100) + "%" }} />
              </div>
              <div className="metadata">
                <button onClick={profile}>
                  <Building2 />
                  {p.company || "Add training details"}
                </button>
                {p.start && (
                  <span>
                    <CalendarDays />
                    {fmt(p.start)} – {fmt(p.end)}
                  </span>
                )}
              </div>
            </div>
          </section>
        )}
        <div className={tab ? "" : "dashboard"}>
          {tab <= 1 && (
            <section className="card weeks">
              <div className="cardTitle">
                <h2>Weekly reports</h2>
                {!tab ? (
                  <button className="link" onClick={() => go(1)}>
                    View all <ArrowRight />
                  </button>
                ) : (
                  <span className="muted">{s.weeks.length} weeks</span>
                )}
              </div>
              {weekRows.length ? (
                <>
                  <div className="weekRow labels">
                    <span>Week</span>
                    <span>Period</span>
                    <span>Hours</span>
                    <span>Status</span>
                  </div>
                  {weekRows.map((w) => {
                    const st = status(s, w);
                    return (
                      <button
                        key={w.id}
                        onClick={() => edit(w)}
                        className="weekRow row"
                      >
                        <strong>
                          <i>
                            <CalendarDays />
                          </i>
                          Week {w.num}
                        </strong>
                        <span>{range(w)}</span>
                        <span>{hours(w)} hrs</span>
                        <span className={"pill " + st}>{st}</span>
                        <ChevronRight />
                      </button>
                    );
                  })}
                </>
              ) : (
                <div className="empty">
                  Create your first weekly report to start tracking hours.
                  <button onClick={create}>
                    <Plus />
                    New report
                  </button>
                </div>
              )}
            </section>
          )}
          {!tab && (
            <section className="card requirements">
              <div className="cardTitle">
                <h2>OJT checklist</h2>
                <button className="link" onClick={() => go(3)}>
                  View all <ArrowRight />
                </button>
              </div>
              {sections.map(({ name, items }, i) => {
                const Icon = topics[i];
                return (
                  <button
                    key={name}
                    className={"stage row tone" + i}
                    onClick={() => {
                      toggle(i);
                      go(3);
                    }}
                  >
                    <i>
                      <Icon />
                    </i>
                    <div>
                      <div className="spread">
                        <strong>{name}</strong>
                        <span>
                          {count(items)}/{items.length}
                        </span>
                      </div>
                      <div className="track">
                        <div
                          style={{
                            width: (100 * count(items)) / items.length + "%",
                          }}
                        />
                      </div>
                    </div>
                    <ChevronRight />
                  </button>
                );
              })}
            </section>
          )}
          {tab === 2 && (
            <section className="card evaluation-card">
              <div>
                <h2>Appendix C · Monthly evaluation</h2>
                <p>
                  Download the Word form for your supervisor. Upload the signed
                  copy each month.
                </p>
              </div>
              <div className="evaluation-buttons">
                <BlankEvaluation>Download blank Word</BlankEvaluation>
                <button
                  onClick={() =>
                    p.first ? open({ type: "evaluation" }) : profile()
                  }
                >
                  <PenLine />
                  {p.first ? "Fill from profile" : "Set up profile"}
                </button>
              </div>
            </section>
          )}
          {(tab === 0 || tab === 2) && (
            <section className="card recent">
              <div className="cardTitle">
                <h2>{tab ? "Your documents" : "Recent documents"}</h2>
                {!tab && (
                  <button className="link" onClick={() => upload()}>
                    <Upload /> Upload document
                  </button>
                )}
              </div>
              {tab === 2 && (
                <div className="tabs">
                  {["All", "Scans", "Appendix C", "Other"].map((k) => (
                    <button
                      key={k}
                      className={filter === k ? "selected" : ""}
                      onClick={() => filterBy(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              )}
              {docRows.length ? (
                docRows.map((d) => (
                  <div className="fileRow" key={d.id}>
                    <button className="row" onClick={() => view(d)}>
                      <i
                        className={
                          d.file.type === "application/pdf" ? "pdf" : ""
                        }
                      >
                        {d.file.type === "application/pdf" ? (
                          <FileText />
                        ) : (
                          <ImageIcon />
                        )}
                      </i>
                      <div>
                        <strong>{d.file.name}</strong>
                        <small>
                          {report(d.key)
                            ? "Week " +
                              s.weeks.find((w) => w.id === d.week)?.num +
                              " · Appendix " +
                              d.key +
                              " · "
                            : d.key === "time"
                              ? (d.month || "Month missing") + " · "
                              : d.key === "C"
                                ? d.month + " · Appendix C · "
                                : ""}
                          {title(d.key)}
                        </small>
                      </div>
                    </button>
                    <button
                      className="icon"
                      aria-label={"Download " + d.file.name}
                      onClick={() => view(d, true)}
                    >
                      <Download />
                    </button>
                    <button
                      className="icon"
                      aria-label={"Manage " + d.file.name}
                      onClick={() => view(d)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                ))
              ) : (
                <div className="empty">
                  <FolderOpen />
                  {filter === "All"
                    ? "Add a signed scan, monthly evaluation, or supporting document."
                    : "No documents in this category."}
                </div>
              )}
            </section>
          )}
          {tab === 3 && (
            <>
              <p className="hint">
                Upload the required documents to unlock each checkbox. Check it
                after school review. Removing required evidence clears the
                check.
              </p>
              {checklist.map(({ items, name }, i) => (
                <section key={name} className={"card check tone" + i}>
                  <button
                    className="cardTitle row"
                    onClick={() => toggle(group === i ? -1 : i)}
                  >
                    <h2>{name}</h2>
                    <span>
                      {count(items)} / {items.length}{" "}
                      {group === i ? <ChevronDown /> : <ChevronRight />}
                    </span>
                  </button>
                  {group === i &&
                    items.map(([k, label]) => (
                      <div className="checkRow" key={k}>
                        <label>
                          <input
                            type="checkbox"
                            disabled={!progress(s, k).ready}
                            checked={done(s, k)}
                            onChange={() => check(k)}
                          />
                          <span>
                            {report(k) || k === "C"
                              ? "Appendix " + k + " · "
                              : ""}
                            {label}
                            <small>{progress(s, k).label}</small>
                          </span>
                        </label>
                        {!["accredit", "interview", "print"].includes(k) && (
                          <button className="link" onClick={() => upload(k)}>
                            <Upload /> Upload
                          </button>
                        )}
                      </div>
                    ))}
                </section>
              ))}
            </>
          )}
        </div>
        <footer>
          <span>
            <HardDrive />{" "}
            {!demo
              ? "Supabase · Personal portfolio"
              : owner
                ? "Sample · This browser only"
                : "Temporary demo · Changes are not saved"}
          </span>
          {demo ? (
            <button className="link" onClick={switchMode}>
              {owner ? "Open my own portfolio" : "Sign in or register"}{" "}
              <ArrowRight />
            </button>
          ) : (
            <button className="link" onClick={profile}>
              Edit profile
            </button>
          )}
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => (saving ? e.preventDefault() : close())}
        className={panel?.type === "preview" || file ? "wide" : ""}
        aria-label={heading}
      >
        <div className="dialogHead">
          <h2>{saving ? "Saving…" : heading}</h2>
          <button
            className="icon"
            disabled={saving}
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="dialogBody" inert={saving} key={panel?.type}>
          {fault && <p role="alert">{fault}</p>}
          {panel?.type === "evaluation" && <Evaluation profile={p} />}
          {panel?.type === "profile" && <ProfileForm s={s} commit={commit} />}
          {panel?.type === "week" && (
            <Editor
              key={panel.week.id + String(!!panel.week.snapshot)}
              s={s}
              commit={commit}
              upload={(k) => upload(k, panel.week.id)}
              view={view}
              week={panel.week}
            />
          )}
          {panel?.type === "upload" && (
            <UploadForm
              s={s}
              commit={commit}
              initial={panel.key}
              id={panel.weekId}
              old={panel.old}
            />
          )}
          {panel?.type === "menu" && (
            <div className="menu">
              {account ? (
                <>
                  <strong className="signed-email">{account.email}</strong>
                  <p>
                    {demo
                      ? "Sample changes stay in this browser."
                      : "Your profile, reports, checklist and files save to your Supabase account. Sign in on another device to open them. Keep copies of your originals."}
                  </p>
                </>
              ) : (
                <p>
                  Temporary sample workspace. Changes disappear when you leave.
                  Use fictional data here.
                </p>
              )}
              <button className="primary" onClick={switchMode}>
                {!account
                  ? "Sign in or register"
                  : demo
                    ? "Open my own portfolio"
                    : "Open sample portfolio"}
                <ArrowRight />
              </button>
              <button onClick={profile}>
                <PenLine /> Edit {demo ? "sample " : ""}profile and title page
              </button>
              <button onClick={() => open({ type: "guide" })}>
                <BookOpen /> OJT guide
              </button>
              {account && (
                <button disabled={leaving} onClick={exit}>
                  <LogOut />
                  {leaving ? "Signing out…" : "Sign out"}
                </button>
              )}
            </div>
          )}
          {panel?.type === "guide" && (
            <>
              <h3>1. Set up your portfolio</h3>
              <p>
                Sign in, then open your profile to set your dates and hour
                target, and write your acknowledgement and host profile. The
                2024 manual lists 486 hours for its BSIT and BSIS programs.
                Confirm your program with your adviser.
              </p>
              <h3>2. Prepare both reports each week</h3>
              <p>
                Write your reflection in Appendix A. In Appendix B, log each
                workday’s tasks and hours. Finalize the week to count its hours
                and download both Word forms. Get your supervisor’s signatures
                and submit them to your adviser outside the app.
              </p>
              <h3>3. Keep signed copies</h3>
              <p>
                Attach the reviewed scans to the corresponding week. In
                Documents, download Appendix C blank or fill it from your
                profile. Upload the signed evaluation under Appendix C for the
                correct month. Keep multi-page scans together in a single PDF.
                Only upload workplace pictures with permission and captions.
              </p>
              <h3>4. Check the portfolio</h3>
              <p>
                Use the checklist and preview before printing. The manual
                specifies 8½ × 13 inch paper and a yellow soft cover. Check the
                required school and ICS logos with your adviser. You can upload
                an approved cover to replace the outer sheet. The inner title
                page is generated from your profile.
              </p>
              <p className="hint">
                Based on the supplied portfolio outline and 2024 manual,
                sections III, IV, VI and page 34.
              </p>
              {process.env.NEXT_PUBLIC_SOURCE_KIT === "1" && (
                <a href="/OJTfolio.zip" download>
                  Download source code and developer guide (ZIP)
                </a>
              )}
            </>
          )}
          {panel?.type === "preview" && (
            <>
              <p className="hint">
                Print the first sheet separately for soft binding. The inner
                title counts as page i. Signed scans replace generated reports.
                Save Word keeps each page as a fixed image. Download editable
                forms from Weekly reports or Documents.
                {(!p.thanks || !p.host || !p.adviser) &&
                  " Complete any missing front matter in your profile."}
              </p>
              <Preview data={s} startAt={panel.startAt} />
            </>
          )}
          {file && (
            <>
              <div className="spread">
                <p>{file.caption || title(file.key)}</p>
                <div className="inline">
                  <button onClick={() => open({ type: "upload", old: file })}>
                    {file.key === "time" ? "Edit month or replace" : "Replace"}
                  </button>
                  <button
                    className="danger"
                    onClick={() =>
                      remove
                        ? commit(
                            {
                              ...s,
                              docs: s.docs.filter((d) => d.id !== file.id),
                            },
                            "File removed",
                          )
                        : ask(true)
                    }
                  >
                    <Trash2 />
                    {remove ? "Confirm removal" : "Remove"}
                  </button>
                </div>
              </div>
              <button
                className="link jump-document"
                onClick={() => open({ type: "preview", startAt: file.id })}
              >
                <Eye />
                View in portfolio
              </button>
              {file.file.type === "application/pdf" ? (
                <Preview data={s} file={file.file} />
              ) : (
                <Photo doc={file} />
              )}
            </>
          )}
        </div>
      </dialog>
      {saving && !panel && <div role="status">Saving…</div>}
      {notice && !panel && (
        <div role="status">
          <Check />
          {notice}
        </div>
      )}
    </>
  );
}
function Photo({ doc }: { doc: Doc & { file: File } }) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(doc.file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [doc]);
  return url ? (
    <img className="photo" src={url} alt={doc.caption || doc.file.name} />
  ) : null;
}
