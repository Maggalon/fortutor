import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import katex from "katex";
import { AppError, assert, validateFile } from "./security";
import { renderPlotSvg, sanitizeSvg, type PlotSpec } from "./diagrams";

const execFileAsync = promisify(execFile);

export type HomeworkPdfTask =
  | string
  | {
      text: string;
      plot?: PlotSpec;
      diagramSvg?: string;
      imageDataUrl?: string;
    };

export interface HomeworkPdfInput {
  title: string;
  subject: string;
  tasks: HomeworkPdfTask[];
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMath(expr: string, displayMode: boolean) {
  return katex.renderToString(expr.trim(), {
    displayMode,
    throwOnError: false,
    strict: "ignore",
    trust: false,
  });
}

export function renderLatexToHtml(source: string): string {
  // Match $$...$$, \[...\], $...$, \(...\) while avoiding escaped \$
  const tokenRe =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|(?<!\\)\$(?!\$)(?:\\.|[^$\\])+(?<!\\)\$|\\\([\s\S]+?\\\))/g;
  let out = "";
  let last = 0;
  for (const match of source.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > last) {
      out += escapeHtml(source.slice(last, idx)).replace(/\n/g, "<br>");
    }
    const token = match[0];
    if (token.startsWith("$$") && token.endsWith("$$")) {
      out += renderMath(token.slice(2, -2), true);
    } else if (token.startsWith("\\[") && token.endsWith("\\]")) {
      out += renderMath(token.slice(2, -2), true);
    } else if (token.startsWith("\\(") && token.endsWith("\\)")) {
      out += renderMath(token.slice(2, -2), false);
    } else if (token.startsWith("$") && token.endsWith("$")) {
      out += renderMath(token.slice(1, -1), false);
    } else {
      out += escapeHtml(token);
    }
    last = idx + token.length;
  }
  if (last < source.length) {
    out += escapeHtml(source.slice(last)).replace(/\n/g, "<br>");
  }
  return out;
}

export function buildHomeworkHtml(input: HomeworkPdfInput): string {
  const katexCssPath = path.join(
    process.cwd(),
    "node_modules",
    "katex",
    "dist",
    "katex.min.css",
  );
  const katexCssHref = existsSync(katexCssPath)
    ? pathToFileURL(katexCssPath).href
    : "";
  const regularFont = path.join(process.cwd(), "public", "fonts", "manrope.ttf");
  const semiboldFont = path.join(
    process.cwd(),
    "public",
    "fonts",
    "manrope-semibold.ttf",
  );
  const fontFaceCss = [
    existsSync(regularFont)
      ? `@font-face { font-family: "Manrope"; src: url("${pathToFileURL(regularFont).href}") format("truetype"); font-weight: 400; font-style: normal; }`
      : "",
    existsSync(semiboldFont)
      ? `@font-face { font-family: "Manrope"; src: url("${pathToFileURL(semiboldFont).href}") format("truetype"); font-weight: 600; font-style: normal; }`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const itemsHtml = input.tasks
    .map((rawTask, index) => {
      const task = typeof rawTask === "string" ? { text: rawTask } : rawTask;
      let visualHtml = "";
      if (
        task.imageDataUrl &&
        /^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(
          task.imageDataUrl,
        )
      ) {
        visualHtml = `<div class="task-visual"><img src="${task.imageDataUrl}" alt="" /></div>`;
      } else if (task.plot) {
        const plotSvg = renderPlotSvg(task.plot)
          .replaceAll("plot-area", `plot-area-${index}`)
          .replaceAll("axis-arrow", `axis-arrow-${index}`);
        visualHtml = `<div class="task-visual">${plotSvg}</div>`;
      } else if (task.diagramSvg) {
        const clean = sanitizeSvg(task.diagramSvg);
        if (clean) visualHtml = `<div class="task-visual">${clean}</div>`;
      }
      return `
      <li class="task-item">
        <span class="task-num">${index + 1}.</span>
        <div class="task-body">
          <div class="task-text">${renderLatexToHtml(task.text)}</div>
          ${visualHtml}
        </div>
      </li>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(input.title)}</title>
  ${katexCssHref ? `<link rel="stylesheet" href="${katexCssHref}" />` : ""}
  <style>
    ${fontFaceCss}
    @page {
      size: A4;
      margin: 18mm 18mm 20mm 18mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #14181f;
      font-family: "Manrope", "DejaVu Sans", "Liberation Sans", Arial, sans-serif;
      font-size: 11.5pt;
      line-height: 1.55;
      background: #ffffff;
    }
    ol.tasks {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 14pt;
    }
    li.task-item {
      display: flex;
      align-items: flex-start;
      gap: 8pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .task-num {
      font-weight: 600;
      color: #0f172a;
      min-width: 18pt;
      flex-shrink: 0;
    }
    .task-body {
      flex: 1;
      overflow-wrap: break-word;
    }
    .task-visual {
      margin-top: 10pt;
      display: flex;
      justify-content: center;
    }
    .task-visual img {
      max-width: 100%;
      max-height: 220pt;
      height: auto;
      display: block;
    }
    .katex-display {
      margin: 8pt 0;
      overflow-x: visible;
    }
  </style>
</head>
<body>
  <ol class="tasks">
    ${itemsHtml}
  </ol>
</body>
</html>`;
}

export function findChromiumExecutable(): string {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter((x): x is string => Boolean(x));

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new AppError(
    "Chromium не найден для генерации PDF. Установите Chrome/Chromium или задайте CHROMIUM_PATH.",
    500,
  );
}

export async function renderHomeworkPdf(
  input: HomeworkPdfInput,
): Promise<Buffer> {
  assert(input.tasks.length > 0, "Список заданий пуст");
  const chromium = findChromiumExecutable();
  const dir = await mkdtemp(path.join(os.tmpdir(), "fortutor-pdf-"));
  const htmlPath = path.join(dir, "homework.html");
  const pdfPath = path.join(dir, "homework.pdf");

  try {
    await writeFile(htmlPath, buildHomeworkHtml(input), "utf8");
    const htmlUrl = pathToFileURL(htmlPath).href;
    await execFileAsync(
      chromium,
      [
        "--headless",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--allow-file-access-from-files",
        "--no-pdf-header-footer",
        `--print-to-pdf=${pdfPath}`,
        htmlUrl,
      ],
      { timeout: 30000, windowsHide: true },
    );
    const bytes = await readFile(pdfPath);
    assert(
      validateFile(bytes, "application/pdf"),
      "Не удалось сформировать корректный PDF",
    );
    return bytes;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
