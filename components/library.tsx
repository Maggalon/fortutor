import styles from "./library.module.css";
import { useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  DownloadSimple,
  FilePdf,
  File,
  PencilSimple,
  Trash,
} from "@phosphor-icons/react";
import { MaterialIcon } from "./material-icon";
import {
  materialKinds,
  materialSubjects,
  type Material,
  type Snapshot,
} from "@/lib/types";
import { FilesUpload, type Mutate } from "./forms";
import { Badge, CreateButton, Empty, Field, Modal, SectionHead } from "./ui";

const PdfReader = dynamic(() => import("./pdf-reader"), {
  ssr: false,
  loading: () => <div className={styles.pages}>Открываем PDF…</div>,
});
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
    [selectedPdf, setSelectedPdf] = useState<string>(),
    [kind, setKind] = useState(""),
    [dialog, setDialog] = useState<Dialog | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const items = s.materials.filter((m) => !subject || m.subject === subject);
  const files = new Map(s.files.map((f) => [f.id, f]));
  const visible = items
    .filter(
      (m) =>
        (!kind || m.kind === kind) &&
        [
          m.title,
          m.subject,
          m.topic,
          m.kind,
          m.text,
          m.url,
          ...m.fileIds.map((id) => files.get(id)?.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  function reset(next: Subject | "" = "") {
    setSubject(next);
    setKind("");
    clearQuery();
  }
  function show(next: Dialog | null) {
    setError("");
    setSelectedPdf(undefined);
    setDialog(next);
  }
  async function submit(data: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      await mutate(data);
      if (data.action === "material.save")
        reset(subject ? (data.subject as Subject) : "");
      show(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const item = dialog && dialog.mode !== "new" ? dialog.item : undefined;
  const attachments = item?.fileIds.flatMap((id) => files.get(id) ?? []) ?? [];
  const pdfs = attachments.filter((f) => f.mime === "application/pdf");
  const pdf = pdfs.find((f) => f.id === selectedPdf) ?? pdfs[0];
  const reading = dialog?.mode === "read" && pdf;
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
      <section className={visible.length ? styles.grid : "panel"}>
        {visible.map((m) => {
          const first = files.get(m.fileIds[0]);
          const isPdf = first?.mime === "application/pdf";
          const Icon = isPdf ? FilePdf : File;
          return (
            <button
              className={styles.card}
              key={m.id}
              onClick={() => show({ mode: "read", item: m })}
            >
              <MaterialIcon item={m} fileName={first?.name ?? ""} />
              <span className={styles.info}>
                <span className={styles.meta}>
                  {m.subject} · {m.kind}
                </span>
                <strong>{m.title}</strong>
                <span className={styles.open}>
                  <Icon size={20} />
                  {isPdf ? "Открыть PDF" : "Открыть материал"}
                  <ArrowUpRight size={17} />
                </span>
              </span>
            </button>
          );
        })}
        {!visible.length &&
          (query || kind ? (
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
                  ? "Загрузите конспект или подборку задач."
                  : "Материалы появятся здесь, когда преподаватель их добавит."
              }
            />
          ))}
      </section>
      {dialog && (
        <Modal
          className={reading ? styles.reader : undefined}
          title={
            dialog.mode === "new"
              ? "Новый материал"
              : dialog.mode === "edit"
                ? "Редактирование"
                : dialog.mode === "delete"
                  ? "Удалить материал?"
                  : dialog.item.title
          }
          onClose={() => {
            if (!busy) show(null);
          }}
        >
          {dialog.mode === "read" && (
            <article className={styles.detail}>
              <div className={styles.detailsBar}>
                <Badge>{dialog.item.kind}</Badge>
                <span>{dialog.item.subject}</span>
                {pdfs.length > 1 && (
                  <select
                    aria-label="Выберите PDF"
                    value={pdf?.id}
                    onChange={(e) => setSelectedPdf(e.target.value)}
                  >
                    {pdfs.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}
                {pdf && (
                  <a
                    className={styles.download}
                    href={"/api/files/" + pdf.id}
                    download
                  >
                    <DownloadSimple size={18} />
                    Скачать PDF
                  </a>
                )}
                {teacher && (
                  <>
                    <button
                      className="icon-button"
                      title="Изменить"
                      aria-label="Изменить"
                      onClick={() => show({ ...dialog, mode: "edit" })}
                    >
                      <PencilSimple size={18} />
                    </button>
                    <button
                      className="icon-button"
                      title="Удалить"
                      aria-label="Удалить"
                      onClick={() => show({ ...dialog, mode: "delete" })}
                    >
                      <Trash size={18} />
                    </button>
                  </>
                )}
              </div>
              {pdf && <PdfReader key={pdf.id} fileId={pdf.id} />}
              {dialog.item.text && <p>{dialog.item.text}</p>}
              {dialog.item.url && (
                <p>
                  <a href={dialog.item.url} target="_blank" rel="noreferrer">
                    {dialog.item.url}
                  </a>
                </p>
              )}
              {attachments
                .filter((f) => f.mime !== "application/pdf")
                .map((f) => (
                  <p key={f.id}>
                    <a href={"/api/files/" + f.id} download>
                      <DownloadSimple size={16} /> {f.name}
                    </a>
                  </p>
                ))}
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
  kind,
  busy,
  submit,
}: {
  s: Snapshot;
  item?: Material;
  initialSubject: Subject;
  kind: string;
  busy: boolean;
  submit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [fileIds, setFileIds] = useState(item?.fileIds ?? []),
    [uploading, setUploading] = useState(false);
  const canSave =
    !busy && !uploading && !!(fileIds.length || item?.text || item?.url);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave)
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
          <select name="subject" defaultValue={initialSubject}>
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
      <FilesUpload
        single={(item?.fileIds.length ?? 0) <= 1}
        demo={s.demo}
        initialFiles={s.files.filter((f) => fileIds.includes(f.id))}
        onFiles={setFileIds}
        onBusy={setUploading}
      />
      <div className="form-actions">
        <button className="primary" disabled={!canSave}>
          {busy ? "Сохранение…" : item ? "Сохранить" : "Опубликовать"}
        </button>
      </div>
    </form>
  );
}
