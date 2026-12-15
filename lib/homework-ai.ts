import { z } from "zod";
import { transaction } from "./db";
import { assert } from "./security";
import { assertSubscription } from "./subscription";
import { notify, now } from "./domain";
import { storeFile, readStoredFile } from "./storage";
import {
  generateHomeworkTasks,
  checkHomeworkSubmission,
  geminiConfigured,
  homeworkTaskItemSchema,
  type HomeworkTaskItem,
} from "./gemini";
import { renderPlotSvg } from "./diagrams";
import { renderHomeworkPdf, type HomeworkPdfTask } from "./pdf";
import type { Account, AiReview, Lesson, StoredFile } from "./types";

export const generateHomeworkSchema = z.object({
  studentId: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(200),
  topic: z.string().trim().min(1).max(300),
  taskCount: z.coerce.number().int().min(1).default(5),
  extraInstructions: z.string().trim().max(1500).optional().default(""),
  visuals: z.enum(["auto", "with", "none"]).optional().default("auto"),
});

export const rebuildPdfSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(200),
  taskItems: z.array(homeworkTaskItemSchema).min(1),
});

export const checkHomeworkSchema = z.object({
  assignmentId: z.string().trim().min(1).max(200),
  studentId: z.string().trim().min(1).max(200),
});

export function normalizeSubject(value: string) {
  return value.trim().toLowerCase().replace(/ё/g, "е");
}

export function findNextLessonForHomework(
  lessons: Lesson[],
  tutorId: string,
  studentId: string,
  subject: string,
  referenceTime = new Date(),
): Lesson | undefined {
  const refIso = referenceTime.toISOString();
  const upcoming = lessons
    .filter(
      (l) =>
        l.tutorId === tutorId &&
        ["planned", "rescheduled"].includes(l.status) &&
        l.studentIds.includes(studentId) &&
        l.start > refIso,
    )
    .sort((a, b) => a.start.localeCompare(b.start));

  const target = normalizeSubject(subject);
  const exact = upcoming.find((l) => normalizeSubject(l.subject) === target);
  return exact ?? upcoming[0];
}

function safePdfFilename(subject: string, title: string) {
  const clean = `${subject} — ${title}`
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return `${clean || "Домашнее задание"}.pdf`;
}

export async function generateHomeworkDraft(
  teacher: Account,
  rawInput: unknown,
) {
  assert(
    teacher.role === "teacher",
    "Генерация ДЗ доступна только преподавателю",
    403,
  );
  assert(
    geminiConfigured(),
    "Gemini API не подключен (задайте GEMINI_API_KEY)",
    503,
  );
  const input = generateHomeworkSchema.parse(rawInput);

  const prep = await transaction((d) => {
    assertSubscription(d, teacher.tutorId);
    const student = d.students.find(
      (s) => s.id === input.studentId && s.tutorId === teacher.tutorId,
    );
    assert(student, "Ученик не найден", 404);
    const matchedLesson = findNextLessonForHomework(
      d.lessons,
      teacher.tutorId,
      student.id,
      input.subject,
    );
    return {
      student: {
        id: student.id,
        name: student.name,
        grade: student.grade,
        note: student.note,
      },
      matchedLesson: matchedLesson
        ? {
            id: matchedLesson.id,
            start: matchedLesson.start,
            subject: matchedLesson.subject,
          }
        : undefined,
    };
  }, teacher.tutorId);

  const generated = await generateHomeworkTasks({
    topic: input.topic,
    subject: input.subject,
    studentName: prep.student.name,
    grade: prep.student.grade,
    note: prep.student.note,
    taskCount: input.taskCount,
    extraInstructions: input.extraInstructions,
    visuals: input.visuals,
  });

  const pdfBytes = await renderHomeworkPdf({
    title: generated.title,
    subject: input.subject,
    tasks: generated.taskItems,
  });

  const fileName = safePdfFilename(input.subject, generated.title);
  const stored = await storeFile(
    teacher,
    fileName,
    "application/pdf",
    new Uint8Array(pdfBytes),
  );

  await transaction((d) => {
    assertSubscription(d, teacher.tutorId);
    d.files.push(stored);
  }, teacher.tutorId);

  const suggestedDeadline =
    prep.matchedLesson?.start ??
    new Date(Date.now() + 3 * 86400000).toISOString();

  return {
    fileId: stored.id,
    fileName: stored.name,
    title: generated.title,
    subject: input.subject,
    requestedCount: input.taskCount,
    tasks: generated.tasks,
    taskItems: generated.taskItems.map((item) => ({
      ...item,
      previewSvg: item.plot ? renderPlotSvg(item.plot) : item.diagramSvg,
    })),
    answerKey: generated.answerKey,
    suggestedDeadline,
    lessonId: prep.matchedLesson?.id,
    lessonStart: prep.matchedLesson?.start,
    lessonSubject: prep.matchedLesson?.subject,
  };
}

