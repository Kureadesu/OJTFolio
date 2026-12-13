import { PDFDocument, PDFPage, PDFFont, rgb, degrees } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
  State,
  Doc,
  Week,
  sections,
  extra,
  fmt,
  full,
  appendixFields,
  report,
  scan,
  title,
} from "./model";
const W = 612,
  H = 936,
  L = 108,
  R = 540,
  width = R - L,
  mid = (L + R) / 2;
const ink = rgb(0.08, 0.09, 0.12),
  blue = rgb(0.1, 0.24, 0.58);
const resource = async (url: string) => (await fetch(url)).arrayBuffer();
export async function portfolio(s: State) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [normal, bold, italic] = await Promise.all(
    ["Regular", "Bold", "Italic"].map(async (n) =>
      pdf.embedFont(await resource("/fonts/LiberationSans-" + n + ".ttf"), {
        subset: true,
      }),
    ),
  );
  const footer = await pdf.embedPng(await resource("/footer.png"));
  let pg: PDFPage,
    y = 0;
  const p = s.profile,
    index: { label: string; page: number; heading: boolean }[] = [];
  const mark = (label: string, heading = false) =>
    index.push({ label, page: pdf.getPageCount() + 1, heading });
  const attachments = new Map<string, number>();
  const pages: { page: number; label: string }[] = [];
  function write(
    t: string,
    x: number,
    top: number,
    size = 12,
    font = normal,
    center = false,
    color = ink,
  ) {
    pg.drawText(t, {
      x: x - (center ? font.widthOfTextAtSize(t, size) / 2 : 0),
      y: H - top,
      font,
      size,
      color,
    });
  }
  function wrap(text: string, font: PDFFont, size: number, max: number) {
    const out: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
      let line = "";
      for (const word of raw.trim().split(/\s+/)) {
        const next = (line ? line + " " : "") + word;
        if (font.widthOfTextAtSize(next, size) <= max) {
          line = next;
          continue;
        }
        if (line) out.push(line);
        line = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(line + ch, size) > max) {
            out.push(line);
            line = "";
          }
          line += ch;
        }
      }
      out.push(line);
    }
    return out;
  }
  function page(name = "", documentPage = false) {
    pg = pdf.addPage([W, H]);
    const offset = documentPage ? 12 : 0;
    write("Republic of the Philippines", mid, 45 - offset, 9, normal, true);
    write(
      "NATIONAL AVIATION ACADEMY OF THE PHILIPPINES",
      mid,
      60 - offset,
      13,
      bold,
      true,
    );
    write(
      "The National Professional Institution for Aviation",
      mid,
      73 - offset,
      9,
      normal,
      true,
    );
    write(
      "(Formerly Philippine State College of Aeronautics)",
      mid,
      84 - offset,
      8,
      normal,
      true,
    );
    write(
      "INSTITUTE OF COMPUTER STUDIES",
      mid,
      99 - offset,
      12,
      bold,
      true,
      blue,
    );
    if (documentPage) {
      for (const top of [94, H - 50]) {
        pg.drawLine({
          start: { x: L, y: H - top },
          end: { x: R, y: H - top },
          thickness: 0.65,
          color: ink,
        });
      }
      write(String(pdf.getPageCount()), mid, H - 39, 9, normal, true);
      y = 107;
      for (const line of wrap(name.toUpperCase(), bold, 12, width)) {
        write(line, mid, y, 12, bold, true);
        y += 15;
      }
      return;
    }
    pg.drawImage(footer, { x: L, y: 13, width, height: 61 });
    y = 142;
    if (name) {
      write(name.toUpperCase(), mid, y, 14, bold, true);
      y += 34;
    }
  }
  function para(
    text: string,
    size = 12,
    font = normal,
    align = false,
    limit = width,
  ) {
    for (const line of wrap(text, font, size, limit)) {
      if (y > 849) page();
      write(line, align ? mid : L, y, size, font, align);
      y += size * 1.4;
    }
  }
  function cover() {
    page();
    const groups = [
      [
        ["Host Training Establishment", false],
        [p.company.toUpperCase(), true],
        [p.office ? "(" + p.office + ")" : "", true],
        [p.address, false],
      ],
      [
        ["OJT Duration", false],
        [
          (fmt(p.start, "long") + " – " + fmt(p.end, "long")).toUpperCase(),
          true,
        ],
      ],
      [
        ["In Partial Fulfillment of the Requirements for the Degree of", false],
        [(p.degree || p.course).toUpperCase(), true],
      ],
      [
        ["Student Trainee", false],
        [full(p).toUpperCase(), true],
      ],
      [
        ["Submitted To", false],
        [p.adviser.toUpperCase(), true],
        ["OJT Adviser", false],
      ],
      [[p.term.toUpperCase(), true]],
      [[p.submission.toUpperCase(), true]],
    ] as [string, boolean][][];
    let size = 14;
    const height = () =>
      groups
        .flat()
        .reduce(
          (sum, [t, b]) =>
            sum +
            (t
              ? wrap(t, b ? bold : normal, size, width).length * size * 1.35
              : 0),
          0,
        );
    while (height() > 610 && size > 9) size--;
    const gap = Math.max(8, (825 - y - height()) / 6);
    for (const block of groups) {
      for (const [str, b] of block)
        if (str) para(str, size, b ? bold : normal, true);
      y += gap;
    }
  }
  // A prepared front page already contains the student's own page design.
  // Every supporting page gets an independent frame, including PDF continuations.
  function frame(d: Doc, sourceWidth: number, sourceHeight: number) {
    const front = ["cover", "thanks", "host"].includes(d.key);
    const caption =
      front || !d.caption ? [] : wrap(d.caption, normal, 11, width);
    if (front) pg = pdf.addPage([W, H]);
    else page(title(d.key), true);
    const top = front ? 0 : y + 9;
    const room = front
      ? H
      : H - 70 - top - (caption.length ? caption.length * 15 + 12 : 0);
    const ratio = Math.min(
      (front ? W : width) / sourceWidth,
      room / sourceHeight,
    );
    const w = sourceWidth * ratio,
      h = sourceHeight * ratio;
    const x = (front ? W / 2 : mid) - w / 2,
      bottom = front ? (H - h) / 2 : H - top - h;
    if (!front) {
      for (const pad of [6, 4, 2]) {
        pg.drawRectangle({
          x: x - pad,
          y: bottom - pad - 1,
          width: w + 2 * pad,
          height: h + 2 * pad,
          color: rgb(0, 0, 0),
          opacity: 0.065,
        });
      }
      pg.drawRectangle({
        x: x - 1,
        y: bottom - 1,
        width: w + 2,
        height: h + 2,
        color: rgb(1, 1, 1),
        borderColor: rgb(0.55, 0.55, 0.55),
        borderWidth: 1,
      });
      caption.forEach((line, i) =>
        write(line, mid, top + h + 22 + i * 15, 11, normal, true),
      );
    }
    return { x, bottom, w, h, ratio };
  }
  async function attach(d: Doc) {
    attachments.set(d.id, pdf.getPageCount() + 1);
    const buf = await d.file.arrayBuffer();
    if (d.file.type === "application/pdf") {
      const src = await PDFDocument.load(buf);
      for (const original of src.getPages()) {
        const { x, y, width, height } = original.getCropBox();
        const angle = ((original.getRotation().angle % 360) + 360) % 360;
        const swap = angle === 90 || angle === 270;
        const box = frame(d, swap ? height : width, swap ? width : height);
        if (!original.node.Contents()) continue;
        const embedded = await pdf.embedPage(original, {
          left: x,
          bottom: y,
          right: x + width,
          top: y + height,
        });
        const { width: w, height: h } = embedded.scale(box.ratio);
        pg.drawPage(embedded, {
          x: box.x + (angle === 180 ? w : angle === 270 ? h : 0),
          y: box.bottom + (angle === 90 ? w : angle === 180 ? h : 0),
          width: w,
          height: h,
          rotate: degrees(-angle),
        });
      }
    } else {
      const img =
        d.file.type === "image/png"
          ? await pdf.embedPng(buf)
          : await pdf.embedJpg(buf);
      const { x, bottom, w, h } = frame(d, img.width, img.height);
      pg.drawImage(img, { x, y: bottom, width: w, height: h });
    }
  }
  function drawReport(w: Week, k: string) {
    const who = w.snapshot!;
    page(title(k));
    const rating = k === "B";
    const fields = appendixFields(who, w, rating);
    // Match the 468 pt Word header inside the narrower binding margins.
    const scale = width / 468;
    type Cell = [number, string] | [number, keyof typeof fields, number];
    function headerRow(cells: Cell[], labelSize = 11) {
      const prepared = cells.map((c) => {
        const length = c[0] * scale;
        const inset = (c[2] || 0) * scale;
        const size =
          (c.length === 2 ? labelSize : c[1] === "review" && rating ? 9 : 10) *
          scale;
        const lines =
          c.length === 2
            ? [c[1]]
            : wrap(fields[c[1]], bold, size, length - inset - 3);
        return { length, inset, size, lines, field: c.length === 3 };
      });
      const height = Math.max(...prepared.map((c) => c.lines.length)) * 12;
      if (y + height + 15 > 843) page();
      y += height - 12;
      let x = L;
      for (const { length, inset, size, lines, field } of prepared) {
        const centered = field ? !inset : x !== L;
        lines.forEach((line, i) =>
          write(
            line,
            x + (centered ? length / 2 : inset),
            y - 12 * (lines.length - 1 - i),
            size,
            field ? bold : normal,
            centered,
          ),
        );
        if (field)
          pg.drawLine({
            start: { x, y: H - y - 3 },
            end: { x: x + length, y: H - y - 3 },
            thickness: 0.55,
            color: ink,
          });
        x += length;
      }
      y += 24;
    }
    headerRow([
      [133, "Name of Student Trainee:"],
      [111, "last", 0],
      [113, "first", 0],
      [111, "middle", 0],
    ]);
    ["Last Name", "First Name", "Middle Name"].forEach((t, i) =>
      write(
        t,
        L + [188.5, 300.5, 412.5][i] * scale,
        y - 11,
        9 * scale,
        italic,
        true,
      ),
    );
    y += 10;
    headerRow([
      [91, "Year and Course:"],
      [188, "course", 35],
      [66, "Student No."],
      [123, "number", 0],
    ]);
    headerRow([
      [87, "Company Name:"],
      [381, "company", 18],
    ]);
    headerRow([
      [98, "Company Address:"],
      [370, "address", 10],
    ]);
    headerRow(
      [
        [rating ? 154 : 169, "On-the-Job Training Period: From"],
        [rating ? 48 : 56, "start", 0],
        [18, "To"],
        [rating ? 48 : 61, "end", 0],
        [
          rating ? 112 : 89,
          rating ? "Rating Period Covered:" : "Monitoring Date:",
        ],
        [rating ? 88 : 75, "review", 0],
      ],
      rating ? 10 : 11,
    );
    y += 10;
    if (k === "A") {
      para("Observations, learning and reflection", 12, bold);
      y += 8;
      para(w.reflection);
      y += 36;
    } else {
      const row = (height: number, cells: string[], head = false) => {
        if (y + height > 843) page();
        let x = L;
        cells.forEach((t, i) => {
          const cw = cells.length === 1 ? width : [276, 96, 60][i];
          pg.drawRectangle({
            x,
            y: H - y - height,
            width: cw,
            height,
            borderWidth: 0.65,
            borderColor: ink,
          });
          const center = head || i > 0;
          t.split("\n").forEach((l, j) =>
            write(
              l,
              center ? x + cw / 2 : x + 6,
              y + 14 + j * 14,
              head ? 10 : 11,
              head ? bold : normal,
              center,
            ),
          );
          x += cw;
        });
        y += height;
      };
      row(
        21,
        ["TASK PERFORMED / ACCOMPLISHED", "NO. OF HOURS", "RATING"],
        true,
      );
      w.days.forEach((d, i) => {
        if (y > 760) page();
        row(
          20,
          ["DAY " + (i + 1) + " – " + fmt(d.date, "long", false).toUpperCase()],
          true,
        );
        for (const t of d.tasks) {
          const lines = wrap(
            t.category +
              ":\n" +
              t.notes
                .split("\n")
                .filter(Boolean)
                .map((n) => "   –  " + n)
                .join("\n"),
            normal,
            11,
            262,
          );
          let first = true;
          while (lines.length) {
            if (y > 794) page();
            const chunk = lines.splice(0, Math.floor((835 - y) / 14));
            row(8 + chunk.length * 14, [
              chunk.join("\n"),
              first ? t.hours : "",
              "",
            ]);
            first = false;
          }
        }
      });
      y += 13;
      para(
        "O – Outstanding, VS – Very Satisfactory, S – Satisfactory, A – Average, U – Unsatisfactory, VU – Very Unsatisfactory, F – Failed",
        9,
      );
    }
    if (y > 751) page();
    y += 22;
    write("Prepared by", L, y, 11);
    write(k === "A" ? "Noted by" : "Checked and rated by", L + 238, y, 11);
    ["Student Trainee", "AMO/HTE Supervisor"].forEach((label, i) => {
      const x = L + 95 + 238 * i;
      write("_____________________________", x, y + 38, 11, normal, true);
      write(label, x, y + 53, 11, normal, true);
      write("(Signature over printed name)", x, y + 65, 9, normal, true);
    });
  }
  const docs = (k: string) =>
    s.docs
      .filter((d) => d.key === k)
      .reverse()
      .sort((a, b) => a.month.localeCompare(b.month));
  for (const k of ["cover", "thanks", "host"] as const) {
    mark(title(k));
    if (docs(k).length) await attach(docs(k)[0]);
    else if (k === "cover") cover();
    else {
      page(title(k));
      para(p[k]);
    }
  }
  mark("Table of Contents");
  page("Table of Contents");
  const contents = pg!;
  const groups = [...sections, { name: "Supporting documents", items: extra }];
  for (const group of groups) {
    let include = false;
    for (const [k, label] of group.items) {
      const weeks = s.weeks.filter((w) => w.snapshot).reverse();
      if (report(k) ? !weeks.length : !docs(k).length) continue;
      if (!include) {
        mark(group.name, true);
        include = true;
      }
      mark(label);
      if (report(k)) {
        for (const w of weeks) {
          const file = scan(s, w, k);
          if (file) await attach(file);
          else drawReport(w, k);
        }
      } else for (const d of docs(k)) await attach(d);
    }
  }
  pg = contents;
  y = 177;
  for (const item of index) {
    if (item.heading) {
      y += 9;
      write(item.label.toUpperCase(), L, y, 12, bold);
      y += 20;
      continue;
    }
    pages.push(item);
    write(item.label, L, y, 11);
    write(String(item.page), R - 12, y, 11);
    y += 19;
  }
  return { pages, attachments, bytes: await pdf.save() };
}
