import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import { act, snapshot, canReadFile } from "../lib/domain";

const save = {
  action: "material.save",
  subject: "Физика",
  topic: "Колебания",
  kind: "Теория",
  title: "Период",
  text: "T = 1 / ν",
};

test("math materials do not require or retain a folder", () => {
  const db = seed();
  const math = { ...save, subject: "Математика", topic: "Стереометрия" };
  act(db, db.accounts[0], math);
  act(db, db.accounts[0], { ...math, folder: "Геометрия" });
  for (const item of db.materials) {
    assert.equal(item.topic, math.topic);
    assert.ok(!("folder" in item));
  }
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
  assert.equal(canReadFile(db, student, "pdf"), false);
  act(db, teacher, { ...save, text: "", fileIds: ["pdf"] });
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
    topic: "Функции",
    title: "Период функции",
    text: "",
    url: "https://example.org",
  });
  assert.equal(db.materials.length, 1);
  assert.equal(db.materials[0].title, "Период функции");
  assert.equal(snapshot(db, student).materials[0].url, "https://example.org");
  assert.equal(canReadFile(db, student, "pdf"), false);
  act(db, teacher, { ...save, id: item.id, fileIds: ["pdf"] });
  assert.equal(canReadFile(db, student, "pdf"), true);
  act(db, teacher, remove);
  assert.deepEqual(snapshot(db, student).materials, []);
  assert.equal(canReadFile(db, student, "pdf"), false);
  assert.deepEqual(db.materials, []);
});

test("materials require a supported subject, content and safe links", () => {
  const db = seed();
  for (const fields of [
    { subject: "Химия" },
    { text: "  " },
    { url: "javascript:alert(1)" },
    { fileIds: ["missing"] },
  ]) {
    assert.throws(() => act(db, db.accounts[0], { ...save, ...fields }));
  }
  assert.deepEqual(db.materials, []);
});
