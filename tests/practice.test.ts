import test from "node:test";
import assert from "node:assert/strict";
import { checkAnswer, profile } from "../lib/practice";
import { generatePractice, practiceSchema } from "../lib/practice-ai";

const exam = {
  mode: "exam",
  number: 7,
  variant: 0,
  count: 2,
  level: "Средний",
} as const;
test("Сравнение без округления и без вычисления произвольных выражений", () => {
  for (const value of ["−3 / 2", "-1,50", "-1.5"])
    assert.equal(checkAnswer(value, "-1.5"), true);
  assert.equal(checkAnswer("0,1", "0.100000000001"), false);
  assert.equal(checkAnswer("1/3", "0.333333333333"), false);
  for (const value of ["1/0", "1+1", "", "1e2", "0x10"])
    assert.equal(checkAnswer(value, "2"), null);
});
test("Только допустимые номера и типы профильного ЕГЭ", () => {
  assert.equal(profile.length, 12);
  for (const patch of [
    { number: 13 },
    { number: 0 },
    { variant: 5 },
    { variant: -1 },
    { count: 6 },
    { count: 0 },
    { mode: "topic", topic: "  " },
  ]) {
    assert.equal(
      practiceSchema.safeParse({ ...exam, ...patch }).success,
      false,
    );
  }
  assert.equal(
    practiceSchema.parse({ ...exam, mode: "topic", topic: " Производная " })
      .mode,
    "topic",
  );
});
test("Генератор задаёт типы и отклоняет непригодные подборки", async (t) => {
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  });
  const first = { text: "Вычислите $2^3$.", answer: "8" };
  const second = { text: "Вычислите $3^2$.", answer: "9" };
  let tasks = [first, second];
  let types: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      const payload = JSON.parse(String(options.body));
      types = JSON.parse(payload.contents[0].parts[0].text).typesInOrder;
      return Response.json({
        candidates: [
          { content: { parts: [{ text: JSON.stringify({ tasks }) }] } },
        ],
      });
    },
  );
  assert.deepEqual(await generatePractice(exam), { tasks });
  assert.equal(new Set(types).size, 2);
  await generatePractice({ ...exam, variant: 3 });
  assert.deepEqual(types, ["Логарифмы", "Логарифмы"]);
  for (tasks of [
    [first],
    [first, first],
    [first, { ...second, answer: "9 см" }],
    [first, { ...second, text: "На рисунке дана прямая." }],
  ]) {
    await assert.rejects(generatePractice(exam), /числовыми/);
  }
});

test("Уровень передаётся только для произвольной темы", () => {
  const params = practiceSchema.parse(exam);
  assert.ok(!("level" in params));
  assert.deepEqual(practiceSchema.parse({ ...exam, mode: "paper" }), {
    mode: "paper",
  });
  assert.equal(
    practiceSchema.safeParse({ mode: "topic", topic: "Синус", count: 2 })
      .success,
    false,
  );
});

test("У каждого графического подтипа ЕГЭ есть рисунок и числовой ответ", async () => {
  for (const number of [1, 2, 3, 8, 11]) {
    for (let variant = 1; variant < profile[number - 1].length; variant++) {
      const { tasks } = await generatePractice({
        mode: "exam",
        number,
        variant,
        count: 5,
      });
      assert.equal(tasks.length, 5);
      assert.equal(new Set(tasks.map((t) => t.text + t.diagramSvg)).size, 5);
      for (const task of tasks) {
        assert.equal(checkAnswer(task.answer, task.answer), true);
        assert.match(task.diagramSvg!, /^<svg.*xmlns=/);
        assert.doesNotMatch(task.diagramSvg!, /NaN|Infinity|undefined/);
        if (number >= 8) assert.match(task.diagramSvg!, /<path d="M\d/);
      }
    }
  }
});

test("Первая часть содержит задания 1–12 по порядку, без пропусков", async (t) => {
  const key = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  t.after(() => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  });
  const numbers = [4, 5, 6, 7, 9, 10, 12];
  const sample = numbers.map((number) => ({
    number,
    text: "Тестовое задание " + number,
    answer: String(number),
  }));
  let tasks: unknown[] = sample;
  let plan: { number: number; difficulty: string }[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, options: RequestInit) => {
      const payload = JSON.parse(String(options.body));
      const input = JSON.parse(payload.contents[0].parts[0].text);
      plan = input.plan;
      return Response.json({
        candidates: [
          { content: { parts: [{ text: JSON.stringify({ tasks }) }] } },
        ],
      });
    },
  );
  const result = await generatePractice({ mode: "paper" });
  assert.deepEqual(
    plan.map((s) => s.number),
    numbers,
  );
  assert.deepEqual(
    plan.filter((s) => s.difficulty === "повышенный").map((s) => s.number),
    [5, 9, 10, 12],
  );
  assert.equal(result.tasks.length, 12);
  for (const [i, task] of result.tasks.entries()) {
    if (numbers.includes(i + 1)) assert.equal(task.answer, String(i + 1));
    else assert.ok(task.diagramSvg);
  }
  for (tasks of [
    sample.slice(1),
    [...sample].reverse(),
    [sample[0], ...sample.slice(0, 6)],
  ])
    await assert.rejects(generatePractice({ mode: "paper" }), /числовыми/);

  const topic = {
    mode: "topic",
    topic: "Графики",
    level: "Средний",
    count: 1,
  } as const;
  const graph = {
    text: "По графику найдите значение функции в нуле.",
    answer: "0",
  };
  tasks = [
    {
      ...graph,
      plot: { xMin: -5, xMax: 5, yMin: -5, yMax: 5, curves: [{ expr: "x^2" }] },
    },
  ];
  assert.match(
    (await generatePractice(topic)).tasks[0].diagramSvg!,
    /<path d="M\d/,
  );
  const circle = { text: "Найдите радиус окружности на рисунке.", answer: "4" };
  tasks = [
    { ...circle, diagramSvg: '<svg><circle cx="40" cy="50" r="20"/></svg>' },
  ];
  assert.match(
    (await generatePractice({ ...topic, topic: "Окружности" })).tasks[0]
      .diagramSvg!,
    /<circle/,
  );
  for (tasks of [
    [graph],
    [{ ...graph, plot: { curves: [{ expr: "99999" }], yMin: -1, yMax: 1 } }],
    [{ ...circle, diagramSvg: "<svg><script>alert()</script></svg>" }],
  ])
    await assert.rejects(generatePractice(topic), /числовыми/);
});
