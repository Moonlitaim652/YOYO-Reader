"""Offline regression tests for the published experiment, including ZIP downloads."""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class ExperimentTest(unittest.TestCase):
    def test_standalone_snapshot_and_drift(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "bonus"
            shutil.copytree(Path(__file__).resolve().parents[1] / "docs/bonus", folder,
                            ignore=shutil.ignore_patterns(".test-*", "__pycache__"))

            def verify():
                return subprocess.run([sys.executable, "-B", str(folder / "verify.py")],
                                      cwd=temp, capture_output=True)

            clean = verify()
            self.assertEqual(clean.returncode, 0, clean.stderr)
            for name in ("raw.csv", "blind.csv", "cases.csv"):
                path = folder / "data" / name
                lf = path.read_bytes().replace(b"\r\n", b"\n")
                path.write_bytes(lf.replace(b"\n", b"\r\n"))
            windows = verify()
            self.assertEqual(windows.returncode, 0, windows.stderr)
            runner = folder / "run.py"
            original = runner.read_text(encoding="utf8")
            runner.write_text(original.replace("num_predict=300", "num_predict=301"), encoding="utf8")
            self.assertNotEqual(verify().returncode, 0)
            runner.write_text(original, encoding="utf8")
            summary = folder / "data/summary.csv"
            summary.write_bytes(summary.read_bytes().splitlines(keepends=True)[0])
            self.assertNotEqual(verify().returncode, 0)


if __name__ == "__main__":
    unittest.main()
