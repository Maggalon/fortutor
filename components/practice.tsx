"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Sparkle, CheckCircle } from "@phosphor-icons/react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { request } from "./auth";
import { Field } from "./ui";
import {
  profile,
  levels,
  checkAnswer,
  type PracticeTask,
} from "@/lib/practice";
import css from "./practice.module.css";

type Task = PracticeTask & { attempt?: string };
type Session = { date: number; title: string; level: string; tasks: Task[] };

function solved(s: Session) {
  return s.tasks.filter((t) => checkAnswer(t.attempt || "", t.answer)).length;
}

function Statement({ text }: { text: string }) {
  return (
    <p className={css.statement}>
      {text
        .split(/(\$\$[^$]+\$\$|\$[^$]+\$|\\\(.+?\\\)|\\\[.+?\\\])/gs)
        .map((part, i) => {
          if (i % 2 === 0) return part;
          const size = part.startsWith("$") && !part.startsWith("$$") ? 1 : 2;
          try {
            const html = katex.renderToString(part.slice(size, -size), {
              trust: false,
              maxSize: 10,
              maxExpand: 300,
            });
            return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
          } catch {
            return part;
          }
        })}
    </p>
  );
}

function Exercise({
  task,
  index,
  submit,
}: {
  task: Task;
  index: number;
  submit: (v: string) => void;
}) {
  const [value, setValue] = useState(task.attempt ?? "");
  const [invalid, setInvalid] = useState(false);
  const correct = checkAnswer(task.attempt ?? "", task.answer);
  return (
    <form
      className={css.task}
      onSubmit={(e) => {
        e.preventDefault();
        if (checkAnswer(value, task.answer) === null) {
          setInvalid(true);
          return;
        }
        submit(value.trim());
      }}
    >
      <strong>Задача {index + 1}</strong>
      <Statement text={task.text} />
      <div className={css.row}>
        <input
          aria-label={"Ответ на задачу " + (index + 1)}
          autoComplete="off"
          placeholder="Ваш ответ"
          maxLength={40}
          required
          value={value}
          disabled={!!correct}
          onChange={(e) => {
            setValue(e.target.value);
            setInvalid(false);
          }}
        />
        {correct ? (
          <strong className={css.success}>
            <CheckCircle size={20} />
            Верно
          </strong>
        ) : (
          <button>Проверить</button>
        )}
      </div>
      <div role="status" className={css.error}>
        {invalid
          ? "Введите число или дробь, например −1,5 или 3/4."
          : correct === false && value.trim() === task.attempt
            ? "Пока неверно. Попробуйте ещё раз."
            : null}
      </div>
    </form>
  );
}

