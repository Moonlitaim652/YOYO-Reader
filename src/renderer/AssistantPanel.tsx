import { useState, useEffect, useRef, type RefObject } from "react";
import { Sparkles, X } from "lucide-react";
import type { Preview, Task } from "../shared";
import s from "./style.module.css";
const api = window.library;
export function AssistantPanel({
  id,
  end,
  page,
  hidden,
  hideSettings,
}: {
  id: string;
  end: number;
  page: RefObject<HTMLElement | null>;
  hidden: boolean;
  hideSettings: () => void;
}) {
  const [word, select] = useState<Task>(),
    [task, setTask] = useState<Task>(),
    [preview, setPreview] = useState<Preview>(),
    [error, warn] = useState(""),
    [answer, result] = useState(""),
    [busy, loading] = useState(false);
  const [model, choose] = useState(localStorage.getItem("model") || "");
  const [mode, level] = useState<Task["mode"]>("标准");
  const epoch = useRef(0);
  function close() {
    epoch.current++;
    api.cancel();
    setTask(undefined);
    setPreview(undefined);
    warn("");
    result("");
    loading(false);
  }
  useEffect(() => {
    function selection() {
      const sel = window.getSelection(),
        root = page.current;
      if (!sel?.rangeCount || sel.isCollapsed || !root)
        return select(undefined);
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer))
        return select(undefined);
      function offset(node: Node, index: number) {
        const prefix = document.createRange();
        prefix.selectNodeContents(root!);
        prefix.setEnd(node, index);
        return prefix.toString().length;
      }
      select({
        id,
        kind: "word",
        start: offset(range.startContainer, range.startOffset),
        end: offset(range.endContainer, range.endOffset),
      });
    }
    document.addEventListener("selectionchange", selection);
    selection();
    return () => {
      document.removeEventListener("selectionchange", selection);
      epoch.current++;
      api.cancel();
    };
  }, []);
  useEffect(() => {
    if (hidden) close();
  }, [hidden]);
  async function prepare(t: Task) {
    close();
    hideSettings();
    setTask(t);
    const key = epoch.current;
    const data = await api
      .preview({ model, mode, ...t })
      .catch(() => "请求失败，请重试。");
    if (key !== epoch.current) return;
    if (typeof data === "string") warn(data);
    else setPreview(data);
  }
  async function confirm() {
    if (!preview || busy) return;
    const key = ++epoch.current;
    loading(true);
    const data = await api
      .generate(preview.token)
      .catch(() => ({ error: "服务异常，请重试。", answer: "" }));
    if (key !== epoch.current) return;
    loading(false);
    warn(data.error || "");
    result(data.answer || "");
  }
  return (
    <section className={s.assistant}>
      <button onClick={() => prepare({ id, end, kind: "recap" })}>
        <Sparkles size={16} />
        前情回顾
      </button>
      <button
        title="先选中正文中的词语"
        disabled={!word}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => word && prepare(word)}
      >
        划词解释
      </button>
      {task && (
        <aside className={s.aiBox} aria-label="学习助手">
          <button
            style={{ float: "right" }}
            aria-label="关闭助手"
            onClick={close}
          >
            <X size={17} />
          </button>
          <h3>{task.kind === "word" ? "划词解释" : "前情回顾"}</h3>
          {!busy && (
            <label>
              模型{" "}
              <select
                value={model}
                onChange={(e) => {
                  const value = e.target.value;
                  choose(value);
                  localStorage.setItem("model", value);
                  prepare({ ...task, model: value });
                }}
              >
                <option value="">默认配置</option>
                <option value="qwen2.5:3b">Qwen2.5 3B</option>
                <option value="qwen2.5:1.5b">Qwen2.5 1.5B</option>
              </select>
            </label>
          )}
          {!busy && task.kind === "recap" && (
            <label>
              {" "}
              回顾{" "}
              <select
                aria-label="回顾模式"
                value={mode}
                onChange={(e) => {
                  const value = e.target.value as Task["mode"];
                  level(value);
                  prepare({ ...task, mode: value });
                }}
              >
                {["快速", "标准", "详细"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          <br />
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button onClick={() => prepare(task)}>重试</button>
            </>
          ) : answer ? (
            <>
              <p>{answer}</p>
              <small>AI 生成，可能有误，请核对原文。</small>
            </>
          ) : busy ? (
            <>
              <p>本机模型正在处理…</p>
              <button onClick={close}>取消</button>
            </>
          ) : (
            preview && (
              <>
                <small>本机 Ollama · {preview.model}</small>
                <p>
                  {task.kind === "word"
                    ? "发送选词及前后各最多 300 字，可能包含未读内容"
                    : "按当前位置截取前文，可能包含跳过的段落"}
                  ，共{" "}
                  {
                    Array.from(
                      (preview.before || "") +
                        preview.text +
                        (preview.after || ""),
                    ).length
                  }{" "}
                  字。
                </p>
                <details>
                  <summary>查看待发送原文</summary>
                  <pre>
                    {preview.before}
                    <mark>{preview.text}</mark>
                    {preview.after}
                  </pre>
                </details>
                <div>
                  <button onClick={close}>取消</button>
                  <button className={s.primary} onClick={confirm}>
                    确认发送
                  </button>
                </div>
              </>
            )
          )}
        </aside>
      )}
    </section>
  );
}
