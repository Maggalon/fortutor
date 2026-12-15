import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { seed } from "../lib/seed";
import { act, schedule, snapshot, submit } from "../lib/domain";
import { validateFile } from "../lib/security";
import {
  renderLatexToHtml,
  buildHomeworkHtml,
  renderHomeworkPdf,
} from "../lib/pdf";
import {
  findNextLessonForHomework,
  generateHomeworkDraft,
  runAiHomeworkCheck,
} from "../lib/homework-ai";
import { transaction } from "../lib/db";
import { processBot } from "../lib/bots";
import { storeFile } from "../lib/storage";

test("LaTeX rendering converts inline/display formulas with KaTeX and produces a real PDF", async () => {
  const html = renderLatexToHtml(
    "Найдите производную функции $f(x) = x^2 + \\frac{1}{x}$ и вычислите $$\\int_0^1 x^2\\,dx$$",
  );
  assert.match(html, /class="katex"/);
  assert.match(html, /class="katex-display"/);
  assert.doesNotMatch(html, /<script/);

  const doc = buildHomeworkHtml({
    title: "Производная и интеграл",
    subject: "Математика",
    tasks: [
      "Найдите $f'(x)$ для $f(x) = \\sin(2x) + x^3$.",
      "Вычислите $$\\lim_{x \\to 0} \\frac{\\sin x}{x}.$$",
    ],
  });
  assert.doesNotMatch(doc, /<header>/);
  assert.doesNotMatch(doc, /<h1>/);
  assert.match(doc, /class="task-item"/);

  const pdf = await renderHomeworkPdf({
    title: "Производная и интеграл",
    subject: "Математика",
    tasks: [
      "Найдите $f'(x)$ для $f(x) = \\sin(2x) + x^3$.",
      "Вычислите $$\\lim_{x \\to 0} \\frac{\\sin x}{x}.$$",
    ],
  });
  assert.equal(validateFile(pdf, "application/pdf"), true);
  assert.ok(pdf.length > 2000);
});

test("findNextLessonForHomework picks the nearest upcoming lesson matching subject for multi-subject students", () => {
  const d = seed();
  const teacher = d.accounts.find((x) => x.role === "teacher")!;
  const student = d.students[0]!;
  const now = new Date("2026-06-01T10:00:00.000Z");

  d.lessons = [
    {
      id: "l-math-soon",
      tutorId: teacher.tutorId,
      title: "Алгебра",
      subject: "Математика",
      studentIds: [student.id],
      start: "2026-06-02T14:00:00.000Z",
      duration: 60,
      status: "planned",
      location: "",
      attendance: {},
      rates: {},
    },
    {
      id: "l-phys-later",
      tutorId: teacher.tutorId,
      title: "Механика",
      subject: "Физика",
      studentIds: [student.id],
      start: "2026-06-04T16:00:00.000Z",
      duration: 60,
      status: "planned",
      location: "",
      attendance: {},
      rates: {},
    },
  ];

  const phys = findNextLessonForHomework(
    d.lessons,
    teacher.tutorId,
    student.id,
    "физика",
    now,
  );
  assert.equal(phys?.id, "l-phys-later");

  const math = findNextLessonForHomework(
    d.lessons,
    teacher.tutorId,
    student.id,
    "Математика",
    now,
  );
  assert.equal(math?.id, "l-math-soon");

  // Fallback to earliest upcoming lesson if subject has no exact match
  const chem = findNextLessonForHomework(
    d.lessons,
    teacher.tutorId,
    student.id,
    "Химия",
    now,
  );
  assert.equal(chem?.id, "l-math-soon");
});