export default function Practice({
  userId,
  enabled,
  query,
}: {
  userId: string;
  enabled: boolean;
  query: string;
}) {
  const key = "ft-practice-v1:" + userId;
  const [history, setHistory] = useState<Session[]>([]);
  const [active, setActive] = useState<number>();
  const [exam, setExam] = useState(false);
  const [topic, setTopic] = useState("");
  const [number, setNumber] = useState(1);
  const [variant, setVariant] = useState(0);
  const [count, setCount] = useState(3);
  const [level, setLevel] = useState<string>(levels[1]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState(false);
  const session = history.find((s) => s.date === active);
  const types = profile[number - 1];
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(data))
        setHistory(
          data.filter(
            (s) =>
              typeof s?.date === "number" &&
              typeof s.title === "string" &&
              typeof s.level === "string" &&
              Array.isArray(s.tasks) &&
              s.tasks.every(
                (t: Task) =>
                  typeof t?.text === "string" &&
                  typeof t.answer === "string" &&
                  (t.attempt === undefined || typeof t.attempt === "string"),
              ),
          ),
        );
    } catch {
      setWarning(true);
    }
  }, [key]);
  function save(list: Session[]) {
    setHistory(list);
    try {
      localStorage.setItem(key, JSON.stringify(list));
      setWarning(false);
    } catch {
      setWarning(true);
    }
  }
  async function generate() {
    setBusy(true);
    setError("");
    try {
      const params = exam
        ? { mode: "exam", number, variant }
        : { mode: "topic", topic: topic.trim() };
      const { tasks } = await request("/api/practice/generate", {
        ...params,
        count,
        level,
      });
      const title = exam
        ? "№ " +
          number +
          " · " +
          types[0] +
          " · " +
          (types[variant] && variant ? types[variant] : "Разные типы")
        : topic.trim();
      const date = Date.now();
      save([{ date, title, level, tasks }, ...history].slice(0, 20));
      setActive(date);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const visible = history.filter((s) =>
    s.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Практика</h1>
          <p>Математика с ИИ · Короткие ответы с автоматической проверкой</p>
        </div>
      </div>
      <div className={css.layout}>
        {session ? (
          <section key={session.date} className={"panel " + css.box}>
            <button
              className="text-button"
              onClick={() => setActive(undefined)}
            >
              <ArrowLeft />
              Новая тренировка
            </button>
            <h2>{session.title}</h2>
            <p aria-live="polite">
              {solved(session) === session.tasks.length
                ? "Тренировка завершена! "
                : ""}
              Решено {solved(session)} из {session.tasks.length} ·{" "}
              {session.level} уровень
            </p>
            <small>
              Подойдут целые числа, десятичные и обычные дроби. ИИ может
              ошибаться.
            </small>
            {session.tasks.map((task, i) => (
              <Exercise
                key={i}
                task={task}
                index={i}
                submit={(attempt) =>
                  save(
                    history.map((s) =>
                      s !== session
                        ? s
                        : {
                            ...s,
                            tasks: s.tasks.map((t, j) =>
                              i === j ? { ...t, attempt } : t,
                            ),
                          },
                    ),
                  )
                }
              />
            ))}
          </section>
        ) : (
          <form
            className={"panel " + css.box}
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void generate();
            }}
          >
            <h2>Новая тренировка</h2>
            <fieldset disabled={busy} className={css.fields}>
              <div className="segmented">
                {["По теме", "По номеру ЕГЭ"].map((label, i) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={exam === !!i}
                    className={exam === !!i ? "selected" : ""}
                    onClick={() => {
                      setExam(!!i);
                      setError("");
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {exam ? (
                <>
                  <Field label="Профильная математика · Задания с коротким ответом">
                    <select
                      value={number}
                      onChange={(e) => {
                        setNumber(+e.target.value);
                        setVariant(0);
                      }}
                    >
                      {profile.map(([name], i) => (
                        <option key={i} value={i + 1}>
                          № {i + 1} · {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Тип задания">
                    <select
                      value={variant}
                      onChange={(e) => setVariant(+e.target.value)}
                    >
                      <option value={0}>Разные типы</option>
                      {types.slice(1).map((name, i) => (
                        <option key={name} value={i + 1}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              ) : (
                <div>
                  <Field
                    label="Тема"
                    hint="Тема отправляется в Gemini. Не указывайте личные данные."
                  >
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={topic}
                      placeholder="Например, производная сложной функции"
                      onChange={(e) => setTopic(e.target.value)}
                    />
                  </Field>
                  <div className={css.examples}>
                    {["Логарифмы", "Производная", "Вероятность"].map((t) => (
                      <button type="button" key={t} onClick={() => setTopic(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={css.options}>
                <Field label="Уровень">
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                  >
                    {levels.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Задач">
                  <select
                    value={count}
                    onChange={(e) => setCount(+e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <button
                className="primary"
                disabled={!enabled || (!exam && topic.trim().length < 2)}
              >
                <Sparkle size={18} />
                {busy ? "Составляем задачи…" : "Создать тренировку"}
              </button>
            </fieldset>
            {!enabled && (
              <p>Для создания тренировок подключите Gemini в настройках сервера.</p>
            )}
            {error && (
              <p role="alert" className={css.error}>
                {error}
              </p>
            )}
          </form>
        )}
        <aside className={"panel " + css.box}>
          <h2>История</h2>
          <small>Последние 20 тренировок в этом браузере</small>
          {warning && (
            <p role="alert" className={css.error}>
              Хранилище браузера недоступно. История может не сохраниться.
            </p>
          )}
          {!visible.length && (
            <p>
              {query
                ? "Ничего не найдено"
                : "Здесь появятся ваши тренировки. К любой из них можно вернуться."}
            </p>
          )}
          {visible.map((s) => (
            <button
              className={css.entry}
              key={s.date}
              disabled={busy}
              aria-current={active === s.date}
              onClick={() => {
                setActive(s.date);
                window.scrollTo(0, 0);
              }}
            >
              <strong>{s.title}</strong>
              <small>
                {new Date(s.date).toLocaleString("ru-RU", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · Решено {solved(s)} из {s.tasks.length}
              </small>
            </button>
          ))}
        </aside>
      </div>
    </>
  );
}
