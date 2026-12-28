"""Run from repository root with python -B tests/test_iteration.py."""
from pathlib import Path
import re
import runpy
import unittest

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


if __name__ == "__main__":
    unittest.main()