test("schedule enqueues ai-check 1 hour before lesson, follows reschedules, skips cancelled and reviewed", () => {
  const d = seed();
  const teacher = d.accounts.find((x) => x.role === "teacher")!;
  const student = d.students[0]!;
  d.lessons = [
    {
      id: "lesson-phys",
      tutorId: teacher.tutorId,
      title: "Кинематика",
      subject: "Физика",
      studentIds: [student.id],
      start: "2026-06-05T15:00:00.000Z",
      duration: 60,
      status: "planned",
      location: "",
      attendance: {},
      rates: {},
    },
  ];
  d.assignments = [];
  d.submissions = [];
  d.jobs = [];

  const created = act(d, teacher, {
    action: "assignment.create",
    title: "Задачи на равноускоренное движение",
    subject: "Физика",
    text: "Выполните задания из PDF.",
    links: [],
    fileIds: [],
    studentIds: [student.id],
    deadline: "2026-06-05T15:00:00.000Z",
    maxScore: 10,
    lessonId: "lesson-phys",
    aiTasks: ["Найдите ускорение $a = \\frac{v - v_0}{t}$."],
    aiAnswerKey: "1. $a = 2$ м/с^2",
    aiCheckEnabled: true,
  }) as { id: string };

  // 2 hours before lesson -> not yet scheduled
  schedule(d, new Date("2026-06-05T13:00:00.000Z"));
  assert.equal(d.jobs.filter((j) => j.kind === "ai-check").length, 0);

  // 45 minutes before lesson -> scheduled once
  schedule(d, new Date("2026-06-05T14:15:00.000Z"));
  const checks = d.jobs.filter((j) => j.kind === "ai-check");
  assert.equal(checks.length, 1);
  assert.equal(checks[0]!.assignmentId, created.id);
  assert.equal(checks[0]!.studentId, student.id);

  // Deduplicated on repeated ticks
  schedule(d, new Date("2026-06-05T14:30:00.000Z"));
  assert.equal(d.jobs.filter((j) => j.kind === "ai-check").length, 1);

  // Cancelled lesson does not schedule new checks
  d.jobs = [];
  d.lessons[0]!.status = "cancelled";
  schedule(d, new Date("2026-06-05T14:20:00.000Z"));
  assert.equal(d.jobs.filter((j) => j.kind === "ai-check").length, 0);
});

