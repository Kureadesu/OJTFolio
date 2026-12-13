import JSZip from "jszip";
import { Week, fmt, appendixFields, Profile, ReportPeriod } from "./model";

// Preserve the supplied package, including section setup, header, footer and rating legend.
export async function word(w: Week, key: "A" | "B") {
  const p = w.snapshot;
  if (!p) throw Error("Finalize the week before downloading.");
  return render(key, appendixFields(p, w, key === "B"), w);
}

export function evaluation(profile: Profile, period: ReportPeriod) {
  return render("Appendix-C", appendixFields(profile, period));
}

async function render(
  key: "A" | "B" | "Appendix-C",
  fields: ReturnType<typeof appendixFields>,
  w?: Week,
) {
  const a = key === "A";
  const zip = await JSZip.loadAsync(
    await (await fetch("/templates/" + key + ".docx")).arrayBuffer(),
  );
  const xml = new DOMParser().parseFromString(
    await zip.file("word/document.xml")!.async("string"),
    "application/xml",
  );
  const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const elm = (tag: string, attrs: Record<string, string> = {}) => {
    const el = xml.createElementNS(ns, "w:" + tag);
    Object.entries(attrs).forEach(([k, v]) =>
      el.setAttributeNS(ns, "w:" + k, v),
    );
    return el;
  };
  const body = xml.getElementsByTagNameNS(ns, "body")[0];
  // Locate each value by its Word bookmark so that spacing and captions stay intact.
  const marks = Array.from(body.getElementsByTagNameNS(ns, "bookmarkStart"));
  for (const [key, value] of Object.entries(fields)) {
    const mark = marks.find(
      (m) => m.getAttributeNS(ns, "name") === "ojt_" + key,
    );
    const target = mark?.nextElementSibling?.getElementsByTagNameNS(ns, "t")[0];
    if (!target) throw Error("Missing Word field: " + key);
    target.textContent =
      value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "") || " ";
  }
  function line(
    text: string,
    bold = false,
    center = false,
    size = 22,
    keep = false,
  ) {
    const para = elm("p"),
      props = elm("pPr"),
      run = elm("r"),
      style = elm("rPr");
    if (keep) props.append(elm("keepNext"));
    props.append(
      elm("spacing", {
        before: "0",
        after: "0",
        line: "240",
        lineRule: "auto",
      }),
      elm("jc", { val: center ? "center" : "left" }),
    );
    style.append(elm("rFonts", { ascii: "Arial", hAnsi: "Arial" }));
    if (bold) style.append(elm("b"));
    style.append(elm("sz", { val: String(size) }));
    const t = elm("t");
    t.setAttributeNS(
      "http://www.w3.org/XML/1998/namespace",
      "xml:space",
      "preserve",
    );
    t.textContent = text.replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,
      "",
    );
    run.append(style, t);
    para.append(props, run);
    return para;
  }
  // Appendix C leaves all evaluation entries for the supervisor.
  if (w) {
    const elements = Array.from(body.children);
    const tbl = elements.filter((n) => n.localName === "tbl").at(-1)!;
    const paras = elements
      .slice(elements.indexOf(tbl) + 1)
      .filter((n) => n.localName === "p");
    const rows = Array.from(tbl.children).filter((n) => n.localName === "tr");
    if (a) {
      const cell = rows[1].getElementsByTagNameNS(ns, "tc")[0];
      Array.from(cell.children)
        .filter((n) => n.localName !== "tcPr")
        .forEach((e) => e.remove());
      const trp = elm("trPr");
      trp.append(elm("trHeight", { val: "4080", hRule: "atLeast" }));
      rows[1].getElementsByTagNameNS(ns, "trPr")[0]?.remove();
      rows[1].prepend(trp);
      for (const t of w.reflection.split("\n"))
        cell.append(line(t, false, false, 22));
    } else {
      rows.slice(1).forEach((row) => row.remove());
      const repeat = elm("trPr");
      repeat.append(elm("tblHeader"));
      rows[0].prepend(repeat);
      w.days.forEach((d, i) => {
        const row = elm("tr"),
          cell = elm("tc"),
          props = elm("tcPr");
        props.append(
          elm("tcW", { w: "9351", type: "dxa" }),
          elm("gridSpan", { val: "3" }),
        );
        cell.append(
          props,
          line(
            "DAY " + (i + 1) + " – " + fmt(d.date, "long", false).toUpperCase(),
            true,
            true,
            22,
            true,
          ),
        );
        row.append(cell);
        tbl.append(row);
        d.tasks.forEach((t) => {
          const r = elm("tr");
          ["4815", "3260", "1276"].forEach((width, j) => {
            const c = elm("tc"),
              cp = elm("tcPr");
            cp.append(elm("tcW", { w: width, type: "dxa" }));
            c.append(cp);
            if (j === 0) {
              c.append(line(t.category + ":", false, false, 20, true));
              t.notes
                .split("\n")
                .filter((n) => n.trim())
                .forEach((n) => {
                  const para = line("–  " + n.trim(), false, false, 20);
                  para.firstElementChild!.insertBefore(
                    elm("ind", { left: "450", hanging: "210" }),
                    para.firstElementChild!.lastChild,
                  );
                  c.append(para);
                });
            } else c.append(line(j === 1 ? t.hours : "", false, true, 20));
            r.append(c);
          });
          tbl.append(r);
        });
      });
    }
    // Keep the signature block together on longer reports.
    for (const para of paras.slice(-5, -1)) {
      const props = para.getElementsByTagNameNS(ns, "pPr")[0] || elm("pPr");
      props.prepend(elm("keepNext"));
      para.prepend(props);
    }
  }
  zip.file("word/document.xml", new XMLSerializer().serializeToString(xml));
  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
