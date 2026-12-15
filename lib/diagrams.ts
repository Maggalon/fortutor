export interface PlotCurve {
  expr: string;
  label?: string;
  color?: string;
  xMin?: number;
  xMax?: number;
  dashed?: boolean;
}

export interface PlotPoint {
  x: number;
  y: number;
  label?: string;
}

export interface PlotSpec {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xLabel?: string;
  yLabel?: string;
  xStep?: number;
  yStep?: number;
  curves?: PlotCurve[];
  points?: PlotPoint[];
}

// Detects task statements that explicitly refer to a picture/graph that must be shown.
const VISUAL_REFERENCE =
  /(по\s+график|на\s+график|график[еау]?\s+(функци|зависимост|движени|скорост|изменени)|изображ[её]н|на\s+рисунк|по\s+рисунк|рис\.\s*\d|на\s+черт[её]ж|по\s+черт[её]ж|на\s+схем|по\s+схем|показан[аоы]?\s+на|представлен[аоы]?\s+на|на\s+координатной\s+плоскост)/i;

export function needsVisual(text: string) {
  return VISUAL_REFERENCE.test(text);
}

const PALETTE = ["#1d4ed8", "#dc2626", "#059669", "#7c3aed", "#d97706"];

function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeColor(color: string | undefined, index: number) {
  if (color && /^#[0-9a-f]{3,6}$/i.test(color.trim())) return color.trim();
  return PALETTE[index % PALETTE.length];
}

// --- Safe recursive-descent math expression parser (no eval / Function) ---

type Token =
  | { type: "num"; value: number }
  | { type: "id"; value: string }
  | { type: "op"; value: string }
  | { type: "lparen" }
  | { type: "rparen" }
  | { type: "comma" };

function tokenize(input: string): Token[] {
  const s = input
    .replace(/−/g, "-")
    .replace(/×/g, "*")
    .replace(/·/g, "*")
    .replace(/π/g, "pi")
    .replace(/\*\*/g, "^");
  const raw: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === "." && /\d/.test(s[i + 1] || ""))) {
      let j = i;
      while (j < s.length && /[\d.]/.test(s[j]!)) j++;
      raw.push({ type: "num", value: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j]!)) j++;
      raw.push({ type: "id", value: s.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    if ("+-*/^".includes(ch)) {
      raw.push({ type: "op", value: ch });
      i++;
      continue;
    }
    if (ch === "(") {
      raw.push({ type: "lparen" });
      i++;
      continue;
    }
    if (ch === ")") {
      raw.push({ type: "rparen" });
      i++;
      continue;
    }
    if (ch === ",") {
      raw.push({ type: "comma" });
      i++;
      continue;
    }
    i++;
  }

  // Insert implicit multiplication: 2x, 2(x+1), (x+1)(x-1), x sin(x), 2pi
  const funcs = new Set([
    "sin",
    "cos",
    "tan",
    "tg",
    "cot",
    "ctg",
    "asin",
    "acos",
    "atan",
    "sqrt",
    "abs",
    "ln",
    "log",
    "exp",
    "floor",
    "ceil",
  ]);
  const out: Token[] = [];
  for (let k = 0; k < raw.length; k++) {
    const cur = raw[k]!;
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === "num" ||
        prev.type === "rparen" ||
        (prev.type === "id" && !funcs.has(prev.value));
      const curStartsVal =
        cur.type === "id" || cur.type === "lparen" || cur.type === "num";
      if (prevIsVal && curStartsVal) {
        out.push({ type: "op", value: "*" });
      }
    }
    out.push(cur);
  }
  return out;
}