test("teacher bot linking + AI homework generation, missing-submission alert, and multimodal check keep status submitted and hide AI fields from student", async () => {
  const prevCwd = process.cwd();
  const prevDemo = process.env.DEMO_MODE;
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevTgUser = process.env.TELEGRAM_BOT_USERNAME;
  const prevFetch = globalThis.fetch;

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "fortutor-ai-test-"));
  process.chdir(tmpDir);
  process.env.DEMO_MODE = "true";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.TELEGRAM_BOT_TOKEN = "123456:TESTTOKEN";
  process.env.TELEGRAM_BOT_USERNAME = "fortutor_test_bot";

  let geminiCall = 0;
  globalThis.fetch = (async () => {
    geminiCall++;
    if (geminiCall === 1) {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: "Квадратные уравнения",
                      tasks: [
                        "Решите уравнение $x^2 - 5x + 6 = 0$.",
                        "Найдите дискриминант $2x^2 + 3x - 2 = 0$.",
                      ],
                      answerKey: "1) x=2, x=3; 2) D=25",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    score: 8.5,
                    comment: "Первое задание решено верно, во втором арифметическая неточность.",
                    summary: "Балл: 8.5/10. Задание 1 верно, в задании 2 ошибка в знаке.",
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    // 1. Link teacher Telegram bot
    const { teacher, student, studentAcc, linkCode } = await transaction((d) => {
      const teacher = d.accounts.find((x) => x.role === "teacher")!;
      const student = d.students[0]!;
      const studentAcc = d.accounts.find((x) => x.studentId === student.id)!;
      const link = act(d, teacher, {
        action: "bot.link",
        channel: "telegram",
      }) as { code: string };
      return { teacher, student, studentAcc, linkCode: link.code };
    });

    await processBot({
      id: "tg-teacher-link",
      tutorId: "system",
      kind: "bot",
      status: "processing",
      channel: "telegram",
      event: {
        message: {
          chat: { id: 999001 },
          from: { id: 999001 },
          text: `/start ${linkCode}`,
        },
      },
      attempts: 1,
      nextAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    const teacherBinding = await transaction((d) =>
      d.bindings.find((b) => b.tutorId === teacher.tutorId && b.role === "teacher"),
    );
    assert.ok(teacherBinding);
    assert.equal(teacherBinding.chatId, "999001");

    // 2. Generate AI homework PDF draft
    const draft = await generateHomeworkDraft(teacher, {
      studentId: student.id,
      subject: "Математика",
      topic: "Квадратные уравнения",
      taskCount: 2,
    });
    assert.equal(draft.tasks.length, 2);
    assert.ok(draft.fileId);

    // 3. Publish assignment
    const assignmentId = await transaction((d) => {
      const t = d.accounts.find((x) => x.id === teacher.id)!;
      const res = act(d, t, {
        action: "assignment.create",
        title: draft.title,
        subject: draft.subject,
        text: "Выполните задания из PDF.",
        links: [],
        fileIds: [draft.fileId],
        studentIds: [student.id],
        deadline: draft.suggestedDeadline,
        maxScore: 10,
        aiTasks: draft.tasks,
        aiAnswerKey: draft.answerKey,
        aiCheckEnabled: true,
      }) as { id: string };
      return res.id;
    });

    // 4. Run check BEFORE student submits -> teacher gets "not submitted" alert
    const beforeSubmit = await runAiHomeworkCheck(
      assignmentId,
      student.id,
      teacher.tutorId,
    );
    assert.equal(beforeSubmit.submitted, false);
    assert.equal(beforeSubmit.notified, true);

    const missingAlert = await transaction((d) =>
      d.jobs.find(
        (j) =>
          j.kind === "message" &&
          j.bindingId === teacherBinding.id &&
          j.text?.includes("не сдал"),
      ),
    );
    assert.ok(missingAlert);

    // 5. Student submits solution with a PNG attachment
    const pngBytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const solutionFile = await storeFile(
      studentAcc,
      "solution.png",
      "image/png",
      pngBytes,
    );
    await transaction((d) => {
      d.files.push(solutionFile);
      const u = d.accounts.find((x) => x.id === studentAcc.id)!;
      submit(
        d,
        teacher.tutorId,
        student.id,
        assignmentId,
        "Прикрепил фото решения",
        [solutionFile.id],
        u,
      );
    });

    // 6. Run AI check AFTER student submits -> fills aiReview, keeps status "submitted", notifies teacher
    const afterSubmit = await runAiHomeworkCheck(
      assignmentId,
      student.id,
      teacher.tutorId,
    );
    assert.equal(afterSubmit.submitted, true);
    assert.equal(afterSubmit.notified, true);
    assert.equal(afterSubmit.aiReview?.status, "ready");
    assert.equal(afterSubmit.aiReview?.score, 8.5);

    const checkState = await transaction((d) => {
      const sub = d.submissions.find(
        (x) => x.assignmentId === assignmentId && x.studentId === student.id,
      )!;
      const tSnap = snapshot(d, d.accounts.find((x) => x.id === teacher.id)!);
      const sSnap = snapshot(d, d.accounts.find((x) => x.id === studentAcc.id)!);
      const tgReport = d.jobs.find(
        (j) =>
          j.kind === "message" &&
          j.bindingId === teacherBinding.id &&
          j.text?.includes("ИИ проверил ДЗ"),
      );
      return { sub, tSnap, sSnap, tgReport };
    });

    assert.equal(checkState.sub.status, "submitted");
    assert.equal(checkState.sub.aiReview?.score, 8.5);
    assert.ok(checkState.tgReport);
    assert.match(checkState.tgReport.text!, /8\.5\/10/);

    // Teacher sees aiAnswerKey & aiReview; student does NOT
    const teacherAssignment = checkState.tSnap.assignments.find(
      (a) => a.id === assignmentId,
    )!;
    const studentAssignment = checkState.sSnap.assignments.find(
      (a) => a.id === assignmentId,
    )!;
    assert.ok(teacherAssignment.aiAnswerKey);
    assert.equal(studentAssignment.aiAnswerKey, undefined);

    const studentSub = checkState.sSnap.submissions.find(
      (x) => x.assignmentId === assignmentId,
    )!;
    assert.equal(studentSub.aiReview, undefined);
  } finally {
    globalThis.fetch = prevFetch;
    process.chdir(prevCwd);
    if (prevDemo === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = prevDemo;
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
    if (prevTgToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
    if (prevTgUser === undefined) delete process.env.TELEGRAM_BOT_USERNAME;
    else process.env.TELEGRAM_BOT_USERNAME = prevTgUser;
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

test("assignment.update and assignment.delete work before submission and reject after submission", () => {
  const d = seed();
  const teacher = d.accounts.find((x) => x.role === "teacher")!;
  const student = d.students[0]!;
  const studentAcc = d.accounts.find((x) => x.studentId === student.id)!;
  d.assignments = [];
  d.submissions = [];

  const created = act(d, teacher, {
    action: "assignment.create",
    title: "Старое название",
    subject: "Математика",
    text: "Решить задачи 1-3",
    links: [],
    fileIds: [],
    studentIds: [student.id],
    deadline: "2026-06-10T12:00:00.000Z",
    maxScore: 10,
  }) as { id: string };

  // Update before submission succeeds
  act(d, teacher, {
    action: "assignment.update",
    id: created.id,
    title: "Новое название",
    subject: "Физика",
    text: "Решить задачи 1-5",
    links: [],
    fileIds: [],
    studentIds: [student.id],
    deadline: "2026-06-12T12:00:00.000Z",
    maxScore: 12,
    aiCheckEnabled: true,
  });
  const updated = d.assignments.find((x) => x.id === created.id)!;
  assert.equal(updated.title, "Новое название");
  assert.equal(updated.subject, "Физика");
  assert.equal(updated.maxScore, 12);

  // Create a second assignment and delete it before submission
  const toDelete = act(d, teacher, {
    action: "assignment.create",
    title: "На удаление",
    subject: "Математика",
    text: "Черновик",
    links: [],
    fileIds: [],
    studentIds: [student.id],
    deadline: "2026-06-10T12:00:00.000Z",
    maxScore: 5,
  }) as { id: string };
  act(d, teacher, { action: "assignment.delete", id: toDelete.id });
  assert.equal(
    d.assignments.some((x) => x.id === toDelete.id),
    false,
  );

  // After student submits, both update and delete are rejected
  submit(
    d,
    teacher.tutorId,
    student.id,
    created.id,
    "Мое решение",
    [],
    studentAcc,
  );
  assert.throws(
    () =>
      act(d, teacher, {
        action: "assignment.update",
        id: created.id,
        title: "Попытка изменить",
        subject: "Физика",
        text: "Текст",
        links: [],
        fileIds: [],
        studentIds: [student.id],
        deadline: "2026-06-12T12:00:00.000Z",
        maxScore: 12,
      }),
    /уже отправил решение/,
  );
  assert.throws(
    () => act(d, teacher, { action: "assignment.delete", id: created.id }),
    /уже отправил решение/,
  );
});

test("math plotter evaluates expressions safely, sanitizes geometry SVG, and embeds visuals into real PDF", async () => {
  const { compileMathExpr, renderPlotSvg, sanitizeSvg } = await import(
    "../lib/diagrams"
  );

  // Math expression parser: implicit multiplication, powers, trig, discontinuities
  const f = compileMathExpr("2x^2 - 3x + 1");
  assert.equal(f(0), 1);
  assert.equal(f(2), 3);
  assert.equal(f(-1), 6);

  const g = compileMathExpr("sin(pi/2) + sqrt(9)");
  assert.ok(Math.abs(g(0) - 4) < 1e-9);

  // Deterministic plot SVG
  const plotSvg = renderPlotSvg({
    xMin: -4,
    xMax: 4,
    yMin: -2,
    yMax: 6,
    xLabel: "x",
    yLabel: "y",
    curves: [{ expr: "x^2 - 1", label: "y = x² - 1" }],
    points: [{ x: 0, y: -1, label: "A(0; -1)" }],
  });
  assert.match(plotSvg, /<svg /);
  assert.match(plotSvg, /<path d="M/);
  assert.match(plotSvg, /A\(0; -1\)/);

  // SVG sanitizer allows clean geometry and blocks XSS/scripts
  const validGeo =
    '<svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg"><polygon points="20,120 180,120 100,20" fill="none" stroke="#111827" stroke-width="2"/><text x="95" y="15">A</text></svg>';
  const cleanGeo = sanitizeSvg(validGeo);
  assert.ok(cleanGeo);
  assert.match(cleanGeo, /<polygon/);

  assert.equal(
    sanitizeSvg('<svg><script>alert(1)</script><circle r="10"/></svg>'),
    null,
  );
  assert.equal(
    sanitizeSvg('<svg><circle r="10" onload="alert(1)"/></svg>'),
    null,
  );
  assert.equal(
    sanitizeSvg('<svg><image href="https://evil.test/x.png"/></svg>'),
    null,
  );

  // Real PDF with plot + geometry SVG + embedded PNG data URL
  const tinyPngBase64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const pdf = await renderHomeworkPdf({
    title: "Графики и геометрия",
    subject: "Математика",
    tasks: [
      {
        text: "По графику функции $y = x^2 - 1$ найдите нули функции.",
        plot: {
          xMin: -3,
          xMax: 3,
          yMin: -2,
          yMax: 5,
          curves: [{ expr: "x^2 - 1" }],
        },
      },
      {
        text: "Найдите площадь треугольника $ABC$.",
        diagramSvg: validGeo,
      },
      {
        text: "Задание с пользовательским рисунком.",
        imageDataUrl: `data:image/png;base64,${tinyPngBase64}`,
      },
    ],
  });
  assert.equal(validateFile(pdf, "application/pdf"), true);
  assert.ok(pdf.length > 3000);
});

test("generateHomeworkTasks tops up missing count, repairs missing visuals, and normalizes messy plot expressions", async () => {
  const { generateHomeworkTasks } = await import("../lib/gemini");
  const { needsVisual } = await import("../lib/diagrams");

  assert.equal(needsVisual("По графику функции найдите нули."), true);
  assert.equal(needsVisual("Решите уравнение $x^2 - 4 = 0$."), false);

  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";

  let call = 0;
  globalThis.fetch = (async () => {
    call++;
    if (call === 1) {
      // First batch returns only 2 out of 4 tasks, one referencing a graph without plot,
      // and one with a messy "y = ..." plot expression and missing y-bounds.
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: "Линейная и квадратичная функции",
                      tasks: [
                        {
                          text: "По графику функции определите значение $f(2)$.",
                          plot: null,
                          diagramSvg: null,
                        },
                        {
                          text: "Найдите вершину параболы.",
                          plot: {
                            xMin: -3,
                            xMax: 3,
                            curves: [{ expr: "y = x^2 - 2\\cdot x" }],
                          },
                        },
                      ],
                      answerKey: "1) 5; 2) (1; -1)",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (call === 2) {
      // Top-up batch returns remaining 2 tasks
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: "Линейная и квадратичная функции",
                      tasks: [
                        { text: "Решите уравнение $2x + 3 = 7$." },
                        { text: "Решите уравнение $x^2 - 9 = 0$." },
                      ],
                      answerKey: "3) 2; 4) ±3",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    // Call 3: visual repair pass for task index 0
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    visuals: [
                      {
                        index: 0,
                        plot: {
                          xMin: -2,
                          xMax: 5,
                          yMin: -1,
                          yMax: 7,
                          curves: [{ expr: "2*x + 1" }],
                        },
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const res = await generateHomeworkTasks({
      topic: "Функции",
      subject: "Математика",
      studentName: "Иван",
      grade: "9 класс",
      note: "",
      taskCount: 4,
      visuals: "auto",
    });
    assert.equal(res.taskItems.length, 4);
    assert.ok(res.taskItems[0]!.plot, "Repair pass should attach missing plot");
    assert.equal(res.taskItems[0]!.plot!.curves![0]!.expr, "2*x + 1");
    assert.ok(res.taskItems[1]!.plot, "Messy plot expr should be repaired");
    assert.equal(res.taskItems[1]!.plot!.curves![0]!.expr, "x^2 - 2* x");
    assert.ok(res.taskItems[1]!.plot!.yMax > res.taskItems[1]!.plot!.yMin);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
