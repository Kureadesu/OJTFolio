"use client";
import { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { State } from "../lib/model";
import { download } from "../lib/store";
export default function Preview({ data, file }: { data: State; file?: File }) {
  const [result, set] = useState<{
    doc: PDFDocumentProxy;
    blob: Blob;
    pages: { page: number; label: string }[];
  }>();
  const [n, go] = useState(1),
    [error, fail] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true,
      doc: PDFDocumentProxy | undefined;
    async function prepare() {
      const reader = await import("pdfjs-dist");
      reader.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const { pages, bytes } = file
        ? { pages: [], bytes: new Uint8Array(await file.arrayBuffer()) }
        : await (await import("../lib/portfolio")).portfolio(data);
      const blob = new Blob([new Uint8Array(bytes)], {
        type: "application/pdf",
      });
      if (!active) return;
      doc = await reader.getDocument({ data: bytes, useSystemFonts: true })
        .promise;
      if (active) set({ doc, blob, pages });
      else doc.loadingTask.destroy();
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
      doc?.loadingTask.destroy();
    };
  }, [data, file]);
  useEffect(() => {
    if (!result) return;
    let active = true,
      cancel = () => {};
    result.doc
      .getPage(n)
      .then((page) => {
        if (!active || !canvas.current) return;
        const c = canvas.current,
          viewport = page.getViewport({
            scale: Math.min(2, 1800 / Math.max(...page.view.map(Math.abs))),
          });
        c.width = viewport.width;
        c.height = viewport.height;
        const job = page.render({ canvas: c, viewport });
        cancel = () => job.cancel();
        return job.promise;
      })
      .catch(() => {
        if (active) fail("Could not render this page.");
      });
    return () => {
      active = false;
      cancel();
    };
  }, [n, result]);
  if (error) return <p role="alert">{error}</p>;
  if (!result)
    return (
      <div className="loading">
        <LoaderCircle className="spin" /> Preparing preview…
      </div>
    );
  const { doc, blob, pages } = result;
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
            onClick={() => go(n - 1)}
          >
            <ChevronLeft />
          </button>
          {n} / {doc.numPages}
          <button
            className="icon"
            aria-label="Next page"
            disabled={n >= doc.numPages}
            onClick={() => go(n + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        <button
          className="primary"
          onClick={() => download(blob, file?.name || "OJT-Portfolio.pdf")}
        >
          <Download /> Save PDF
        </button>
      </div>
      <div className="paper">
        <canvas ref={canvas} />
      </div>
    </>
  );
}
