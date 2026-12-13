"use client";
import { useState, useEffect, useRef } from "react";
import {
  LayoutGrid,
  FileText,
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { State } from "../lib/model";
import { download } from "../lib/store";
export default function Preview({
  data,
  file,
  startAt,
}: {
  data: State;
  file?: File;
  startAt?: string;
}) {
  const [result, set] = useState<{
    doc: PDFDocumentProxy;
    blob: Blob;
    pages: { page: number; label: string }[];
  }>();
  const [n, go] = useState(1),
    [error, fail] = useState("");
  const [grid, toggle] = useState(false);
  const [progress, track] = useState(0);
  const [wordError, wordFail] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true,
      doc: PDFDocumentProxy | undefined;
    async function prepare() {
      const reader = await import("pdfjs-dist");
      reader.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const { pages, bytes, attachments } = file
        ? {
            pages: [],
            attachments: new Map<string, number>(),
            bytes: new Uint8Array(await file.arrayBuffer()),
          }
        : await (await import("../lib/portfolio")).portfolio(data);
      const blob = new Blob([new Uint8Array(bytes)], {
        type: "application/pdf",
      });
      if (!active) return;
      doc = await reader.getDocument({ data: bytes, useSystemFonts: true })
        .promise;
      if (active) {
        go(startAt ? (attachments.get(startAt) ?? 1) : 1);
        set({ doc, blob, pages });
      } else doc.loadingTask.destroy();
    }
    prepare().catch((e) => {
      console.error(e);
      if (active)
        fail(
          "Could not build the preview. Check for damaged or protected files and try again.",
        );
    });
    return () => {
      active = false;
      controller.current?.abort();
      doc?.loadingTask.destroy();
    };
  }, [data, file, startAt]);
  if (error) return <p role="alert">{error}</p>;
  if (!result)
    return (
      <div className="loading">
        <LoaderCircle className="spin" /> Preparing preview…
      </div>
    );
  const { doc, blob, pages } = result;
  const step = grid ? 4 : 1;
  const end = Math.min(n + step - 1, doc.numPages);
  async function saveWord() {
    const abort = new AbortController();
    controller.current = abort;
    wordFail(false);
    track(1);
    try {
      const { portfolioWord } = await import("../lib/portfolio-word");
      const output = await portfolioWord(doc, track, abort.signal);
      if (!abort.signal.aborted) download(output, "OJT-Portfolio.docx");
    } catch {
      if (!abort.signal.aborted) wordFail(true);
    } finally {
      if (!abort.signal.aborted) track(0);
    }
  }
  return (
    <>
      <div className="toolbar">
        {pages.length > 0 && (
          <select
            aria-label="Jump to section"
            value={pages.filter((p) => p.page <= n).at(-1)?.page}
            onChange={(e) => go(+e.target.value)}
          >
            {pages.map((p) => (
              <option key={p.label} value={p.page}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <div className="inline">
          <button
            className="icon"
            aria-label="Previous page"
            disabled={n <= 1}
            onClick={() => go(Math.max(1, n - step))}
          >
            <ChevronLeft />
          </button>
          {grid && n !== end ? n + "–" + end : n} / {doc.numPages}
          <button
            className="icon"
            aria-label="Next page"
            disabled={end >= doc.numPages}
            onClick={() => go(n + step)}
          >
            <ChevronRight />
          </button>
        </div>
        {doc.numPages > 1 && (
          <button
            type="button"
            aria-pressed={grid}
            onClick={() => toggle(!grid)}
          >
            {grid ? (
              <>
                <FileText />
                One page
              </>
            ) : (
              <>
                <LayoutGrid />
                Four pages
              </>
            )}
          </button>
        )}
        {!file && (
          <button disabled={progress > 0} onClick={saveWord}>
            {progress ? (
              <>
                <LoaderCircle className="spin" />
                Word {progress}/{doc.numPages}
              </>
            ) : (
              <>
                <Download />
                Save Word
              </>
            )}
          </button>
        )}
        <button
          className="primary"
          onClick={() => download(blob, file?.name || "OJT-Portfolio.pdf")}
        >
          <Download /> Save PDF
        </button>
      </div>
      {wordError && (
        <p role="alert">
          Couldn’t create the Word file. Close other tabs to free memory, or
          save the PDF.
        </p>
      )}
      <div className={grid ? "paper four-pages" : "paper"}>
        {Array.from({ length: end - n + 1 }, (_, i) => (
          <Sheet
            key={n + i}
            n={n + i}
            doc={doc}
            grid={grid}
            zoom={() => {
              go(n + i);
              toggle(false);
            }}
          />
        ))}
      </div>
    </>
  );
}

function Sheet({
  n,
  doc,
  grid,
  zoom,
}: {
  n: number;
  doc: PDFDocumentProxy;
  grid: boolean;
  zoom: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true,
      cancel = () => {};
    doc
      .getPage(n)
      .then((page) => {
        if (!active || !canvas.current) return;
        const c = canvas.current,
          viewport = page.getViewport({
            scale: Math.min(
              grid ? 1 : 2,
              1800 / Math.max(...page.view.map(Math.abs)),
            ),
          });
        c.width = viewport.width;
        c.height = viewport.height;
        const job = page.render({ canvas: c, viewport });
        cancel = () => job.cancel();
        return job.promise;
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      cancel();
    };
  }, [n, doc, grid]);

  if (error) return <p role="alert">Could not render page {n}.</p>;
  const image = <canvas aria-label={"Page " + n} ref={canvas} />;
  return grid ? (
    <button className="sheet" aria-label={"Enlarge page " + n} onClick={zoom}>
      {image}
    </button>
  ) : (
    image
  );
}
