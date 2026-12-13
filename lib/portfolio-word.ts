import JSZip from "jszip";
import type { PDFDocumentProxy } from "pdfjs-dist";

// Each page is anchored to the sheet, so Word cannot reflow or crop the scans.
// Editable reports are generated separately by word.ts.
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const rels = "http://schemas.openxmlformats.org/package/2006/relationships";
const office =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const drawing = "http://schemas.openxmlformats.org/drawingml/2006";
function picture(n: number, width: number, height: number) {
  const extent =
    'cx="' +
    Math.round(width * 12700) +
    '" cy="' +
    Math.round(height * 12700) +
    '"';
  return `<w:p><w:pPr>${n > 1 ? "<w:pageBreakBefore/>" : ""}<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>
 <w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1">
 <wp:simplePos x="0" y="0"/>
 <wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH>
 <wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV>
 <wp:extent ${extent}/><wp:wrapNone/>
 <wp:docPr id="${n}" name="Portfolio page ${n}"/>
 <wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
 <a:graphic><a:graphicData uri="${drawing}/picture"><pic:pic>
 <pic:nvPicPr><pic:cNvPr id="${n}" name="Page ${n}"/><pic:cNvPicPr/></pic:nvPicPr>
 <pic:blipFill><a:blip r:embed="rId${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
 <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${extent}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
 </pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
}

export async function portfolioWord(
  doc: PDFDocumentProxy,
  progress: (page: number) => void,
  signal: AbortSignal,
) {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    declaration +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="jpg" ContentType="image/jpeg"/>
 <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    declaration +
      `<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  const canvas = document.createElement("canvas");
  let body = "",
    images = "";
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      signal.throwIfAborted();
      progress(n);
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 2.5 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      const jpg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("Image encoding failed"))),
          "image/jpeg",
          0.96,
        ),
      );
      const name = "media/page-" + n + ".jpg";
      zip.file("word/" + name, await jpg.arrayBuffer());
      images += `<Relationship Id="rId${n}" Type="${office}/image" Target="${name}"/>`;
      body += picture(n, viewport.width / 2.5, viewport.height / 2.5);
      page.cleanup();
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
  signal.throwIfAborted();
  zip.file(
    "word/_rels/document.xml.rels",
    declaration + `<Relationships xmlns="${rels}">${images}</Relationships>`,
  );
  zip.file(
    "word/document.xml",
    declaration +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${office}" xmlns:a="${drawing}/main" xmlns:pic="${drawing}/picture" xmlns:wp="${drawing}/wordprocessingDrawing"><w:body>${body}
 <w:sectPr><w:pgSz w:w="12240" w:h="18720"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>
 </w:body></w:document>`,
  );
  return zip.generateAsync({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
