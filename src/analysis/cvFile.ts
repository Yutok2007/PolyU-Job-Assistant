import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

const MAX_CV_BYTES = 10 * 1024 * 1024;
const MAX_CV_TEXT = 60_000;

export type CvFileErrorCode = "too-large" | "unsupported" | "empty";

export class CvFileError extends Error {
  constructor(public readonly code: CvFileErrorCode) {
    super(code);
    this.name = "CvFileError";
  }
}

function normalizeExtractedText(value: string): string {
  return value.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n").trim().slice(0, MAX_CV_TEXT);
}

export interface PdfTextItemLike {
  str: string;
  transform?: ArrayLike<number>;
  height?: number;
  hasEOL?: boolean;
}

export function pdfTextItemsToText(items: PdfTextItemLike[]): string {
  const lines: string[] = [];
  let line: string[] = [];
  let previousY: number | undefined;
  let previousHeight = 10;

  const flushLine = () => {
    const value = line.join(" ").replace(/\s+/g, " ").trim();
    if (value) lines.push(value);
    line = [];
  };

  for (const item of items) {
    const y = Number(item.transform?.[5]);
    const height = Number(item.height) || previousHeight;
    const changedRow = line.length > 0
      && Number.isFinite(y)
      && previousY !== undefined
      && Math.abs(y - previousY) > Math.max(2, Math.min(previousHeight, height) * 0.45);

    if (changedRow) flushLine();
    const value = item.str.replace(/\s+/g, " ").trim();
    if (value) line.push(value);
    if (item.hasEOL) flushLine();
    if (Number.isFinite(y)) previousY = y;
    previousHeight = height;
  }

  flushLine();
  return lines.join("\n");
}

async function readPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const document = await loadingTask.promise;
  const pages: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(pdfTextItemsToText(content.items.flatMap((item) => ("str" in item ? [{
        str: item.str,
        transform: item.transform,
        height: item.height,
        hasEOL: item.hasEOL,
      }] : []))));
    }
  } finally {
    await loadingTask.destroy();
  }
  return pages.join("\n\n");
}

export async function extractTextFromCv(file: File): Promise<string> {
  if (file.size > MAX_CV_BYTES) throw new CvFileError("too-large");
  const extension = file.name.toLocaleLowerCase().split(".").pop() || "";
  let text = "";
  if (extension === "pdf" || file.type === "application/pdf") {
    text = await readPdf(file);
  } else if (extension === "docx" || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = (await import("mammoth")).default;
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (["txt", "md"].includes(extension) || file.type.startsWith("text/")) {
    text = await file.text();
  } else {
    throw new CvFileError("unsupported");
  }
  const normalized = normalizeExtractedText(text);
  if (normalized.length < 20) throw new CvFileError("empty");
  return normalized;
}
