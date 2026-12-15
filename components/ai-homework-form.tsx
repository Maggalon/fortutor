"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowClockwise,
  Sparkle,
  FilePdf,
  Image as ImageIcon,
  Trash,
} from "@phosphor-icons/react";
import type { Snapshot } from "@/lib/types";
import type { PlotSpec } from "@/lib/diagrams";
import { needsVisual } from "@/lib/diagrams";
import { Field } from "./ui";
import type { Mutate } from "./forms";

type VisualMode = "auto" | "with" | "none";

interface DraftTaskItem {
  text: string;
  plot?: PlotSpec;
  diagramSvg?: string;
  imageFileId?: string;
  previewSvg?: string;
}

interface GeneratedDraft {
  fileId: string;
  fileName: string;
  title: string;
  subject: string;
  requestedCount?: number;
  tasks: string[];
  taskItems: DraftTaskItem[];
  answerKey: string;
  suggestedDeadline: string;
  lessonId?: string;
  lessonStart?: string;
  lessonSubject?: string;
}

const localInput = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const splitSubjects = (raw?: string) =>
  (raw || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

async function uploadImageFile(file: File, demo: boolean) {
  if (!["image/png", "image/jpeg"].includes(file.type)) {
    throw new Error("Выберите изображение PNG или JPG");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Файл должен быть не больше 20 МБ");
  }
  if (demo) {
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch("/api/files", { method: "POST", body: fd });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Не удалось загрузить файл");
    return data as { id: string; name: string };
  }
  const r = await fetch("/api/files/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, mime: file.type, size: file.size }),
  });
  const start = await r.json();
  if (!r.ok) throw new Error(start.error || "Не удалось начать загрузку");
  const put = await fetch(start.url, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!put.ok) throw new Error("Не удалось загрузить файл в S3. Проверьте CORS.");
  const finish = await fetch("/api/files/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: start.id }),
  });
  const data = await finish.json();
  if (!finish.ok) throw new Error(data.error || "Не удалось подтвердить файл");
  return data as { id: string; name: string };
}

