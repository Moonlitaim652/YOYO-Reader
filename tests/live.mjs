// Explicit opt-in. Only the two project fixtures are sent to local Ollama.
import { _electron } from "playwright";
import { resolve } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
const profile = mkdtempSync(resolve(".test-live-"));
const exe = process.argv[2];
const app = await _electron.launch({
  ...(exe ? { executablePath: resolve(exe) } : {}),
  args: ["--user-data-dir=" + profile, ...(exe ? [] : ["."])],
});
try {
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  const p = await app.firstWindow();
  const click = (t) => p.getByText(t, { exact: true }).click();
  for (const [file, action] of [
    ["光合作用.txt", "前情回顾"],
    ["程序设计.txt", "划词解释"],
  ]) {
    await app.evaluate(
      ({ dialog }, f) => {
        dialog.showOpenDialog = async () => ({
          filePaths: [f],
          canceled: false,
        });
      },
      resolve("tests/fixtures", file),
    );
    await click("导入 TXT");
    await click(file);
    if (action === "前情回顾") {
      const percent = await p
        .locator("article")
        .evaluate(
          (a) =>
            (100 * a.textContent.indexOf("后文标记")) / a.textContent.length,
        );
      await p.getByLabel("进度百分比").fill(String(percent));
      await click("跳转");
    } else
      await p.locator("article").evaluate((a) => {
        const n = a.firstChild.firstChild;
        window.getSelection().setBaseAndExtent(n, 0, n, 2);
      });
    await click(action);
    const preview = await p.locator("pre").textContent();
    assert.ok(preview && !preview.includes("后文标记"));
    if (action === "划词解释") assert.ok(preview.startsWith("递归是函数"));
    for (const mode of action === "前情回顾"
      ? ["标准", "快速", "详细"]
      : ["划词"]) {
      if (mode === "快速" || mode === "详细")
        await p.getByLabel("回顾模式").selectOption(mode);
      await click("确认发送");
      await p
        .locator("aside")
        .getByText(/AI 生成|重试/)
        .first()
        .waitFor({ timeout: 70000 });
      const output = await p.locator("aside p").textContent();
      console.log(
        mode,
        Array.from(output).length,
        output.slice(0, 60),
        output.slice(-24),
      );
      assert.equal(await p.locator("aside [role=alert]").count(), 0);
      assert.ok(output.trim() && !output.includes("后文标记"));
      await p.screenshot({
        path: resolve("dist/" + action + ".png"),
        scale: "css",
      });
    }
    await click("书架");
  }
} finally {
  await app.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
