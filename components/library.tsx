import styles from "./library.module.css";
import { useState } from "react";
import {
  Atom,
  Function as FunctionIcon,
  CaretRight,
  LinkSimple,
  Paperclip,
} from "@phosphor-icons/react";
import {
  materialKinds,
  materialSubjects,
  type Material,
  type Snapshot,
} from "@/lib/types";
import { countRu } from "@/lib/shared";
import { mathTopics } from "@/lib/library";
import { FilesUpload, type Mutate } from "./forms";
import {
  Badge,
  CreateButton,
  Empty,
  Field,
  FileLinks,
  Modal,
  SectionHead,
} from "./ui";

const suggestions = {
  Математика: mathTopics,
  Физика: [
    "Кинематика",
    "Динамика",
    "Законы сохранения",
    "Статика",
    "Колебания",
    "Волны",
    "Молекулярная физика",
    "Термодинамика",
    "Электростатика",
    "Постоянный ток",
    "Магнитное поле",
    "Электромагнитная индукция",
    "Оптика",
    "Квантовая физика",
    "Ядерная физика",
  ],
};
type Subject = Material["subject"];
type Dialog =
  { mode: "new" } | { mode: "read" | "edit" | "delete"; item: Material };
type Props = {
  s: Snapshot;
  mutate: Mutate;
  query: string;
  clearQuery: () => void;
};

