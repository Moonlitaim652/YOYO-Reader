"""把一个想法或一条反馈整理成下一步指令。"""
import argparse

# 这里只做简单的模板替换，改字典就可以换成自己的提问方式。
steps = {
    "想法": "先说谁会用、什么时候用，再举一个具体例子。先别写代码。",
    "范围": "选出第一版最需要的三个功能，说说哪些可以以后再做，以及原因。",
    "选型": "比较两种实现方法，考虑我的编程基础、运行设备和安装难度。",
    "设计": "列出操作步骤、要保存的数据，以及每个功能怎样才算做好。",
    "开发": "按已确认的设计先做一个能跑的小功能，解释关键代码并补测试。",
    "测试": "给出正常、空输入和边界情况，实际运行后分开记录预期和结果。",
    "反馈": "给试用者一个具体任务，记录他在哪一步遇到困难，别预填评价。",
    "交付": "按说明从头安装运行，对照需求检查缺项，列出还没验证的地方。",
}


def suggest(text):
    if any(word in text for word in ["打不开", "丢失", "闪退", "无法保存"]):
        return "高", "先复现操作，找出失败的那一步", "关闭后重新打开，确认能继续使用，数据还在"
    if "回顾" in text or "摘要" in text:
        return "中", "让详细版补充原文中的条件和例子", "在同一位置比较两档，逐项核对内容和遗漏"
    if "划词" in text or "释义" in text:
        return "中", "让解释参考选词附近的句子", "把同一个词放进两个语境，检查解释是否随原文变化"
    return "待确认", "问清具体操作和期望，再改一个地方", "用相同输入重做这一步，与用户期望对照"


def plan(stage, text):
    if stage != "改进":
        return f"我的项目是「{text}」。{steps[stage]}"
    priority, change, test = suggest(text)
    return "\n".join([
        f"反馈：{text}", f"建议优先级：{priority}", f"本轮只做：{change}。",
        f"怎样检查：{test}。",
        f"下一条指令：针对「{text}」，请先{change}，再说明如何验证。先给方案，等我确认。",
    ])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=[*steps, "改进"])
    parser.add_argument("text", help="项目想法，或一条用户反馈")
    args = parser.parse_args()
    if not args.text.strip():
        parser.error("请填写项目想法或反馈")
    print(plan(args.stage, args.text.strip()))
