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
    return [...a.children].indexOf(r.startContainer.parentElement) + 1;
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
    () => document.querySelector("footer input[type=range]").valueAsNumber > 0,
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
        await p
          .locator("footer input[type=range]")
          .evaluate((el) => el.valueAsNumber),
      );
      const column = () =>
        p.locator("article").evaluate((article) => {
          const rect = article.getBoundingClientRect();
          return {
            width: rect.width,
            centerError: Math.abs(rect.left + rect.right - innerWidth) / 2,
          };
        });
      const original = await column();
      for (let step = 1; step <= 3; step++) {
        await click("A−");
        const current = await column();
        assert.ok(current.centerError < 1);
        assert.ok(
          Math.abs(current.width - (original.width * (20 - step * 2)) / 20) < 1,
        );
        await near(marks[0]);
      }
      for (let step = 0; step < 4; step++) await click("A+");
      await near(marks[0]);
      await click("设置");
      for (const name of ["羊皮纸", "豆沙绿", "浅灰色", "明亮白", "夜间黑"])
        await click(name);
      await click("微软雅黑");
      for (const label of ["行距", "段距", "页宽"])
        await p
          .getByLabel(label, { exact: true })
          .click({ position: { x: 68, y: 8 } });
      await p.screenshot({ path: resolve("dist/settings.png"), scale: "css" });
      await p.getByLabel("关闭设置").click();
      await near(marks[0]);
      const field = p.getByLabel("进度百分比");
      await field.fill("105");
      await click("跳转");
      await near(marks[0]);
      await field.fill("65.5");
      await click("跳转");
      await near(394);
      await p.getByLabel("返回跳转前位置").click();
      await near(marks[0]);
      const bar = p.getByLabel("阅读进度");
      const bounds = await bar.boundingBox();
      await p.mouse.move(bounds.x + 50, bounds.y + 8);
      await p.mouse.down();
      await p.mouse.move(bounds.x + bounds.width / 2, bounds.y + 8, {
        steps: 5,
      });
      await p.mouse.up();
      await p.waitForFunction(() => {
        const el = document.querySelector("article").parentElement;
        return Math.abs(el.scrollTop / el.scrollHeight - 0.5) < 0.01;
      });
      assert.ok(Math.abs((await anchor()) - 301) < 4);
      await p.getByLabel("返回跳转前位置").click();
      await near(marks[0]);
      for (const label of ["开头", "末尾"]) {
        await p.getByLabel(label, { exact: true }).click();
        assert.equal(await field.inputValue(), label === "开头" ? "0" : "100");
        await p.getByLabel("返回跳转前位置").click();
        await near(marks[0]);
      }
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
  const pref = (await list()).prefs;
  assert.notEqual(pref.width, 760);
  assert.notEqual(pref.line, 195);
  assert.equal(pref.theme, 4);
  assert.equal(pref.face, 1);
  assert.ok(pref.gap > 0);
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
  await click("设置");
  await click("恢复默认设置");
  assert.equal((await list()).prefs.theme, 0);
  await near(marks[0]);
  await p.getByLabel("关闭设置").click();
  await app.evaluate(() => {
    global.calls = [];
    global.fetch = async (_, init) => {
      const material = JSON.parse(
        JSON.parse(init.body).messages[1].content,
      ).material;
      global.lastModel = JSON.parse(init.body).model;
      global.calls.push(material);
      if (global.calls.length === 1) throw Error("offline");
      return Response.json({ message: { content: "测试结果 <b>纯文本</b>" } });
    };
  });
  const calls = () => app.evaluate(() => global.calls);
  await click("前情回顾");
  await click("取消");
  assert.deepEqual(await calls(), []);
  await click("前情回顾");
  await click("确认发送");
  await click("重试");
  await click("确认发送");
  await p.getByText("测试结果 <b>纯文本</b>").waitFor();
  assert.equal((await calls())[1].length, 3000);
  await p.getByLabel("关闭助手").click();
  await near(marks[0]);
  await p.locator("article").evaluate((a) => {
    const n = a.children[155].firstChild;
    const start = n.data.indexOf("树叶");
    window.getSelection().setBaseAndExtent(n, start, n, start + 2);
  });
  await click("批注");
  await p.getByLabel("批注内容").fill("叶片观察");
  await click("保存批注");
  await click("笔记 1");
  await p.getByText("叶片观察").waitFor();
  await click("编辑");
  await p.getByLabel("疑问", { exact: true }).click();
  await click("保存批注");
  await p.waitForFunction(() => CSS.highlights.get("note3")?.size === 1);
  await click("书架");
  await click(names[0]);
  await p.waitForFunction(() => CSS.highlights.get("note3")?.size === 1);
  await p.getByLabel("开头", { exact: true }).click();
  await click("笔记 1");
  await p.locator("aside section button").first().click();
  await p.waitForFunction(
    () => document.querySelector("article").parentElement.scrollTop > 0,
  );
  await click("笔记 1");
  await click("编辑");
  await click("删除标注");
  await click("笔记 0");
  await click("关闭");
  await p.locator("article").evaluate((a) => {
    const n = a.children[155].firstChild;
    const start = n.data.indexOf("树叶");
    window.getSelection().setBaseAndExtent(n, start, n, start + 2);
  });
  await click("划词解释");
  await p.locator("aside select").selectOption("qwen2.5:1.5b");
  await p.getByText("本机 Ollama · qwen2.5:1.5b").waitFor();
  assert.equal((await calls()).length, 2);
  await click("确认发送");
  await p.getByText("测试结果 <b>纯文本</b>").waitFor();
  assert.equal((await calls())[2], "树叶");
  assert.equal(await app.evaluate(() => global.lastModel), "qwen2.5:1.5b");
  await p.screenshot({ path: resolve("dist/assistant.png"), scale: "css" });
  await p.getByLabel("开头", { exact: true }).click();
  await click("前情回顾");
  await p.getByText("暂无可回顾的内容").waitFor();
  assert.equal((await calls()).length, 3);
  await p.getByLabel("末尾", { exact: true }).click();
  await app.evaluate(() => {
    global.fetch = async (_, init) =>
      new Promise((resolve) => {
        init.signal.addEventListener("abort", () => {
          global.aborted = true;
          resolve(Response.json({ message: { content: "过期结果" } }));
        });
      });
  });
  await click("前情回顾");
  await click("确认发送");
  await p.getByText("本机模型正在处理…").waitFor();
  await click("书架");
  await click(names[2]);
  assert.ok(await app.evaluate(() => global.aborted));
  assert.equal(await p.getByText("过期结果").count(), 0);
  console.log("PASS offline UI, import, resize, restart, deletion", marks);
} finally {
  await app?.close().catch(() => {});
  rmSync(dir, { force: true, recursive: true, maxRetries: 5 });
}
