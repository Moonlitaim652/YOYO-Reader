"""Print committed evidence only. Run from the YOYO repository root."""
import argparse
import re
import subprocess
import sys


def git(*args):
    return subprocess.check_output(
        ["git", "-c", "core.quotePath=false", *args], encoding="utf-8"
    ).rstrip()


def revision(key):
    if key != "HEAD" and not re.fullmatch("[0-9a-fA-F]{7,40}", key):
        raise ValueError("请输入 HEAD 或 7～40 位十六进制提交号")
    return git("rev-parse", "--verify", key + "^{commit}")


def history(after=None, until="HEAD"):
    end = revision(until)
    span = end
    if after:
        start = revision(after)
        if git("merge-base", start, end) != start:
            raise ValueError("起点必须是终点的祖先")
        span = start + ".." + end
    for sha in git("rev-list", "--reverse", span).splitlines():
        title = git("show", "-s", "--format=%h %as %s", sha)
        paths = git("diff-tree", "--root", "--first-parent", "-m", "-r",
                    "--name-only", "--no-commit-id", sha).splitlines()
        yield title, paths


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--after")
    parser.add_argument("--until", default="HEAD")
    args = parser.parse_args()
    try:
        for title, paths in history(args.after, args.until):
            print(title)
            for path in paths:
                print("  " + path)
    except (ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