export default function AiHomeworkForm({
  s,
  mutate,
  onClose,
}: {
  s: Snapshot;
  mutate: Mutate;
  onClose: () => void;
}) {
  const [studentId, setStudentId] = useState(s.students[0]?.id || "");
  const selectedStudent = s.students.find((x) => x.id === studentId);
  const [subject, setSubject] = useState(
    splitSubjects(selectedStudent?.subject)[0] || "Математика",
  );
  const [topic, setTopic] = useState("");
  const [taskCount, setTaskCount] = useState(5);
  const [visuals, setVisuals] = useState<VisualMode>("auto");
  const [extraInstructions, setExtraInstructions] = useState("");
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [deadline, setDeadline] = useState("");
  const [maxScore, setMaxScore] = useState(10);
  const [noteText, setNoteText] = useState(
    "Выполните задания из прикрепленного PDF-файла.",
  );
  const [aiCheckEnabled, setAiCheckEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [error, setError] = useState("");

  const subjectSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const sub of splitSubjects(selectedStudent?.subject)) set.add(sub);
    for (const l of s.lessons) {
      if (l.studentIds.includes(studentId) && l.subject) {
        set.add(l.subject);
      }
    }
    return Array.from(set);
  }, [s.lessons, selectedStudent?.subject, studentId]);

  function handleStudentChange(nextId: string) {
    setStudentId(nextId);
    setDraft(null);
    const st = s.students.find((x) => x.id === nextId);
    const first = splitSubjects(st?.subject)[0];
    if (first) setSubject(first);
  }

  async function generate() {
    if (!studentId) {
      setError("Сначала добавьте ученика в разделе «Ученики».");
      return;
    }
    if (!topic.trim()) {
      setError("Укажите тему урока.");
      return;
    }
    if (!subject.trim()) {
      setError("Укажите предмет.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/homework/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          subject: subject.trim(),
          topic: topic.trim(),
          taskCount,
          visuals,
          extraInstructions: extraInstructions.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const msg = [data.error, ...(data.details || [])]
          .filter(Boolean)
          .join(". ");
        throw new Error(msg || "Не удалось сгенерировать ДЗ");
      }
      setDraft(data);
      setDeadline(localInput(data.suggestedDeadline));
      setMaxScore(Math.max(1, data.tasks.length * 2));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function rebuildWithItems(nextItems: DraftTaskItem[]) {
    if (!draft) return;
    setRebuilding(true);
    setError("");
    try {
      const response = await fetch("/api/homework/render-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          subject: draft.subject,
          taskItems: nextItems.map(({ previewSvg: _, ...rest }) => rest),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const msg = [data.error, ...(data.details || [])]
          .filter(Boolean)
          .join(". ");
        throw new Error(msg || "Не удалось пересобрать PDF");
      }
      setDraft({
        ...draft,
        fileId: data.fileId,
        fileName: data.fileName,
        taskItems: nextItems,
        tasks: nextItems.map((x) => x.text),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRebuilding(false);
    }
  }

  async function removeVisual(index: number) {
    if (!draft) return;
    const nextItems = draft.taskItems.map((item, i) =>
      i === index ? { text: item.text } : item,
    );
    await rebuildWithItems(nextItems);
  }

  async function attachCustomImage(index: number, file: File | null) {
    if (!draft || !file) return;
    setRebuilding(true);
    setError("");
    try {
      const uploaded = await uploadImageFile(file, s.demo);
      const nextItems = draft.taskItems.map((item, i) =>
        i === index ? { text: item.text, imageFileId: uploaded.id } : item,
      );
      await rebuildWithItems(nextItems);
    } catch (e) {
      setError((e as Error).message);
      setRebuilding(false);
    }
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      await mutate({
        action: "assignment.create",
        title: draft.title,
        subject: draft.subject,
        text: noteText.trim() || "Выполните задания из прикрепленного PDF-файла.",
        links: [],
        fileIds: [draft.fileId],
        studentIds: [studentId],
        deadline: new Date(deadline).toISOString(),
        maxScore,
        lessonId: draft.lessonId,
        aiTasks: draft.tasks,
        aiAnswerKey: draft.answerKey,
        aiCheckEnabled,
      });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!s.students.length) {
    return (
      <div className="form">
        <p className="notice">
          Сначала добавьте хотя бы одного ученика в разделе «Ученики».
        </p>
        <div className="form-actions">
          <button type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={(e) => void publish(e)}>
      {!s.integrations.gemini && (
        <p className="form-error">
          Для генерации и ИИ-проверки нужен GEMINI_API_KEY на сервере.
        </p>
      )}
      <div className="form-grid">
        <Field label="Ученик">
          <select
            value={studentId}
            disabled={busy || rebuilding}
            onChange={(e) => handleStudentChange(e.target.value)}
          >
            {s.students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
                {st.grade ? ` · ${st.grade}` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Предмет">
          <input
            value={subject}
            disabled={busy || rebuilding}
            onChange={(e) => setSubject(e.target.value)}
            list="ai-hw-subjects"
            placeholder="Математика, Физика…"
            required
          />
          <datalist id="ai-hw-subjects">
            {subjectSuggestions.map((sub) => (
              <option key={sub} value={sub} />
            ))}
          </datalist>
        </Field>
      </div>
      {subjectSuggestions.length > 1 && (
        <div className="group-picks">
          {subjectSuggestions.map((sub) => (
            <button
              type="button"
              key={sub}
              className={subject === sub ? "selected" : ""}
              onClick={() => setSubject(sub)}
            >
              {sub}
            </button>
          ))}
        </div>
      )}
      <Field label="Тема урока">
        <input
          value={topic}
          disabled={busy || rebuilding}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Например: Производная сложной функции или Закон Ома"
          required
        />
      </Field>
      <div className="form-grid">
        <Field label="Количество заданий">
          <input
            type="number"
            min={1}
            value={taskCount}
            disabled={busy || rebuilding}
            onChange={(e) => setTaskCount(Number(e.target.value) || 5)}
          />
        </Field>
        <Field label="Графики и чертежи">
          <select
            value={visuals}
            disabled={busy || rebuilding}
            onChange={(e) => setVisuals(e.target.value as VisualMode)}
          >
            <option value="auto">Авто (где уместно)</option>
            <option value="with">С графиками и чертежами</option>
            <option value="none">Без рисунков</option>
          </select>
        </Field>
      </div>
      <Field label="Дополнительные пожелания (необязательно)">
        <input
          value={extraInstructions}
          disabled={busy || rebuilding}
          onChange={(e) => setExtraInstructions(e.target.value)}
          placeholder="Уровень сложности, формат задач…"
        />
      </Field>

      {!draft ? (
        <>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              Закрыть
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || !s.integrations.gemini}
              onClick={() => void generate()}
            >
              <Sparkle size={16} />
              {busy ? "Генерация PDF…" : "Сгенерировать PDF"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="work-context ai-preview">
            <div className="ai-preview-head">
              <div>
                <strong>{draft.title}</strong>
                <p className="muted">
                  Заданий: {draft.taskItems.length}
                  {rebuilding ? " · пересборка PDF…" : " · только условия с LaTeX"}
                </p>
              </div>
              <a
                className="file-chip"
                href={`/api/files/${draft.fileId}`}
                target="_blank"
                rel="noreferrer"
              >
                <FilePdf size={16} />
                Открыть PDF
              </a>
            </div>
            {draft.requestedCount &&
              draft.taskItems.length < draft.requestedCount && (
                <p className="notice">
                  ИИ сформировал {draft.taskItems.length} из {draft.requestedCount}{" "}
                  заданий. Нажмите «Перегенерировать» или отправьте как есть.
                </p>
              )}
            <ol className="ai-task-preview">
              {draft.taskItems.map((item, i) => {
                const hasVisual = !!(
                  item.previewSvg ||
                  item.plot ||
                  item.diagramSvg ||
                  item.imageFileId
                );
                return (
                  <li key={i} className="ai-task-preview-item">
                    <div>{item.text}</div>
                    {!hasVisual && needsVisual(item.text) && (
                      <p className="form-error">
                        В условии упоминается рисунок/график, но ИИ его не
                        построил. Добавьте свой рисунок или перегенерируйте.
                      </p>
                    )}
                    {item.imageFileId ? (
                      <div className="ai-visual-box">
                        <img
                          src={`/api/files/${item.imageFileId}`}
                          alt={`Рисунок к заданию ${i + 1}`}
                        />
                      </div>
                    ) : item.previewSvg ? (
                      <div
                        className="ai-visual-box"
                        dangerouslySetInnerHTML={{ __html: item.previewSvg }}
                      />
                    ) : null}
                    <div className="ai-visual-tools">
                      <label className="text-button ai-upload-trigger">
                        <ImageIcon size={14} />
                        {hasVisual ? "Заменить рисунок" : "Добавить рисунок"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg"
                          disabled={busy || rebuilding}
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            e.currentTarget.value = "";
                            void attachCustomImage(i, f);
                          }}
                        />
                      </label>
                      {hasVisual && (
                        <button
                          type="button"
                          className="text-button danger-text"
                          disabled={busy || rebuilding}
                          onClick={() => void removeVisual(i)}
                        >
                          <Trash size={14} />
                          Убрать рисунок
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              className="text-button"
              disabled={busy || rebuilding}
              onClick={() => void generate()}
            >
              <ArrowClockwise size={14} />
              Перегенерировать
            </button>
          </div>

          <div className="form-grid">
            <Field
              label="Срок сдачи"
              hint={
                draft.lessonStart
                  ? `Подобран ближайший урок (${draft.lessonSubject}): ${new Date(draft.lessonStart).toLocaleString("ru-RU")}`
                  : "Ближайший урок не найден — укажите срок вручную"
              }
            >
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
              />
            </Field>
            <Field label="Максимальный балл">
              <input
                type="number"
                min={1}
                max={1000}
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value) || 10)}
                required
              />
            </Field>
          </div>

          <Field label="Сопроводительный текст для ученика">
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
          </Field>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={aiCheckEnabled}
              onChange={(e) => setAiCheckEnabled(e.target.checked)}
            />
            Автоматически проверять ИИ за 1 час до урока и присылать отчет в бот
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" onClick={onClose}>
              Отмена
            </button>
            <button className="primary" disabled={busy || rebuilding}>
              {busy
                ? "Отправка…"
                : rebuilding
                  ? "Сборка PDF…"
                  : "Отправить ученику"}
              <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </form>
  );
}
