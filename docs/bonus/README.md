# YOYO 阅读 · 课程加分材料

[用户试用反馈与产品迭代报告](用户试用反馈与产品迭代报告.md) · [安全加固案例](security.md)

## 自定义 Skill

[我的项目迭代助手](../../.agents/skills/yoyo-iteration/SKILL.md) · [从 MVP 到精读的逐步指令](../../.agents/skills/yoyo-iteration/references/journey.md) · [只读脚本](../../.agents/skills/yoyo-iteration/scripts/evidence.py)

做阅读器时，我先问 AI 第一版适合做哪些功能，再决定只做 TXT 阅读。选好范围以后才开始写代码。这次把常用的几步整理成一个 Skill。

[五个小练习](../../.agents/skills/yoyo-iteration/references/examples.md)里有可以直接运行的命令。plan.py 用字典保存每个阶段的问题，用简单的条件判断整理反馈。report.py 读取项目文件和 Git 历史，生成日志草稿、交付检查表和带箭头的时间线。脚本不需要模型，遇到没记录的决定会留给我补充。

在加载了这个 Skill 的 Codex 里也可以这样提问。

> $yoyo-iteration 请按版本复盘我为什么先选 TXT，后来为什么加入上下文解释。区分我的决定和 AI 建议，列出证据，不改文件。

也可在有完整历史的仓库根目录运行下列命令，第一条列出 v0.4 的提交与文件，第二条复验脚本和案例引用。脚本需要 Python 3 和 Git，无需模型或联网。

```powershell
python -X utf8 .agents/skills/yoyo-iteration/scripts/evidence.py --after 24e1dde --until 059f024
python -B tests/test_iteration.py
```

## 双模型实验

[阅读实验报告](双模型对比实验报告.md) · [汇总表](data/summary.csv) · [120 条原始记录](data/raw.csv) · [盲评表](data/blind.csv)

## 复核数据

本实验对应 v0.3.0 的 [c8046b1](https://github.com/Moonlitaim652/YOYO-Reader/tree/c8046b1)。[请求配置快照](protocol.json)从当时的实验脚本提取并与当时的 assistant.ts 核对。验证时拦截实验请求，将两类消息、模型和参数与快照比较，不读取现版应用提示词，不调用模型。ZIP 下载版同样可以验证。读取 CSV 时将字段内的 CRLF 和 LF 均计为一个换行，避免 Windows 检出后多行回答字数变化。

使用 Python 3.13，从仓库根目录执行以下命令。安装依赖后的两条验证命令均不改写已发布数据。最后一条在临时副本中检查参数变化和汇总表损坏能否被识别。

```powershell
python -m pip install numpy matplotlib
python -B docs/bonus/verify.py
python -B tests/test_bonus.py
```

如需重新生成图表，进入 docs/bonus，使用新的临时目录重新计算，避免覆盖首轮结果。图表使用 Windows 微软雅黑字体。

```powershell
cd docs/bonus
New-Item -ItemType Directory .test-recalc/data
Copy-Item data/raw.csv,data/environment.json .test-recalc/data
python -B analyze.py .test-recalc/data
python -B verify.py .test-recalc/data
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
