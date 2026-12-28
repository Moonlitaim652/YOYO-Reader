import { test, expect } from "vitest";
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  readdirSync,
  mkdirSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import iconv from "iconv-lite";
import { Library, decode } from "../src/main/library";
import { percent, defaults, seek } from "../src/shared";
import { DatabaseSync } from "node:sqlite";

test("seek validates boundaries and fractional input", () => {
  expect(
    ["0", "65.5", "100", "-1", "101", "", "abc"].map((x) => seek(x, 200)),
  ).toEqual([0, 131, 200, null, null, null, null]);
});
test("upgrade retains v0.1 progress and font, then stores validated preferences", () => {
  const dir = mkdtempSync(join(tmpdir(), "yoyo-upgrade-"));
  const old = new DatabaseSync(join(dir, "library.db"));
  old.exec(
    "CREATE TABLE settings(id INTEGER PRIMARY KEY,font INTEGER); INSERT INTO settings VALUES(1,24); CREATE TABLE books(id TEXT PRIMARY KEY,title TEXT,encoding TEXT,size INTEGER,position INTEGER); INSERT INTO books VALUES('legacy','旧书.txt','utf8',900,318)",
  );
  old.close();
  let lib = new Library(dir);
  try {
    expect(lib.list().prefs).toEqual({ ...defaults, font: 24 });
    const next = {
      ...defaults,
      font: 28,
      theme: 4,
      gap: 12,
      width: 820,
      face: 2,
      line: 175,
    };
    expect(lib.configure(next)).toBe(true);
    for (const bad of [
      { font: 100 },
      { theme: 5 },
      { line: 0 },
      { width: -1 },
      { face: 1.5 },
      { gap: 41 },
    ]) {
      expect(lib.configure({ ...next, ...bad })).toBe(false);
    }
    lib.db.close();
    lib = new Library(dir);
    expect(lib.list().prefs).toEqual(next);
    expect(lib.list().books[0].position).toBe(318);
  } finally {
    lib.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test.each(["utf8", "bom", "gbk"])("%s", (enc) => {
  const data = iconv.encode(
    (enc === "bom" ? "\uFEFF" : "") + "读书\r\n故事\r完",
    enc === "gbk" ? "gbk" : "utf8",
  );
  expect(decode(data).text).toBe("读书\n故事\n完");
});
test("positions", () =>
  expect([null, 0, 1, 3].map((n) => percent(n, 3))).toEqual([
    "未读",
    "0%",
    "33%",
    "100%",
  ]));
test("isolated copies, failed import and deletion", () => {
  const dir = mkdtempSync(join(tmpdir(), "yoyo-")),
    root = join(dir, "books"),
    path = join(dir, "同名.txt");
  const lib = new Library(root);
  try {
    writeFileSync(path, "第一本");
    const id = lib.add(path);
    writeFileSync(path, "下一本");
    const second = lib.add(path);
    expect(lib.read(id)).toBe("第一本");
    expect(lib.save(id, 99, 22)).toBe(false);
    expect(lib.save(id, 1, 22)).toBe(true);
    expect(lib.list().font).toBe(22);
    expect(() => lib.remove("../bad")).toThrow();
    lib.remove(id);
    expect(lib.read(second)).toBe("下一本");
    expect(readFileSync(path, "utf8")).toBe("下一本");
    writeFileSync(path, "");
    expect(() => lib.add(path)).toThrow();
    expect(readdirSync(root).filter((n) => n.endsWith(".txt"))).toEqual([
      second + ".txt",
    ]);
    const file = join(root, second + ".txt");
    rmSync(file);
    mkdirSync(file);
    expect(() => lib.remove(second)).toThrow();
    expect(lib.list().books).toHaveLength(1);
  } finally {
    lib.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("marks persist by book, reject overlaps, cascade on removal", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-"));
  let lib = new Library(root);
  try {
    const path = join(root, "sample.txt");
    writeFileSync(path, "甲😀乙丙");
    const id = lib.add(path),
      second = lib.add(path);
    const m = { start: 0, end: 3, note: "甲", color: 1 };
    expect(lib.marks(id, m)).toEqual([m]);
    expect(lib.marks(second)).toEqual([]);
    expect(() => lib.marks(id, { ...m, start: 1 })).toThrow();
    expect(() => lib.marks(id, { ...m, start: 2 })).toThrow();
    lib.db.close();
    lib = new Library(root);
    expect(lib.marks(id)).toEqual([m]);
    expect(lib.marks(id, 0)).toEqual([]);
    lib.marks(id, m);
    lib.remove(id);
    expect(lib.marks(id)).toEqual([]);
  } finally {
    lib.db.close();
    rmSync(root, { recursive: true, force: true });
  }
});
