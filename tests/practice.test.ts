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
