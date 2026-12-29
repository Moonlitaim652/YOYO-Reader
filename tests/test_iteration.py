"""Run from repository root with python -B tests/test_iteration.py."""
from pathlib import Path
import re
import runpy
import unittest
import tempfile
import subprocess
import sys

skill = Path(".agents/skills/yoyo-iteration")
history = runpy.run_path(str(skill / "scripts/evidence.py"))["history"]


class IterationTest(unittest.TestCase):
    def test_release_range_excludes_previous_commit(self):
        [(title, paths)] = list(history("24e1dde", "059f024"))
        self.assertTrue(title.startswith("059f024"))
        self.assertIn("src/renderer/Notes.tsx", paths)
        self.assertIn("docs/bonus/用户试用反馈与产品迭代报告.md", paths)
        self.assertNotIn(".gitignore", paths)

    def test_reversed_range_and_invalid_revision(self):
        for first in ("059f024", "--all", "HEAD~1"):
            with self.assertRaises(ValueError):
                list(history(first, "24e1dde"))

    def test_journey_links_and_commits(self):
        journey = skill / "references/journey.md"
        text = journey.read_text(encoding="utf-8")
        titles = {title.split()[0][:7] for title, _ in history()}
        for sha in re.findall(r"`([a-f0-9]{7})`", text):
            self.assertIn(sha, titles)
        for path in re.findall(r"\]\(([^)]+)\)", text):
            self.assertTrue((journey.parent / path).is_file(), path)


def run_tool(folder, script, *args):
    path = skill.resolve() / "scripts" / script
    return subprocess.check_output(
        [sys.executable, "-B", "-X", "utf8", str(path), *args],
        cwd=folder, encoding="utf8"
    )


class BeginnerProjectTest(unittest.TestCase):
    def test_plan_and_feedback(self):
        with tempfile.TemporaryDirectory() as folder:
            text = run_tool(folder, "plan.py", "范围", "背单词软件")
            self.assertIn("背单词软件", text)
            self.assertIn("第一版", text)
            for feedback, expected in [("笔记丢失", "高"), ("回顾太短", "同一位置"),
                                       ("划词不准", "两个语境"), ("想改一下", "待确认")]:
                self.assertIn(expected, run_tool(folder, "plan.py", "改进", feedback))
            self.assertEqual(list(Path(folder).iterdir()), [])

    def test_check_without_git(self):
        with tempfile.TemporaryDirectory() as folder:
            readme = Path(folder) / "README.md"
            readme.touch()
            self.assertIn("缺少或为空 README.md", run_tool(folder, "report.py", "检查"))
            readme.write_text("怎么启动", encoding="utf8")
            output = run_tool(folder, "report.py", "检查")
            self.assertIn("有文件 README.md", output)
            self.assertIn("没有 Git 历史", output)

    def test_two_commits(self):
        with tempfile.TemporaryDirectory() as folder:
            def git(*args):
                return subprocess.check_output(
                    ["git", "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid",
                     "-c", "commit.gpgsign=false", *args], cwd=folder, encoding="utf8"
                ).strip()

            git("init", "-q")
            words = Path(folder) / "words.txt"
            words.write_text("apple", encoding="utf8")
            (Path(folder) / ".gitignore").write_text(".env\n*.db\n", encoding="utf8")
            git("add", "words.txt", ".gitignore")
            git("commit", "-qm", "添加单词")
            first = git("rev-parse", "HEAD")
            words.write_text("apple 苹果", encoding="utf8")
            git("commit", "-qam", "加上中文")
            line = run_tool(folder, "report.py", "时间线")
            self.assertLess(line.index("添加单词"), line.index("加上中文"))
            self.assertNotIn("添加单词", run_tool(folder, "report.py", "时间线", "--after", first))
            draft = run_tool(folder, "report.py", "日志", "--task", "显示中文")
            for part in ["加上中文", "words.txt", "显示中文", "待补充"]:
                self.assertIn(part, draft)
            self.assertNotIn("测试通过", draft)
            report = run_tool(folder, "report.py", "检查")
            self.assertIn("提交数 2", report)
            self.assertIn("已忽略 .env", report)
            self.assertIn("已忽略 library.db", report)
            self.assertEqual(git("status", "--porcelain"), "")


if __name__ == "__main__":
    unittest.main()
