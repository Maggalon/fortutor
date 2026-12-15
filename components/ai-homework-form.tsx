"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowClockwise,
  Sparkle,
  FilePdf,
} from "@phosphor-icons/react";
import type { Snapshot } from "@/lib/types";
import { Field } from "./ui";
import type { Mutate } from "./forms";

interface GeneratedDraft {
  fileId: string;
  fileName: string;
  title: string;
  subject: string;
  tasks: string[];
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
  const [extraInstructions, setExtraInstructions] = useState("");
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [deadline, setDeadline] = useState("");
  const [maxScore, setMaxScore] = useState(10);
  const [noteText, setNoteText] = useState(
    "Выполните задания из прикрепленного PDF-файла.",
  );
  const [aiCheckEnabled, setAiCheckEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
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
            disabled={busy}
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
            disabled={busy}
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
          disabled={busy}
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
            disabled={busy}
            onChange={(e) => setTaskCount(Number(e.target.value) || 5)}
          />
        </Field>
        <Field label="Дополнительные пожелания (необязательно)">
          <input
            value={extraInstructions}
            disabled={busy}
            onChange={(e) => setExtraInstructions(e.target.value)}
            placeholder="Уровень сложности, формат задач…"
          />
        </Field>
      </div>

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
                  Сформировано заданий: {draft.tasks.length} · только условия с
                  LaTeX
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
            <ol className="ai-task-preview">
              {draft.tasks.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
            <button
              type="button"
              className="text-button"
              disabled={busy}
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
            <button className="primary" disabled={busy}>
              {busy ? "Отправка…" : "Отправить ученику"}
              <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
    </form>
  );
}
