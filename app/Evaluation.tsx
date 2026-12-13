import { useState } from "react";
import { Download } from "lucide-react";
import { full, type Profile } from "../lib/model";
import { download } from "../lib/store";

export function BlankEvaluation({
  children = "Download blank Appendix C",
}: {
  children?: string;
}) {
  return (
    <a
      className="link blank-evaluation"
      href="/templates/Appendix-C.docx"
      download="Appendix-C_Student-Trainee-Performance-Evaluation-Report.docx"
    >
      <Download />
      {children}
    </a>
  );
}

export function Evaluation({ profile }: { profile: Profile }) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [monitor, setMonitor] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setFailed(false);
        try {
          const { evaluation } = await import("../lib/word");
          const file = await evaluation(profile, { start, end, monitor });
          download(
            file,
            "Appendix-C" + (start ? "_" + start.slice(0, 7) : "") + ".docx",
          );
        } catch {
          setFailed(true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <strong>{full(profile)}</strong>
      <p>
        {profile.number} · {profile.course}
        <br />
        {profile.company}
        <br />
        {profile.address}
      </p>
      <h3>Monthly evaluation dates</h3>
      <p className="hint">
        Leave dates blank to fill them in later. Your supervisor completes the
        ratings, comments, and signature.
      </p>
      <div className="fields">
        <label>
          From
          <input
            type="date"
            value={start}
            max={end || undefined}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
      </div>
      <label>
        Monitoring date
        <input
          type="date"
          value={monitor}
          onChange={(e) => setMonitor(e.target.value)}
        />
      </label>
      {failed && (
        <p role="alert">
          Couldn’t prepare the Word file. Check your connection or download a
          blank copy.
        </p>
      )}
      <div className="actions">
        <BlankEvaluation children="Blank copy" />
        <button className="primary" disabled={busy}>
          <Download />
          {busy ? "Preparing…" : "Download Word"}
        </button>
      </div>
    </form>
  );
}