export function compileMathExpr(expr: string): (x: number) => number {
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub(): (x: number) => number {
    let left = parseMulDiv();
    while (peek()?.type === "op" && "+-".includes((peek() as { value: string }).value)) {
      const op = (consume() as { value: string }).value;
      const right = parseMulDiv();
      const l = left;
      left = op === "+" ? (x) => l(x) + right(x) : (x) => l(x) - right(x);
    }
    return left;
  }

  function parseMulDiv(): (x: number) => number {
    let left = parseUnary();
    while (peek()?.type === "op" && "*/".includes((peek() as { value: string }).value)) {
      const op = (consume() as { value: string }).value;
      const right = parseUnary();
      const l = left;
      left = op === "*" ? (x) => l(x) * right(x) : (x) => l(x) / right(x);
    }
    return left;
  }

  function parseUnary(): (x: number) => number {
    if (peek()?.type === "op" && "+-".includes((peek() as { value: string }).value)) {
      const op = (consume() as { value: string }).value;
      const inner = parseUnary();
      return op === "-" ? (x) => -inner(x) : inner;
    }
    return parsePow();
  }

  function parsePow(): (x: number) => number {
    const base = parsePrimary();
    if (peek()?.type === "op" && (peek() as { value: string }).value === "^") {
      consume();
      const exp = parseUnary();
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  }

  function parsePrimary(): (x: number) => number {
    const tok = peek();
    if (!tok) return () => NaN;
    if (tok.type === "num") {
      consume();
      return () => tok.value;
    }
    if (tok.type === "lparen") {
      consume();
      const inner = parseAddSub();
      if (peek()?.type === "rparen") consume();
      return inner;
    }
    if (tok.type === "id") {
      consume();
      if (tok.value === "x" || tok.value === "t") return (x) => x;
      if (tok.value === "pi") return () => Math.PI;
      if (tok.value === "e") return () => Math.E;
      if (peek()?.type === "lparen") {
        consume();
        const arg = parseAddSub();
        if (peek()?.type === "rparen") consume();
        switch (tok.value) {
          case "sin":
            return (x) => Math.sin(arg(x));
          case "cos":
            return (x) => Math.cos(arg(x));
          case "tan":
          case "tg":
            return (x) => Math.tan(arg(x));
          case "cot":
          case "ctg":
            return (x) => 1 / Math.tan(arg(x));
          case "asin":
            return (x) => Math.asin(arg(x));
          case "acos":
            return (x) => Math.acos(arg(x));
          case "atan":
            return (x) => Math.atan(arg(x));
          case "sqrt":
            return (x) => Math.sqrt(arg(x));
          case "abs":
            return (x) => Math.abs(arg(x));
          case "ln":
            return (x) => Math.log(arg(x));
          case "log":
            return (x) => Math.log10(arg(x));
          case "exp":
            return (x) => Math.exp(arg(x));
          case "floor":
            return (x) => Math.floor(arg(x));
          case "ceil":
            return (x) => Math.ceil(arg(x));
          default:
            return () => NaN;
        }
      }
      return () => NaN;
    }
    consume();
    return () => NaN;
  }

  return parseAddSub();
}

function niceStep(range: number) {
  const rough = range / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-6))));
  const norm = rough / pow;
  const mult = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  return mult * pow;
}

function formatTick(value: number) {
  if (Math.abs(value) < 1e-9) return "0";
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded).replace("-", "−");
}

