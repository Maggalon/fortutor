import { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight, Minus, Plus } from "@phosphor-icons/react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import styles from "./library.module.css";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function PdfReader({ fileId }: { fileId: string }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [status, setStatus] = useState("Открываем PDF…");
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let closed = false;
    const task = getDocument({
      url: `/api/files/${fileId}?preview=1`,
      useWasm: false,
      maxImageSize: 32_000_000,
    });
    task.promise.then(
      (doc) => {
        if (!closed) setPdf(doc);
      },
      () => {
        if (!closed)
          setStatus("Не удалось открыть PDF. Скачайте файл для просмотра.");
      },
    );
    return () => {
      closed = true;
      void task.destroy();
    };
  }, [fileId]);

  useEffect(() => {
    const box = viewport.current,
      target = canvas.current;
    if (!pdf || !box || !target) return;
    let drawing: RenderTask | undefined;
    let closed = false;
    let width = 0;
    box.scrollTo(0, 0);
    setStatus("Загружаем страницу…");
    const observer = new ResizeObserver(async () => {
      if (!box.clientWidth || width === box.clientWidth) return;
      const current = (width = box.clientWidth);
      drawing?.cancel();
      try {
        const sheet = await pdf.getPage(page);
        if (closed || current !== width) return;
        const bounds = sheet.getViewport({ scale: 1 });
        const cssWidth = (Math.min(880, current - 24) * zoom) / 100;
        // Bound canvas memory on high-density phones and large scans.
        const scale = Math.min(
          (cssWidth * Math.min(devicePixelRatio, 2)) / bounds.width,
          Math.sqrt(12_000_000 / (bounds.width * bounds.height)),
        );
        const view = sheet.getViewport({ scale });
        target.width = Math.ceil(view.width);
        target.height = Math.ceil(view.height);
        target.style.width = cssWidth + "px";
        drawing = sheet.render({ canvas: target, viewport: view });
        await drawing.promise;
        if (!closed) setStatus("");
      } catch (e) {
        if (!closed && (e as Error).name !== "RenderingCancelledException")
          setStatus("Не удалось показать страницу. Попробуйте скачать PDF.");
      }
    });
    observer.observe(box);
    return () => {
      closed = true;
      observer.disconnect();
      drawing?.cancel();
    };
  }, [pdf, page, zoom]);

  return (
    <>
      {pdf && (
        <div className={styles.controls}>
          <button
            aria-label="Предыдущая страница"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <CaretLeft />
          </button>
          <form
            key={page}
            onSubmit={(e) => {
              e.preventDefault();
              const value = Number(new FormData(e.currentTarget).get("page"));
              if (
                Number.isInteger(value) &&
                value >= 1 &&
                value <= pdf.numPages
              )
                setPage(value);
            }}
          >
            <input
              aria-label="Страница"
              name="page"
              type="number"
              min={1}
              max={pdf.numPages}
              defaultValue={page}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => {
                e.currentTarget.value = String(page);
              }}
            />
            <span>из {pdf.numPages}</span>
          </form>
          <button
            aria-label="Следующая страница"
            disabled={page === pdf.numPages}
            onClick={() => setPage(page + 1)}
          >
            <CaretRight />
          </button>
          <button
            aria-label="Уменьшить"
            disabled={zoom === 50}
            onClick={() => setZoom(zoom - 25)}
          >
            <Minus />
          </button>
          <button
            aria-label="Вернуть исходный масштаб"
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            aria-label="Увеличить"
            disabled={zoom >= 250}
            onClick={() => setZoom(zoom + 25)}
          >
            <Plus />
          </button>
        </div>
      )}
      <div
        className={styles.pages}
        ref={viewport}
        tabIndex={0}
        aria-label="Просмотр PDF"
      >
        {status && <p role="status">{status}</p>}
        <canvas
          ref={canvas}
          hidden={!!status}
          aria-label={`Страница ${page}`}
        />
      </div>
    </>
  );
}
