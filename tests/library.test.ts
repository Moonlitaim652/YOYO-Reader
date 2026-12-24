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
import { percent } from "../src/shared";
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