export function renderPlotSvg(spec: PlotSpec): string {
  const xMin = Number.isFinite(spec.xMin) ? spec.xMin : -5;
  const xMax = Number.isFinite(spec.xMax) && spec.xMax > xMin ? spec.xMax : xMin + 10;
  const yMin = Number.isFinite(spec.yMin) ? spec.yMin : -5;
  const yMax = Number.isFinite(spec.yMax) && spec.yMax > yMin ? spec.yMax : yMin + 10;

  const width = 360;
  const height = 240;
  const padL = 36;
  const padR = 22;
  const padT = 20;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

  const xStep =
    spec.xStep && spec.xStep > 0 && (xMax - xMin) / spec.xStep <= 30
      ? spec.xStep
      : niceStep(xMax - xMin);
  const yStep =
    spec.yStep && spec.yStep > 0 && (yMax - yMin) / spec.yStep <= 30
      ? spec.yStep
      : niceStep(yMax - yMin);

  const gridLines: string[] = [];
  const tickLabels: string[] = [];

  const axisY = yMin <= 0 && yMax >= 0 ? mapY(0) : mapY(yMin);
  const axisX = xMin <= 0 && xMax >= 0 ? mapX(0) : mapX(xMin);

  const firstX = Math.ceil(xMin / xStep - 1e-9) * xStep;
  for (let x = firstX; x <= xMax + 1e-9; x += xStep) {
    const px = mapX(x);
    gridLines.push(
      `<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="#e5e7eb" stroke-width="1"/>`,
    );
    if (Math.abs(x) > 1e-9 || yMin > 0 || yMax < 0) {
      tickLabels.push(
        `<line x1="${px.toFixed(1)}" y1="${(axisY - 3).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(axisY + 3).toFixed(1)}" stroke="#374151" stroke-width="1"/>`,
        `<text x="${px.toFixed(1)}" y="${Math.min(height - 6, axisY + 14).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#4b5563">${escapeXml(formatTick(x))}</text>`,
      );
    }
  }

  const firstY = Math.ceil(yMin / yStep - 1e-9) * yStep;
  for (let y = firstY; y <= yMax + 1e-9; y += yStep) {
    const py = mapY(y);
    gridLines.push(
      `<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="#e5e7eb" stroke-width="1"/>`,
    );
    if (Math.abs(y) > 1e-9 || xMin > 0 || xMax < 0) {
      tickLabels.push(
        `<line x1="${(axisX - 3).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(axisX + 3).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#374151" stroke-width="1"/>`,
        `<text x="${Math.max(4, axisX - 6).toFixed(1)}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#4b5563">${escapeXml(formatTick(y))}</text>`,
      );
    }
  }

  if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
    tickLabels.push(
      `<text x="${(axisX - 5).toFixed(1)}" y="${(axisY + 13).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#4b5563">0</text>`,
    );
  }

  const curvePaths: string[] = [];
  const legendItems: string[] = [];
  const curves = spec.curves || [];
  const ySpan = yMax - yMin;

  curves.forEach((curve, idx) => {
    const fn = compileMathExpr(curve.expr);
    const color = safeColor(curve.color, idx);
    const cMin =
      curve.xMin !== undefined && Number.isFinite(curve.xMin)
        ? Math.max(xMin, curve.xMin)
        : xMin;
    const cMax =
      curve.xMax !== undefined && Number.isFinite(curve.xMax)
        ? Math.min(xMax, curve.xMax)
        : xMax;
    const samples = 240;
    const segments: string[] = [];
    let current: string[] = [];
    let prevY: number | null = null;

    for (let i = 0; i <= samples; i++) {
      const x = cMin + ((cMax - cMin) * i) / samples;
      const y = fn(x);
      const valid =
        Number.isFinite(y) &&
        y >= yMin - ySpan * 0.35 &&
        y <= yMax + ySpan * 0.35;
      const jump = prevY !== null && Math.abs(y - prevY) > ySpan * 1.2;
      if (!valid || jump) {
        if (current.length > 1) segments.push(`M${current.join(" L")}`);
        current = [];
        prevY = null;
      } else {
        current.push(`${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`);
        prevY = y;
      }
    }
    if (current.length > 1) segments.push(`M${current.join(" L")}`);
    if (segments.length) {
      curvePaths.push(
        `<path d="${segments.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${curve.dashed ? ' stroke-dasharray="5 4"' : ""}/>`,
      );
    }
    if (curve.label) {
      const ly = padT + 12 + legendItems.length * 14;
      legendItems.push(
        `<line x1="${padL + 8}" y1="${ly - 3}" x2="${padL + 22}" y2="${ly - 3}" stroke="${color}" stroke-width="2"${curve.dashed ? ' stroke-dasharray="4 3"' : ""}/>` +
          `<text x="${padL + 26}" y="${ly}" font-size="9.5" fill="#111827">${escapeXml(curve.label)}</text>`,
      );
    }
  });

  const pointMarks = (spec.points || [])
    .filter(
      (p) =>
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        p.x >= xMin &&
        p.x <= xMax &&
        p.y >= yMin &&
        p.y <= yMax,
    )
    .map((p) => {
      const px = mapX(p.x);
      const py = mapY(p.y);
      return (
        `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="#111827" stroke="#ffffff" stroke-width="1"/>` +
        (p.label
          ? `<text x="${(px + 6).toFixed(1)}" y="${(py - 5).toFixed(1)}" font-size="10" font-weight="600" fill="#111827">${escapeXml(p.label)}</text>`
          : "")
      );
    });

  const xLabel = escapeXml(spec.xLabel || "x");
  const yLabel = escapeXml(spec.yLabel || "y");

  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%;height:auto;display:block;font-family:Manrope,Arial,sans-serif">
  <defs>
    <clipPath id="plot-area"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath>
    <marker id="axis-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#1f2937"/>
    </marker>
  </defs>
  <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#ffffff" stroke="#d1d5db" stroke-width="1"/>
  ${gridLines.join("\n  ")}
  <line x1="${padL}" y1="${axisY.toFixed(1)}" x2="${padL + plotW + 8}" y2="${axisY.toFixed(1)}" stroke="#1f2937" stroke-width="1.3" marker-end="url(#axis-arrow)"/>
  <line x1="${axisX.toFixed(1)}" y1="${padT + plotH}" x2="${axisX.toFixed(1)}" y2="${padT - 8}" stroke="#1f2937" stroke-width="1.3" marker-end="url(#axis-arrow)"/>
  <text x="${padL + plotW + 10}" y="${(axisY + 4).toFixed(1)}" font-size="10.5" font-weight="600" fill="#111827">${xLabel}</text>
  <text x="${(axisX + 6).toFixed(1)}" y="${padT - 5}" font-size="10.5" font-weight="600" fill="#111827">${yLabel}</text>
  ${tickLabels.join("\n  ")}
  <g clip-path="url(#plot-area)">
    ${curvePaths.join("\n    ")}
  </g>
  ${pointMarks.join("\n  ")}
  ${legendItems.join("\n  ")}
