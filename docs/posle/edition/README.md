# После · Издательский стандарт 01

[Восемь страниц PDF](../../../output/pdf/posle-standard.pdf) · [Пример страницы](sample.png)

Образец для Windows. Текст и формулы находятся в standard.html. В posle.css заданы палитра, размер A5 и стили компонентов. Локальный сценарий build.mjs применяет KaTeX, добавляет шапки и номера страниц и строит два векторных графика. В приложение For Tutor он не входит.

## Повторная сборка

1. В корне проекта с установленными зависимостями выполнить `node docs/posle/edition/build.mjs`.
2. Открыть локальный файл `tmp/pdfs/style/standard.html` в Chrome на том же компьютере. Сборка использует локальные пути к стилям и шрифтам KaTeX. Нужны Georgia, Arial и Segoe Print.
3. Сохранить через печать в PDF с масштабом 100 %, без системных полей и колонтитулов, включив фоновую графику. Проверить формат A5 и восемь страниц. Для нового выпуска выбрать новое имя файла.
4. Проверить все страницы, особенно нижние поля, рисунки и подписи. Автоматического переноса блоков между страницами нет.

## Для нового занятия

Сначала подготовить теорию отдельным текстом. Затем взять разметку страницы 6 или 7. В секции data-label задаёт предмет, data-topic — тему. Номер выпуска 01 задан в шапке build.mjs. Формулы в строке выделяются одиночными знаками доллара, отдельные — двойными. Обозначения {{parabola}} и {{wave}} вставляют только два демонстрационных графика. Для других функций нужен новый расчёт координат.

## Иллюстрация

Файл runner.png создан встроенным ImageGen для макета. Исходный запрос приведён ниже.

> Portrait 4:5 full bleed analog 35mm editorial sports photograph for the Russian mathematics booklet on derivatives. A single adult male runner in a white tank top and red shorts sprinting to the right in profile along a curved terracotta running track, candid airborne stride, subject at center, full body with space below shoes and above head. Late June afternoon bright sun flaring from upper right through deep green trees, long shadow across sweeping white lane markings. Natural athletic anatomy, subtle panning motion blur in background, warm realistic film grain, nostalgic summer atmosphere. No text, no graphics, no branding, no watermark, no frame.
