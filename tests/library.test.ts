import test from "node:test";
import assert from "node:assert/strict";
import { geometryIcon } from "../lib/library";
import { seed } from "../lib/seed";
import { act, snapshot, canReadFile } from "../lib/domain";

const save = {
  action: "material.save",
  subject: "Физика",
  kind: "Теория",
  title: "Период",
  fileIds: ["pdf"],
};

test("geometry icons follow title or original file name", () => {
  for (const [title, slug] of [
    ["Планиметрия", "planimetry"],
    ["Стереометрия", "stereometry"],
    ["Векторы", "vectors"],
  ]) {
    assert.equal(geometryIcon(title.toUpperCase(), "book.pdf"), slug);
    assert.equal(geometryIcon("Теория", "posle-" + slug + ".pdf"), slug);
  }
  assert.equal(geometryIcon("Векторы", "posle-stereometry.pdf"), "vectors");
  assert.equal(geometryIcon("Алгебра", "book.pdf"), undefined);
});

test("old text and links survive editing the title", () => {
  const db = seed();
  const old = {
    ...save,
    id: "old",
    tutorId: db.accounts[0].tutorId,
    fileIds: [],
    subject: "Физика" as const,
    kind: "Теория" as const,
    text: "T = 1 / ν",
    url: "https://example.org",
    updatedAt: new Date().toISOString(),
  };
  db.materials.push(old);
  act(db, db.accounts[0], {
    ...save,
    id: old.id,
    title: "Новое название",
    fileIds: [],
  });
  assert.equal(old.title, "Новое название");
  assert.equal(old.text, "T = 1 / ν");
  assert.equal(old.url, "https://example.org");
});

test("only the teacher publishes materials, students of that teacher can read them", () => {
  const db = seed(),
    [teacher, student] = db.accounts;
  const other = { ...teacher, id: "other", tutorId: "other" };
  db.accounts.push(other);
  db.files.push({
    id: "pdf",
    ownerId: teacher.id,
    tutorId: teacher.tutorId,
    name: "a.pdf",
    mime: "application/pdf",
    key: "key",
    size: 20,
    createdAt: new Date().toISOString(),
  });
  db.files.push({ ...db.files[0], id: "second", name: "b.pdf" });
  assert.throws(
    () => act(db, teacher, { ...save, fileIds: ["pdf", "second"] }),
    /отдельный материал/,
  );
  assert.equal(canReadFile(db, student, "pdf"), false);
  act(db, teacher, save);
  const [item] = snapshot(db, teacher).materials;
  assert.deepEqual(snapshot(db, student).materials, [item]);
  assert.equal(canReadFile(db, student, "pdf"), true);
  assert.deepEqual(
    snapshot(db, student).files.map((f) => f.name),
    ["a.pdf"],
  );
  const outsider = {
    ...student,
    tutorId: other.tutorId,
    id: "another-student",
    studentId: "another",
  };
  for (const user of [other, outsider]) {
    assert.deepEqual(snapshot(db, user).materials, []);
    assert.equal(canReadFile(db, user, "pdf"), false);
  }
  const remove = { action: "material.delete", id: item.id };
  assert.throws(() => act(db, student, save), /Только преподаватель/);
  for (const user of [student, other, outsider]) {
    assert.throws(() => act(db, user, { ...save, id: item.id }));
    assert.throws(() => act(db, user, remove));
  }
  act(db, teacher, {
    ...save,
    id: item.id,
    subject: "Математика",
    title: "Период функции",
    fileIds: ["second"],
  });
  assert.equal(db.materials.length, 1);
  assert.equal(db.materials[0].title, "Период функции");
  assert.equal(canReadFile(db, student, "second"), true);
  assert.equal(canReadFile(db, student, "pdf"), false);
  act(db, teacher, { ...save, id: item.id, fileIds: ["pdf"] });
  assert.equal(canReadFile(db, student, "pdf"), true);
  act(db, teacher, remove);
  assert.deepEqual(snapshot(db, student).materials, []);
  assert.equal(canReadFile(db, student, "pdf"), false);
  assert.deepEqual(db.materials, []);
});

test("materials require a file uploaded by the teacher and a supported subject", () => {
  const db = seed();
  db.files.push({
    id: "student-file",
    ownerId: db.accounts[1].id,
    tutorId: db.accounts[0].tutorId,
    name: "a.pdf",
    mime: "application/pdf",
    key: "key",
    size: 20,
    createdAt: new Date().toISOString(),
  });
  assert.throws(
    () => act(db, db.accounts[0], { ...save, fileIds: ["student-file"] }),
    /файл преподавателя/,
  );
  for (const fields of [
    { subject: "Химия" },
    { fileIds: [] },
    { fileIds: [], text: "Текст", url: "https://example.org" },
    { fileIds: ["missing"] },
  ]) {
    assert.throws(() => act(db, db.accounts[0], { ...save, ...fields }));
  }
  assert.deepEqual(db.materials, []);
});