export async function rebuildHomeworkPdf(
  teacher: Account,
  rawInput: unknown,
) {
  assert(
    teacher.role === "teacher",
    "Сборка PDF доступна только преподавателю",
    403,
  );
  const input = rebuildPdfSchema.parse(rawInput);

  const imageFileIds = Array.from(
    new Set(
      input.taskItems
        .map((x) => x.imageFileId)
        .filter((x): x is string => Boolean(x)),
    ),
  );

  const imageFiles = imageFileIds.length
    ? await transaction((d) => {
        assertSubscription(d, teacher.tutorId);
        return imageFileIds.map((fid) => {
          const f = d.files.find(
            (x) => x.id === fid && x.tutorId === teacher.tutorId && !x.pending,
          );
          assert(f, "Файл рисунка не найден", 404);
          assert(
            f.mime === "image/png" || f.mime === "image/jpeg",
            "Для рисунка в PDF поддерживаются только PNG и JPG",
            400,
          );
          return f;
        });
      }, teacher.tutorId)
    : [];

  const dataUrlById = new Map<string, string>();
  for (const f of imageFiles) {
    const bytes = await readStoredFile(f);
    dataUrlById.set(f.id, `data:${f.mime};base64,${bytes.toString("base64")}`);
  }

  const pdfTasks: HomeworkPdfTask[] = input.taskItems.map(
    (item: HomeworkTaskItem) => ({
      text: item.text,
      plot: item.plot,
      diagramSvg: item.diagramSvg,
      imageDataUrl: item.imageFileId
        ? dataUrlById.get(item.imageFileId)
        : undefined,
    }),
  );

  const pdfBytes = await renderHomeworkPdf({
    title: input.title,
    subject: input.subject,
    tasks: pdfTasks,
  });

  const fileName = safePdfFilename(input.subject, input.title);
  const stored = await storeFile(
    teacher,
    fileName,
    "application/pdf",
    new Uint8Array(pdfBytes),
  );

  await transaction((d) => {
    assertSubscription(d, teacher.tutorId);
    d.files.push(stored);
  }, teacher.tutorId);

  return {
    fileId: stored.id,
    fileName: stored.name,
  };
}

