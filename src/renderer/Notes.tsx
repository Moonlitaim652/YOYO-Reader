import { useState, useEffect, type RefObject } from "react";
import type { Mark } from "../shared";
import s from "./style.module.css";
const colors = ["重点", "理解", "收藏", "疑问"];
export function Notes({
  id,
  text,
  open,
  show,
  page,
  lines,
  jump,
  hide,
}: {
  id: string;
  text: string;
  open: boolean;
  show: (v: boolean) => void;
  page: RefObject<HTMLElement | null>;
  lines: { start: number; value: string }[];
  jump: (n: number) => void;
  hide: () => void;
}) {
  const [items, set] = useState<Mark[]>([]),
    [picked, pick] = useState<Mark>(),
    [draft, edit] = useState<Mark>(),
    [error, warn] = useState("");
  function panel(m?: Mark) {
    window.getSelection()?.removeAllRanges();
    hide();
    show(true);
    edit(m);
    warn("");
  }
  async function save(change: Mark | number) {
    try {
      set(await window.library.marks(id, change));
      show(false);
      edit(undefined);
      pick(undefined);
      window.getSelection()?.removeAllRanges();
      warn("");
    } catch {
      warn("无法保存，请检查选区是否为空或与已有标注重叠。");
    }
  }
  useEffect(() => {
    window.library
      .marks(id)
      .then(set)
      .catch(() => warn("笔记读取失败"));
  }, [id]);
  useEffect(() => {
    const root = page.current!;
    function point(index: number): [Node, number] {
      let lo = 0,
        hi = lines.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (lines[mid].start <= index) lo = mid;
        else hi = mid;
      }
      return [root.children[lo].firstChild!, index - lines[lo].start];
    }
    const groups = colors.map(() => new Highlight());
    for (const m of items) {
      const range = document.createRange();
      range.setStart(...point(m.start));
      range.setEnd(...point(m.end));
      groups[m.color].add(range);
    }
    groups.forEach((h, i) => CSS.highlights.set("note" + i, h));
    function offset(n: Node, k: number) {
      const r = document.createRange();
      r.selectNodeContents(root);
      r.setEnd(n, k);
      return r.toString().length;
    }
    function selection() {
      const sel = window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed) return pick(undefined);
      const r = sel.getRangeAt(0);
      if (!root.contains(r.commonAncestorContainer)) return pick(undefined);
      const start = offset(r.startContainer, r.startOffset),
        end = offset(r.endContainer, r.endOffset);
      pick(
        items.find((m) => m.start === start && m.end === end) ?? {
          start,
          end,
          color: 0,
          note: "",
        },
      );
    }
    function click(e: MouseEvent) {
      if (!window.getSelection()?.isCollapsed) return;
      const r = document.caretRangeFromPoint(e.clientX, e.clientY);
      if (!r || !root.contains(r.startContainer)) return;
      const i = offset(r.startContainer, r.startOffset);
      const m = items.find((a) => {
        if (i < a.start || i > a.end) return false;
        const range = document.createRange();
        range.setStart(...point(a.start));
        range.setEnd(...point(a.end));
        return Array.from(range.getClientRects()).some(
          (rect) =>
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom,
        );
      });
      if (m) panel(m);
    }
    document.addEventListener("selectionchange", selection);
    root.addEventListener("click", click);
    return () => {
      groups.forEach((_, i) => CSS.highlights.delete("note" + i));
      document.removeEventListener("selectionchange", selection);
      root.removeEventListener("click", click);
    };
  }, [items, lines]);
  const palette = (m: Mark, quick = false) =>
    colors.map((label, i) => (
      <button
        key={i}
        className={s.swatch}
        data-tone={i}
        title={label}
        aria-label={label}
        aria-pressed={!quick && m.color === i}
        onClick={() =>
          quick ? save({ ...m, color: i }) : edit({ ...m, color: i })
        }
      />
    ));
  return (
    <section className={s.assistant}>
      <button onClick={() => (open ? show(false) : panel())}>
        笔记 {items.length}
      </button>
      {picked && !open && (
        <span className={s.tools} onMouseDown={(e) => e.preventDefault()}>
          {palette(picked, true)}
          <button onClick={() => panel(picked)}>批注</button>
        </span>
      )}
      {error && !open && (
        <span className={s.tools} onClick={() => warn("")}>
          {error} ×
        </span>
      )}
      {open && (
        <aside className={s.aiBox} aria-label="本书笔记">
          <button style={{ float: "right" }} onClick={() => show(false)}>
            关闭
          </button>
          <h3>{draft ? "编辑批注" : "本书笔记"}</h3>
          {draft ? (
            <>
              <blockquote>
                {text.slice(draft.start, draft.end).slice(0, 180)}
              </blockquote>
              {palette(draft)} {colors[draft.color]}
              <textarea
                aria-label="批注内容"
                maxLength={2000}
                placeholder="记下你的理解或疑问…"
                value={draft.note}
                onChange={(e) => edit({ ...draft, note: e.target.value })}
              />
              <button className={s.primary} onClick={() => save(draft)}>
                保存批注
              </button>
              {items.some(
                (m) => m.start === draft.start && m.end === draft.end,
              ) ? (
                <>
                  <button onClick={() => save({ ...draft, note: "" })}>
                    清除批注
                  </button>
                  <button onClick={() => save(draft.start)}>删除标注</button>
                </>
              ) : null}
            </>
          ) : (
            <>
              {!items.length && <p>选中正文，选择颜色高亮或添加批注。</p>}
              {items.map((m) => (
                <section key={m.start} className={s.entry}>
                  <button
                    onClick={() => {
                      jump(m.start);
                      show(false);
                    }}
                  >
                    <i data-tone={m.color} />
                    {text.slice(m.start, Math.min(m.start + 55, m.end))}
                  </button>
                  <p>{m.note}</p>
                  <button onClick={() => panel(m)}>编辑</button>
                </section>
              ))}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </aside>
      )}
    </section>
  );
}