</svg>`;
}

// --- Safe SVG sanitizer for Gemini-generated geometry / physics diagrams ---

const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "path",
  "line",
  "circle",
  "ellipse",
  "rect",
  "polygon",
  "polyline",
  "text",
  "tspan",
  "defs",
  "marker",
  "clippath",
  "title",
]);

export function sanitizeSvg(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0].trim();
  if (svg.length > 40000) return null;

  // Reject dangerous constructs outright
  if (
    /<(script|foreignObject|iframe|object|embed|image|use|style|link|meta)\b/i.test(
      svg,
    ) ||
    /\bon[a-z]+\s*=/i.test(svg) ||
    /javascript:/i.test(svg) ||
    /data:/i.test(svg) ||
    /\b(?:xlink:)?href\s*=/i.test(svg) ||
    /url\(\s*['"]?(?!#)/i.test(svg)
  ) {
    return null;
  }

  // Verify every tag name is in the strict allowlist
  const tagMatches = svg.matchAll(/<\/?\s*([a-zA-Z][\w:-]*)/g);
  for (const m of tagMatches) {
    const tag = m[1]!.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return null;
  }

  // Ensure responsive sizing in PDF & modal preview
  svg = svg.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    const hasViewBox = /\bviewBox\s*=/i.test(attrs);
    const cleaned = attrs
      .replace(/\bstyle\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .trim();
    return `<svg ${cleaned}${hasViewBox ? "" : ' viewBox="0 0 320 220"'} style="max-width:360px;max-height:240px;width:100%;height:auto;display:block">`;
  });

  return svg;
}
