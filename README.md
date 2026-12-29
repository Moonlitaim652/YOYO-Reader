# YOYO 阅读 v0.4

这是一个在 Windows 上读 TXT 的小项目。它能记住每本书读到哪里，也能给重点画颜色、写批注。装好本地模型后，还可以回顾前文、解释选中的词。

[作业要求和验收方法](docs/spec.md) · [AI 协作日志](docs/ai-log.md) · [自定义 Skill 的五个小练习](.agents/skills/yoyo-iteration/references/examples.md)

## 快速启动

开发环境为 Node.js 24.19.0、npm 11.17.0 和 Windows。使用 PowerShell 在项目根目录执行以下命令。首次安装依赖需要网络。普通启动使用 D 盘，请保证可写。

```powershell
npm ci
npm run dev
```

安装版运行 dist/YOYO-Setup.exe，也可直接启动已安装的应用。书库在 D:\YOYO阅读数据\books，关闭程序后整体复制该目录即可备份。删除书架条目不会删除原文件。调试时请先关闭正在使用同一书库的实例。

## 笔记与精读

选中正文后点四色按钮高亮，或点「批注」写笔记。点击高亮处编辑，打开「笔记」点摘录跳转。清除批注会保留颜色，删除标注会一并移除批注。删除书籍也会删除该书标注。标注保存在本地，不传给模型。

## 智能功能

回顾可选快速、标准或详细。字数是生成目标，短材料可能简答。默认使用 3B，可切换至已安装的 1.5B。

仅使用本机 Ollama，无需云端密钥。安装 Ollama 并启动，首次准备模型执行 `ollama pull qwen2.5:3b`。通过 `ollama list` 检查。可选用 Windows 环境变量 YOYO_AI_MODEL 指定已安装的本地模型名，修改后重新启动应用。不会自动读取 .env。安装包不含模型。

打开长文滚动几页后点击「前情回顾」，或选中词语后点「划词解释」。展开原文预览，确认后才会提交到 127.0.0.1:11434。回顾最多 3000 字，划词最多 100 字，附带前后各最多 300 字（可能含未读段落），不发送文件名、路径或整本书的其他内容。只使用可信的本机 Ollama 和本地权重。取消可中止等待，无法撤回已送出的片段。模型可能误读原文，跳读也会纳入当前位置之前的内容。

若未启动服务、模型缺失或 60 秒超时，检查 Ollama、模型名称和可用内存后重试。可直接关闭助手继续阅读。无网络且没有模型时，书架与阅读功能仍可用。

## 验证与交付

在项目根目录执行。开发窗口和构建测试不要同时运行，避免同时改写 out 目录。先正常关闭开发窗口，再按顺序验证。PowerShell 若拦截 npm.ps1，可用 npm.cmd 代替 npm。

```powershell
npm test
npm run build
npm run e2e
```

[加分材料与独立校验](docs/bonus/README.md)需要 Python，启动阅读器无需 Python。使用完整 Git 克隆可运行 Skill 历史测试。下载 ZIP 时仍可复核双模型实验。

- `npm test` 运行 Vitest。无需模型。
- `npm run build` 类型检查并构建，随后 `npm run e2e` 在独立目录验收，替换文件对话框与模型请求。
- `node tests/live.mjs` 单独调用真实本地模型，只处理 tests/fixtures 的自写材料，检查回顾、划词和后文标记。语义仍需人工核对。
- `npm run dist` 生成 Windows 安装包。安装后运行 `node tests/app.mjs "D:\YOYO阅读应用\YOYO 阅读.exe"`。live.mjs 同样支持传入安装版路径。

参见 [产品设计](docs/产品设计文档.md)、[技术设计](docs/技术设计文档.md)、[验收规格](docs/spec.md) 和 [审查记录](docs/review.md)。
