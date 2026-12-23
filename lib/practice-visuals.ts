import { renderPlotSvg, type PlotSpec } from "./diagrams";
import type { PracticeTask } from "./practice";

const int = (min: number, max: number) =>
  min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(list: T[]) => list[int(0, list.length - 1)];
const triples = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
];
const point = (x: number, y: number) => ({ x, y });

function diagram(
  text: string,
  answer: number,
  shapes: string,
  labels: [string, number, number][],
): PracticeTask {
  const notes = labels
    .map(
      ([s, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle">${s}</text>`,
    )
    .join("");
  return {
    text,
    answer: String(answer),
    diagramSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -16 320 242">
  <g stroke="#183bbc" fill="none" stroke-width="2" stroke-linejoin="round">${shapes}</g>
  <g font-family="Arial,sans-serif" font-size="15" font-style="italic" fill="#18213d">${notes}</g></svg>`,
  };
}

function plane(type: number) {
  const k = int(1, 9);
  if (type === 1) {
    const [a, b, c] = pick(triples);
    const h = Math.round((218 * a) / b);
    return diagram(
      `В треугольнике $ABC$ угол $C$ прямой, $AC=${b * k}$, $AB=${c * k}$. Найдите $BC$.`,
      a * k,
      `<path d="M50 175H268V${175 - h}Z M255 175v-13h13"/>`,
      [
        ["A", 40, 184],
        ["C", 278, 190],
        ["B", 273, 165 - h],
      ],
    );
  }
  if (type === 2) {
    const [a, b, c] = pick(triples);
    const h = Math.round((120 * a) / b);
    return diagram(
      `Диагонали ромба $ABCD$ равны $${2 * a * k}$ и $${2 * b * k}$. Найдите периметр ромба.`,
      4 * c * k,
      `<path d="M40 105L160 ${105 - h} 280 105 160 ${105 + h}Z"/><path stroke-dasharray="5 4" d="M40 105H280M160 ${105 - h}V${105 + h}"/>`,
      [
        ["A", 28, 110],
        ["B", 160, 96 - h],
        ["C", 292, 110],
        ["D", 160, 122 + h],
      ],
    );
  }
  if (type === 3) {
    const angle = int(26, 73),
      x = 82 * Math.sin((angle * Math.PI) / 180),
      y = 105 + 82 * Math.cos((angle * Math.PI) / 180);
    return diagram(
      `Центральный угол $AOB$ равен $${angle * 2}^\\circ$. Найдите вписанный угол $ACB$, опирающийся на ту же дугу. Ответ дайте в градусах.`,
      angle,
      `<circle cx="160" cy="105" r="82"/><path d="M160 23L${160 - x} ${y} 160 105 ${160 + x} ${y}Z"/><circle cx="160" cy="105" r="3" fill="#183bbc"/>`,
      [
        ["A", 151 - x, y + 13],
        ["B", 169 + x, y + 13],
        ["C", 160, 17],
        ["O", 160, 96],
      ],
    );
  }
  const a = int(6, 16),
    b = a + 2 * k,
    h = int(4, 11);
  const left = 160 - (110 * a) / b;
  return diagram(
    `Основания трапеции $ABCD$ равны $${a}$ и $${b}$, высота $BH=${h}$. Найдите площадь трапеции.`,
    ((a + b) * h) / 2,
    `<path d="M50 170L${left} 48H${320 - left}L270 170Z"/><path d="M${left} 48V170m0-12h12v12"/>`,
    [
      ["A", 45, 188],
      ["B", left, 39],
      ["C", 320 - left, 39],
      ["D", 275, 188],
      ["H", left, 188],
    ],
  );
}

function vectors(type: number) {
  const s = int(1, 2),
    [a, b] = pick([
      [3, 4],
      [4, 3],
    ]);
  const x =
    type === 1 ? a * s * pick([-1, 1]) : pick([-4, -3, -2, -1, 1, 2, 3, 4]);
  const y = type === 1 ? b * s * pick([-1, 1]) : int(1, 4);
  let u = int(-4, 4),
    v = int(-4, -1);
  const angle = pick([45, 90, 135]);
  if (type === 4) {
    [u, v] =
      angle === 90 ? [-y, x] : angle === 45 ? [x - y, x + y] : [-x - y, x - y];
  } else if (x * v === y * u) u++;
  const r = Math.max(5, Math.abs(x), Math.abs(y), Math.abs(u), Math.abs(v));
  const scale = 82 / r;
  const arrow = (dx: number, dy: number, color: string) =>
    `<path stroke="${color}" stroke-width="2.6" d="M160 105l${dx * scale} ${-dy * scale}"/><path transform="translate(${160 + dx * scale} ${105 - dy * scale}) rotate(${(Math.atan2(-dy, dx) * 180) / Math.PI})" fill="${color}" stroke="none" d="M0 0L-10 -4 -8 0 -10 4Z"/>`;
  const grid = Array.from(
    { length: 2 * r + 1 },
    (_, i) =>
      `M${160 + (i - r) * scale} 23v164M78 ${105 + (i - r) * scale}h164`,
  ).join("");
  const shapes =
    `<path d="${grid}" stroke="#cbd5e1" stroke-width="1"/><path d="M68 105h184m-6 -4 6 4-6 4M160 194V13m-4 6 4-6 4 6" stroke="#18213d" stroke-width="1.3"/>` +
    arrow(x, y, "#183bbc") +
    (type === 1 ? "" : arrow(u, v, "#b53926"));
  const label = (
    name: string,
    dx: number,
    dy: number,
  ): [string, number, number] => {
    const gap = 13 / Math.hypot(dx, dy);
    return [
      name,
      160 + dx * (scale + gap) + (dx === 0 ? -10 : 0),
      110 - dy * (scale + gap) - (dy === 0 ? 10 : 0),
    ];
  };
  const labels: [string, number, number][] = [
    ["O", u < 0 && type !== 1 ? 171 : 148, 120],
    ["x", 264, 110],
    ["y", 171, 16],
    label("A", x, y),
  ];
  if (type !== 1) labels.push(label("B", u, v));
  const minus = int(0, 1);
  const [question, answer] = (
    [
      ["длину вектора $\\overrightarrow{OA}$", 5 * s],
      [
        `абсциссу вектора $\\overrightarrow{OA}${minus ? "-" : "+"}\\overrightarrow{OB}$`,
        x + (minus ? -u : u),
      ],
      [
        "скалярное произведение векторов $\\overrightarrow{OA}$ и $\\overrightarrow{OB}$",
        x * u + y * v,
      ],
      [
        "угол между векторами $\\overrightarrow{OA}$ и $\\overrightarrow{OB}$ в градусах",
        angle,
      ],
    ] as const
  )[type - 1];
  return diagram(
    `Сторона клетки равна единице. Найдите ${question}.`,
    answer,
    shapes,
    labels,
  );
}

function solid(type: number) {
  const a = int(2, 10),
    b = int(3, 12),
    h = int(2, 12);
  if (type === 1)
    return diagram(
      `В прямоугольном параллелепипеде $AB=${a}$, $BC=${b}$, $AA_1=${h}$. Найдите площадь его полной поверхности.`,
      2 * (a * b + a * h + b * h),
      '<path d="M57 170H206L265 127V34H116L57 77ZM57 77H206L265 34M206 77V170"/><path stroke-dasharray="5 4" d="M57 170L116 127H265M116 127V34"/>',
      [
        ["A", 48, 186],
        ["B", 210, 187],
        ["C", 276, 132],
        ["A₁", 43, 79],
      ],
    );
  if (type === 2)
    return diagram(
      `В правильной четырёхугольной пирамиде $SABCD$ сторона основания равна $${a}$, высота $SO=${3 * h}$. Найдите объём пирамиды.`,
      a * a * h,
      '<path d="M40 174H212L280 118 160 22ZM160 22L212 174"/><path stroke-dasharray="5 4" d="M40 174L108 118H280M108 118L160 22V146M40 174L280 118M108 118L212 174"/>',
      [
        ["A", 32, 190],
        ["B", 215, 190],
        ["C", 291, 123],
        ["D", 97, 113],
        ["S", 160, 17],
        ["O", 160, 164],
      ],
    );
  if (type === 3)
    return diagram(
      `В цилиндр вписан конус с тем же основанием и той же высотой. Объём цилиндра равен $${3 * a * b + h * 3}$. Найдите объём конуса.`,
      a * b + h,
      '<ellipse cx="160" cy="40" rx="80" ry="22"/><path d="M80 40V166a80 22 0 0 0 160 0V40M80 166L160 40 240 166"/><path stroke-dasharray="5 4" d="M80 166a80 22 0 0 1 160 0M160 40V166"/>',
      [],
    );
  const [d, r, R] = pick(triples);
  const y = 105 - (81 * d) / R,
    rx = (81 * r) / R;
  return diagram(
    `Сфера радиуса $${R * a}$ пересечена плоскостью на расстоянии $${d * a}$ от центра $O$. Найдите радиус полученного сечения.`,
    r * a,
    `<circle cx="160" cy="105" r="81"/><ellipse cx="160" cy="${y}" rx="${rx}" ry="14"/><path stroke-dasharray="5 4" d="M160 105V${y}h${rx}Z"/>`,
    [["O", 150, 119]],
  );
}

function graph(
  text: string,
  answer: number,
  expr: string,
  settings: Partial<PlotSpec> = {},
): PracticeTask {
  const plot = {
    xMin: -6,
    xMax: 6,
    yMin: -5,
    yMax: 5,
    xStep: 1,
    yStep: 1,
    curves: [{ expr }],
    ...settings,
  };
  return { text, answer: String(answer), diagramSvg: renderPlotSvg(plot) };
}

function derivative(type: number) {
  const a = int(-2, -1),
    b = int(1, 4);
  if (type === 2) {
    const sign = pick([-1, 1]),
      positive = int(0, 1);
    return graph(
      `На рисунке дан график производной $f'(x)$. Сколько целых точек на отрезке $[-5;5]$ удовлетворяют условию $f'(x)${positive ? ">" : "<"}0$?`,
      (sign === 1) === !!positive ? 10 - (b - a) : b - a - 1,
      `${sign}*(x-(${a}))*(x-${b})/8`,
      { points: [point(a, 0), point(b, 0)] },
    );
  }
  if (type === 4) {
    const height = int(1, 4);
    return graph(
      `На рисунке изображён график функции $f(x)$. Функция $F$ — её первообразная. Найдите $F(${b})-F(${a})$.`,
      ((b - a) * height) / 2,
      `${height}*(x-(${a}))/${b - a}`,
      { points: [point(a, 0), point(b, height)] },
    );
  }
  if (type === 3) {
    const base = int(1, 4),
      m = int(1, 3),
      t = int(1, 3);
    return graph(
      `На графике показана зависимость координаты $s$ (в метрах) от времени $t$ (в секундах). Найдите скорость точки в момент $t=${t}$ с. Ответ дайте в м/с.`,
      m,
      `${m}*x+${base}`,
      {
        xMin: 0,
        xMax: 6,
        yMin: 0,
        yMax: 16,
        yStep: 2,
        xLabel: "t",
        yLabel: "s",
        points: [point(0, base), point(4, base + 4 * m)],
      },
    );
  }
  const m = pick([-1.5, -1, -0.5, 0.5, 1, 1.5]),
    c = int(-1, 1);
  const line = `${m}*x+(${c})`;
  return graph(
    `На рисунке показаны график функции $f$ и касательная к нему в точке с абсциссой $x_0=${a}$. Найдите $f'(x_0)$.`,
    m,
    line,
    {
      curves: [{ expr: `(x-(${a}))^2/4+${line}` }, { expr: line }],
      points: [point(-2, c - 2 * m), point(2, c + 2 * m)],
    },
  );
}

function functions(type: number) {
  const m = pick([-2, -1, 1, 2]),
    c = int(-3, 3),
    x = int(7, 14);
  if (type === 1)
    return graph(
      `На рисунке изображён график функции $f(x)=kx+b$. Найдите $f(${x})$.`,
      m * x + c,
      `${m}*x+(${c})`,
      { points: [point(0, c), point(1, m + c)] },
    );
  if (type === 2)
    return graph(
      `На рисунке изображена парабола $f(x)=ax^2+bx+c$. Найдите $f(${x})$.`,
      (x - m) ** 2 + c,
      `(x-(${m}))^2+(${c})`,
      { points: [point(m, c), point(m - 1, c + 1), point(m + 1, c + 1)] },
    );
  if (type === 3) {
    const k = m * 2,
      n = pick([2, 4, 5, 8, 10]);
    return graph(
      `На рисунке изображён график функции $f(x)=\\dfrac{k}{x}+b$. При каком значении $x$ выполняется $f(x)=${c + n * k}$?`,
      1 / n,
      `${k}/x+(${c})`,
      { points: [point(-2, c - m), point(2, c + m)] },
    );
  }
  if (type === 4) {
    const base = int(2, 4),
      h = int(-3, 1),
      t = int(4, 7);
    return graph(
      `На рисунке изображён график функции $f(x)=a^x+b$. Найдите $f(${t})$.`,
      base ** t + h,
      `${base}^x+(${h})`,
      { points: [point(0, 1 + h), point(1, base + h)] },
    );
  }
  const t = int(7, 12),
    k = int(1, 3);
  // The intersection is outside the visible window.
  return graph(
    `На рисунке изображены графики функций $f(x)=ax+b$ и $g(x)=cx+d$. Найдите абсциссу точки их пересечения.`,
    t,
    "",
    {
      yMin: -8,
      yMax: 8,
      yStep: 2,
      curves: [
        { expr: `${k}*x-${Math.floor(t / 2)}` },
        { expr: `${k - 1}*x+${Math.ceil(t / 2)}` },
      ],
      points: [
        point(0, -Math.floor(t / 2)),
        point(2, 2 * k - Math.floor(t / 2)),
        point(0, Math.ceil(t / 2)),
        point(-2, Math.ceil(t / 2) - 2 * (k - 1)),
      ],
    },
  );
}

export function examVisual(number: number, type: number): PracticeTask {
  switch (number) {
    case 1:
      return plane(type);
    case 2:
      return vectors(type);
    case 3:
      return solid(type);
    case 8:
      return derivative(type);
    case 11:
      return functions(type);
    default:
      throw new Error("Нет шаблона для этого номера");
  }
}
