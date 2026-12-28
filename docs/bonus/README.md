# YOYO 阅读 · 课程加分材料

[用户试用反馈与产品迭代报告](用户试用反馈与产品迭代报告.md) · [安全加固案例](security.md)

## 自定义 Skill

[YOYO 阅读迭代助手](../../.agents/skills/yoyo-iteration/SKILL.md) · [从 MVP 到精读的逐步指令](../../.agents/skills/yoyo-iteration/references/journey.md) · [只读脚本](../../.agents/skills/yoyo-iteration/scripts/evidence.py)

在加载了本仓库 Skill 的 Codex 会话里输入以下示例。

> $yoyo-iteration 请按版本复盘我为什么先选 TXT，后来为什么加入上下文解释。区分我的决定和 AI 建议，列出证据，不改文件。

也可在有完整历史的仓库根目录运行下列命令，第一条列出 v0.4 的提交与文件，第二条复验脚本和案例引用。脚本需要 Python 3 和 Git，无需模型或联网。

```powershell
python -X utf8 .agents/skills/yoyo-iteration/scripts/evidence.py --after 24e1dde --until 059f024
python -B tests/test_iteration.py
```

## 双模型实验

[阅读实验报告](双模型对比实验报告.md) · [汇总表](data/summary.csv) · [120 条原始记录](data/raw.csv) · [盲评表](data/blind.csv)

## 复核数据

在项目根目录执行下列命令。分析使用 Python 3.13、NumPy、Matplotlib 和 Windows 微软雅黑字体，生成图表不需要模型。

```powershell
cd docs/bonus
python -B analyze.py
python -B verify.py
```

复现实验需先启动 Ollama，确认 `ollama list` 中同时存在 qwen2.5:1.5b 和 qwen2.5:3b。对照 data/environment.json 核对模型摘要及量化版本。在 docs/bonus 下执行下列命令，保留首轮数据。重跑目标目录必须不存在 raw.csv。模型生成与耗时会因运行环境而异。

```powershell
python -B run.py .test-repeat/data
python -B analyze.py .test-repeat/data
python -B verify.py .test-repeat/data
```

## 数据说明

- cases.csv 的 R 为回顾、W 为划词。checks 用竖线分隔要点、斜线分隔可替代表述。匹配忽略英文大小写。该列不进入提示词。
- raw.csv 记录顺序、带时区的启动时间、模型、题号、轮次、种子、客户端秒数、模型加载纳秒、生成 token 数及生成纳秒、停止原因、错误和完整回答。按题号与 cases.csv 对照即可还原输入。
- environment.json 的 warmups 每行依次为模型、轮次、预热耗时（纳秒）、显存占用字节及模型运行占用字节，来自 Ollama 接口。
- metrics.csv 为逐次计算值。summary.csv 按任务和整体汇总，success、valid、within200、complete 为次数，coverage 为百分数。P95 采用线性插值。
- 盲评时复制 blind.csv 单独交给评分人，不给 key.csv。每对 A/B 为同题同轮，顺序经过随机化。评分后按编号与 key.csv 关联，order 对应原始序号。重新分析不会覆盖已有盲评表。

## 人工评分口径

逐条按 1～5 分评分，2 和 4 为相邻档之间。回顾对照输入材料，划词对照可靠的词典或教材。准确性看是否有事实错误（核心错误 1、局部偏差 3、事实正确 5）；完整性看是否覆盖关键条件（遗漏核心 1、覆盖部分 3、要点齐全 5）；流畅性看是否通顺（难理解 1、基本可读 3、自然简练 5）。幻觉填“有 / 无 / 待核实”，依据栏写明原句、参考资料或疑点。未评分的空白不计入均值，也不能当作零分。