export async function runAiHomeworkCheck(
  assignmentId: string,
  studentId: string,
  tutorId?: string,
  options: { notifyKey?: string } = {},
): Promise<{
  submitted: boolean;
  notified: boolean;
  aiReview?: AiReview;
}> {
  const notifyKey =
    options.notifyKey ||
    `ai-check-notify-${assignmentId}-${studentId}-${Date.now()}`;

  const prep = await transaction((d) => {
    const a = d.assignments.find(
      (x) =>
        x.id === assignmentId && (!tutorId || x.tutorId === tutorId),
    );
    assert(a, "Задание не найдено", 404);
    assertSubscription(d, a.tutorId);
    const s = d.students.find(
      (x) => x.id === studentId && x.tutorId === a.tutorId,
    );
    assert(s, "Ученик не найден", 404);
    assert(a.studentIds.includes(s.id), "Ученик не назначен на это задание", 400);

    const hasTeacherBindings = d.bindings.some(
      (b) => b.tutorId === a.tutorId && b.role === "teacher",
    );

    const sub = d.submissions.find(
      (x) =>
        x.assignmentId === a.id &&
        x.studentId === s.id &&
        x.tutorId === a.tutorId,
    );

    if (!sub || sub.status === "revision") {
      notify(
        d,
        a.tutorId,
        "",
        "teacher",
        `⚠️ ${s.name} (${a.subject} — «${a.title}») не сдал(а) домашнее задание.`,
        notifyKey,
      );
      return {
        submitted: false as const,
        notified: hasTeacherBindings,
      };
    }

    assert(
      geminiConfigured(),
      "Gemini API не подключен (задайте GEMINI_API_KEY)",
      503,
    );

    sub.aiReview = {
      status: "pending",
      score: sub.aiReview?.score,
      comment: sub.aiReview?.comment || "",
      summary: sub.aiReview?.summary || "",
    };

    const pickFiles = (ids: string[]) =>
      ids
        .map((fid) =>
          d.files.find((f) => f.id === fid && f.tutorId === a.tutorId && !f.pending),
        )
        .filter((f): f is StoredFile => Boolean(f));

    return {
      submitted: true as const,
      notified: hasTeacherBindings,
      tutorId: a.tutorId,
      submissionId: sub.id,
      title: a.title,
      subject: a.subject,
      assignmentText: a.text,
      aiTasks: a.aiTasks,
      aiAnswerKey: a.aiAnswerKey,
      maxScore: a.maxScore,
      studentName: s.name,
      submissionText: sub.text,
      assignmentFiles: a.aiTasks?.length ? [] : pickFiles(a.fileIds),
      submissionFiles: pickFiles(sub.fileIds),
    };
  }, tutorId);

  if (!prep.submitted) {
    return { submitted: false, notified: prep.notified };
  }

  try {
    const readAll = async (files: StoredFile[]) =>
      Promise.all(
        files.map(async (f) => ({
          name: f.name,
          mime: f.mime,
          bytes: await readStoredFile(f),
        })),
      );

    const [assignmentFiles, submissionFiles] = await Promise.all([
      readAll(prep.assignmentFiles),
      readAll(prep.submissionFiles),
    ]);

    const result = await checkHomeworkSubmission({
      title: prep.title,
      subject: prep.subject,
      assignmentText: prep.assignmentText,
      aiTasks: prep.aiTasks,
      aiAnswerKey: prep.aiAnswerKey,
      maxScore: prep.maxScore,
      studentName: prep.studentName,
      submissionText: prep.submissionText,
      assignmentFiles,
      submissionFiles,
    });

    const aiReview: AiReview = {
      status: "ready",
      score: result.score,
      comment: result.comment,
      summary: result.summary,
      checkedAt: now(),
    };

    await transaction((d) => {
      const sub = d.submissions.find(
        (x) => x.id === prep.submissionId && x.tutorId === prep.tutorId,
      );
      if (sub) {
        sub.aiReview = aiReview;
      }
      notify(
        d,
        prep.tutorId,
        "",
        "teacher",
        `✅ ИИ проверил ДЗ: ${prep.studentName}\nПредмет: ${prep.subject}\nТема: ${prep.title}\nПредложенный балл: ${result.score}/${prep.maxScore}\n\n${result.summary}`,
        notifyKey,
      );
    }, prep.tutorId);

    return { submitted: true, notified: prep.notified, aiReview };
  } catch (error) {
    const message = (
      error instanceof Error ? error.message : "Ошибка ИИ-проверки"
    ).slice(0, 250);
    await transaction((d) => {
      const sub = d.submissions.find(
        (x) => x.id === prep.submissionId && x.tutorId === prep.tutorId,
      );
      if (sub) {
        sub.aiReview = {
          status: "failed",
          score: sub.aiReview?.score,
          comment: sub.aiReview?.comment || "",
          summary: sub.aiReview?.summary || "",
          error: message,
        };
      }
    }, prep.tutorId);
    throw error;
  }
}
