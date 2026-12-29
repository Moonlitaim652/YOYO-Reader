"""在项目根目录运行。只输出草稿，不改动仓库。"""
import argparse
import subprocess
from pathlib import Path
from html import escape
from evidence import git, history, revision


def check():
    print("# 交付自查")
    files = ["README.md", "AGENTS.md", "docs/spec.md", "docs/ai-log.md",
             "docs/review.md", ".env.example", ".gitignore"]
    for name in files:
        path = Path(name)
        found = path.is_file() and path.stat().st_size > 0
        print("有文件" if found else "缺少或为空", name)
    for name in ["src", "tests"]:
        found = any(p.is_file() for p in Path(name).rglob("*"))
        print("有文件" if found else "缺少或为空", name)
    if Path(".git").exists():
        count = "0"
        if git("log", "--all", "-1", "--format=%h"):
            count = git("rev-list", "--count", "HEAD")
        print("当前可见提交数", count, "（课程要求至少 8 次有意义的提交）")
        for sample in [".env", "library.db"]:
            result = subprocess.run(["git", "check-ignore", "-q", sample])
            print("已忽略" if result.returncode == 0 else "请检查忽略规则", sample)
    else:
        print("没有 Git 历史，无法统计提交")
    print("人工确认：文件是否已提交、测试是否通过、每条需求是否满足、是否含私人数据。")


def timeline(after, until):
    print("# 开发时间线")
    print("按提交顺序排列，括号里是改动的文件数。")
    records = list(history(after, until))
    if not records:
        print("这个范围内没有提交。")
    for i, (title, paths) in enumerate(records):
        sha, date, message = title.split(" ", 2)
        if i:
            print("\n↓\n")
        print(f"**{date}** · {escape(message)}（{len(paths)} 个文件，`{sha}`）")


def draft(args):
    sha = revision(args.until)
    print(escape(git("show", "-s", "--format=## %as %s (%h)", sha)))
    print("实际变化", git("show", "--format=", "--shortstat", sha).strip())
    for line in git("show", "--format=", "--name-status", sha).splitlines():
        print("    " + line)
    print("我的要求：", args.task)
    print("AI 的建议：", args.advice)
    print("我的取舍：", args.choice)
    print("怎样验证和结果：", args.result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["检查", "时间线", "日志"])
    parser.add_argument("--after", help="时间线起点，不含这次提交")
    parser.add_argument("--until", default="HEAD", help="时间线终点或日志对应的提交")
    for key in ["task", "advice", "choice", "result"]:
        parser.add_argument("--" + key, default="待补充")
    args = parser.parse_args()
    try:
        if args.after and args.mode != "时间线":
            parser.error("--after 只用于时间线")
        if args.mode == "检查":
            check()
        elif args.mode == "时间线":
            timeline(args.after, args.until)
        else:
            draft(args)
    except (ValueError, subprocess.CalledProcessError, FileNotFoundError) as error:
        parser.error(f"请检查 Git、仓库和提交号。{error}")