export default function Library({ s, mutate, query, clearQuery }: Props) {
  const teacher = s.user.role === "teacher";
  const [subject, setSubject] = useState<Subject | "">(""),
    [topic, setTopic] = useState(""),
    [kind, setKind] = useState(""),
    [dialog, setDialog] = useState<Dialog | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const items = s.materials.filter((m) => !subject || m.subject === subject);
  const topics = Array.from(new Set(items.map((m) => m.topic))).sort((a, b) =>
    a.localeCompare(b, "ru"),
  );
  const visible = items
    .filter(
      (m) =>
        (!kind || m.kind === kind) &&
        (!topic || m.topic === topic) &&
        [m.title, m.subject, m.topic, m.kind, m.text, m.url]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  function reset(next: Subject | "" = "") {
    setSubject(next);
    setTopic("");
    setKind("");
    clearQuery();
  }
  function show(next: Dialog | null) {
    setError("");
    setDialog(next);
  }
  async function submit(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      await mutate(data);
      if (data.action === "material.save")
        reset(subject ? (data.subject as Subject) : "");
      else if (items.filter((m) => m.topic === topic).length === 1)
        setTopic("");
      show(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const item = dialog && dialog.mode !== "new" ? dialog.item : undefined;
  return (
    <>
      <div className={styles.heading}>
        <SectionHead
          title="Библиотека материалов"
          description={
            teacher
              ? "Материалы доступны всем вашим ученикам."
              : "Здесь можно читать и скачивать материалы преподавателя."
          }
          action={
            teacher && (
              <CreateButton onClick={() => show({ mode: "new" })}>
                Добавить материал
              </CreateButton>
            )
          }
        />
      </div>
      <div className={styles.tools}>
        <div className="segmented">
          {(["", ...materialSubjects] as const).map((name) => (
            <button
              key={name}
              aria-pressed={subject === name}
              className={subject === name ? "selected" : ""}
              onClick={() => {
                reset(name);
              }}
            >
              {name || "Все"}{" "}
              <small>
                {s.materials.filter((m) => !name || m.subject === name).length}
              </small>
            </button>
          ))}
        </div>
        <select
          aria-label="Тема"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="">Все темы</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Тип материала"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">Все типы</option>
          {materialKinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <section className="panel">
        {visible.map((m) => {
          const Icon = m.subject === "Математика" ? FunctionIcon : Atom;
          return (
            <button
              className={styles.row}
              key={m.id}
              onClick={() => show({ mode: "read", item: m })}
            >
              <Icon size={26} weight="duotone" />
              <span>
                <strong>{m.title}</strong>
                <small>
                  {m.subject} · {m.topic} ·{" "}
                  {new Date(m.updatedAt).toLocaleDateString("ru-RU")}
                </small>
              </span>
              <Badge>{m.kind}</Badge>
              {m.url && <LinkSimple size={17} aria-label="Ссылка" />}
              {!!m.fileIds.length && (
                <Paperclip
                  size={17}
                  aria-label={countRu(m.fileIds.length, [
                    "файл",
                    "файла",
                    "файлов",
                  ])}
                />
              )}
              <CaretRight size={16} />
            </button>
          );
        })}
        {!visible.length &&
          (query || kind || topic ? (
            <Empty
              title="Материалы не найдены"
              action={
                <button onClick={() => reset(subject)}>
                  Сбросить поиск и фильтры
                </button>
              }
            />
          ) : (
            <Empty
              title={
                subject
                  ? subject + " · пока нет материалов"
                  : "В библиотеке пока нет материалов"
              }
              detail={
                teacher
                  ? "Добавьте конспект, подборку задач или ссылку на разбор."
                  : "Материалы появятся здесь, когда преподаватель их добавит."
              }
            />
          ))}
      </section>
      {dialog && (
        <Modal
          title={
            dialog.mode === "new"
              ? "Новый материал"
              : dialog.mode === "edit"
                ? "Редактирование"
                : dialog.mode === "delete"
                  ? "Удалить материал?"
                  : "Материал"
          }
          onClose={() => {
            if (!busy) show(null);
          }}
        >
          {dialog.mode === "read" && (
            <article className={styles.detail}>
              <Badge>{dialog.item.kind}</Badge> {dialog.item.subject} ·{" "}
              {dialog.item.topic}
              <h3>{dialog.item.title}</h3>
              {dialog.item.text && <p>{dialog.item.text}</p>}
              {dialog.item.url && (
                <p>
                  <a href={dialog.item.url} target="_blank" rel="noreferrer">
                    {dialog.item.url}
                  </a>
                </p>
              )}
              <FileLinks ids={dialog.item.fileIds} files={s.files} />
              {teacher && (
                <div className="form-actions">
                  <button
                    className="danger-button"
                    onClick={() => show({ ...dialog, mode: "delete" })}
                  >
                    Удалить
                  </button>
                  <button
                    className="primary"
                    onClick={() => show({ ...dialog, mode: "edit" })}
                  >
                    Изменить
                  </button>
                </div>
              )}
            </article>
          )}
          {teacher && dialog.mode === "delete" && (
            <>
              <p className={styles.detail}>
                «{dialog.item.title}» исчезнет из библиотеки. Восстановить
                запись будет нельзя.
              </p>
              <div className="form-actions">
                <button
                  disabled={busy}
                  onClick={() => show({ ...dialog, mode: "read" })}
                >
                  Отмена
                </button>
                <button
                  disabled={busy}
                  className="danger-button"
                  onClick={() =>
                    submit({ action: "material.delete", id: dialog.item.id })
                  }
                >
                  Удалить
                </button>
              </div>
            </>
          )}
          {teacher && (dialog.mode === "new" || dialog.mode === "edit") && (
            <Editor
              s={s}
              item={item}
              initialSubject={item?.subject || subject || materialSubjects[0]}
              topic={item?.topic ?? topic}
              kind={item?.kind || kind}
              busy={busy}
              submit={submit}
            />
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}

function Editor({
  s,
  item,
  initialSubject,
  topic,
  kind,
  busy,
  submit,
}: {
  s: Snapshot;
  item?: Material;
  initialSubject: Subject;
  topic: string;
  kind: string;
  busy: boolean;
  submit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [subject, setSubject] = useState(initialSubject),
    [fileIds, setFileIds] = useState(item?.fileIds ?? []),
    [uploading, setUploading] = useState(false);
  const topics = new Set([
    ...suggestions[subject],
    ...s.materials.filter((m) => m.subject === subject).map((m) => m.topic),
  ]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !uploading)
          void submit({
            action: "material.save",
            id: item?.id,
            ...Object.fromEntries(new FormData(e.currentTarget)),
            fileIds,
          });
      }}
    >
      <Field label="Название">
        <input
          name="title"
          defaultValue={item?.title}
          maxLength={200}
          required
          pattern=".*\S.*"
          autoFocus
        />
      </Field>
      <div className="form-grid">
        <Field label="Предмет">
          <select
            name="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value as Subject)}
          >
            {materialSubjects.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Тип материала">
          <select name="kind" defaultValue={kind || materialKinds[0]}>
            {materialKinds.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Тема">
        <input
          name="topic"
          list="material-topics"
          placeholder="Выберите или введите тему"
          defaultValue={topic}
          maxLength={200}
          required
          pattern=".*\S.*"
        />
        <datalist id="material-topics">
          {Array.from(topics, (t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </Field>
      <FilesUpload
        demo={s.demo}
        initialFiles={s.files.filter((f) => fileIds.includes(f.id))}
        onFiles={setFileIds}
        onBusy={setUploading}
      />
      <Field label="Текст" hint="Достаточно файла, текста или ссылки.">
        <textarea
          name="text"
          rows={6}
          defaultValue={item?.text}
          maxLength={30000}
        />
      </Field>
      <Field label="Ссылка">
        <input
          name="url"
          type="url"
          pattern="https?://.+"
          placeholder="https://"
          defaultValue={item?.url}
          maxLength={2048}
        />
      </Field>
      <div className="form-actions">
        <button className="primary" disabled={busy || uploading}>
          {busy ? "Сохранение…" : item ? "Сохранить" : "Опубликовать"}
        </button>
      </div>
    </form>
  );
}
