import { _electron } from "playwright";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  renameSync,
  readFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import iconv from "iconv-lite";
const dir = mkdtempSync(resolve(".test-ui-")),
  profile = join(dir, "profile");
const names = ["远山.txt", "夏日来信.txt", "山居笔记.txt"];
const content = Array.from(
  { length: 600 },
  (_, i) =>
    "第" + i + "段  " + "窗外的树叶在风中轻轻摇动，远山与云相接。".repeat(5),
).join("\n");
const files = names.map((name, i) => {
  const path = join(dir, name);
  writeFileSync(
    path,
    iconv.encode((i === 1 ? "\uFEFF" : "") + content, i === 2 ? "gbk" : "utf8"),
  );
  return path;
});
let app, p;
async function start() {
  const exe = process.argv[2];
  app = await _electron.launch({
    ...(exe ? { executablePath: resolve(exe) } : {}),
    args: ["--user-data-dir=" + profile, ...(exe ? [] : ["."])],
    timeout: 20000,
  });
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  p = await app.firstWindow();
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  await p.context().setOffline(true);
  await p.locator("h1").waitFor();
}
const click = (t) => p.getByText(t, { exact: true }).click();
const list = () => p.evaluate(() => window.library.list());
const anchor = () =>
  p.locator("article").evaluate((a) => {
    const b = a.parentElement,
      r = document.caretRangeFromPoint(
        a.getBoundingClientRect().left + 3,
        b.getBoundingClientRect().top + 18,
      );
    return a.textContent.slice(0, r.startOffset).split("\n").length;
  });
const near = async (n) => {
  const now = await anchor();
  assert.ok(Math.abs(n - now) <= 1, n + " vs " + now);
};
const scroll = async (ratio) => {
  await p
    .locator("article")
    .evaluate(
      (a, r) => (a.parentElement.scrollTop = a.scrollHeight * r),
      ratio,
    );
  await p.waitForFunction(
    () => document.querySelector("footer progress").value > 0,
  );
};
try {
  await start();
  await p.screenshot({ path: resolve("dist/empty.png") });
  for (const f of files) {
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [path],
      });
    }, f);
    await click("导入 TXT");
    await p.getByText(f.split(/[\\/]/).pop(), { exact: true }).waitFor();
  }
  assert.equal(await p.getByText("未读").count(), 3);
  renameSync(files[0], files[0] + ".moved");
  let marks = [];
  for (let i = 0; i < 3; i++) {
    await click(names[i]);
    assert.equal((await p.locator("article").textContent()) === content, true);
    await scroll(0.25 + i * 0.2);
    marks.push(await anchor());
    if (!i) {
      await p
        .locator("article")
        .evaluate((a) => a.parentElement.scrollBy(0, 600));
      await p.waitForTimeout(650);
      marks[0] = await anchor();
      assert.equal(
        (await list()).books[2].position,
        await p.locator("footer progress").evaluate((el) => el.value),
      );
      await click("A+");
      await near(marks[0]);
      await p.setViewportSize({ width: 780, height: 600 });
      await p.waitForTimeout(180);
      await near(marks[0]);
      await p.screenshot({ path: resolve("dist/reader.png") });
    }
    if (i < 2) await click("书架");
  }
  await p.close({ runBeforeUnload: true });
  await app.close().catch(() => {});
  await start();
  const { books, font } = await list();
  assert.equal(font, 22);
  assert.ok(books.every((b) => b.position > 0));
  await p.screenshot({ path: resolve("dist/shelf.png") });
  for (let i = 0; i < 3; i++) {
    await click(names[i]);
    await near(marks[i]);
    await click("书架");
  }
  const del = () => p.getByRole("button", { name: "删除 " + names[1] }).click();
  await del();
  await click("取消");
  assert.deepEqual((await list()).books, books);
  await del();
  await click("确认删除");
  await p.getByText(names[1], { exact: true }).waitFor({ state: "detached" });
  await app.close();
  await start();
  assert.equal((await list()).books.length, 2);
  assert.ok(!existsSync(join(profile, "books", books[1].id + ".txt")));
  assert.ok(readFileSync(files[1]).length > 0);
  await click(names[0]);
  await near(marks[0]);
  console.log("PASS offline UI, import, resize, restart, deletion", marks);
} finally {
  await app?.close().catch(() => {});
  rmSync(dir, { force: true, recursive: true, maxRetries: 5 });
}
