import { useState, useEffect, useLayoutEffect, useRef, useMemo } from "react";
import { Notes } from "./Notes";
import { AssistantPanel } from "./AssistantPanel";
import { defaults, faces, themes, seek, type Prefs } from "../shared";
import {
  SlidersHorizontal,
  X,
  Undo2,
  SkipBack,
  SkipForward,
  Check,
} from "lucide-react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Plus,
  Trash2,
  ArrowLeft,
  BookText,
  HardDrive,
} from "lucide-react";
import { percent, type Book } from "../shared";
import s from "./style.module.css";
const api = window.library;
function App() {
  const [books, setBooks] = useState<Book[]>([]),
    [prefs, setPrefs] = useState(defaults);
  const [active, open] = useState<{ book: Book; text: string }>(),
    [target, ask] = useState<Book>();
  const [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  async function run(fn: () => Promise<void>, message: string) {
    warn("");
    setBusy(true);
    try {
      await fn();
    } catch {
      warn(message);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const data = await api.list();
    setBooks(data.books);
    setPrefs(data.prefs);
  }
  useEffect(() => {
    void run(refresh, "无法读取本地书库");
  }, []);
  useEffect(() => {
    if (target) modal.current?.showModal();
    else modal.current?.close();
  }, [target]);
  if (active)
    return (
      <Reader
        {...active}
        initial={prefs}
        back={() => {
          open(undefined);
          void run(refresh, "书架刷新失败");
        }}
      />
    );
  return (
    <main className={s.shelf}>
      <header>
        <b>
          <BookOpen size={27} /> YOYO 阅读
        </b>
        <small>
          <HardDrive size={16} />
          本地书库
        </small>
      </header>
      <section>
        <div className={s.heading}>
          <h1>我的书架</h1>
          <span>{books.length} 本</span>
          <button
            className={s.primary}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api.select();
                await refresh();
              }, "导入失败，请选择非空的 UTF-8 或 GBK 编码 TXT 文件，并检查磁盘空间。")
            }
          >
            <Plus size={18} />
            导入 TXT
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!books.length && !busy && (
          <div className={s.empty}>
            <Illustration />
            <h2>书架还是空的</h2>
            <p>点击「导入 TXT」，开始阅读第一本书。</p>
          </div>
        )}
        {books.map((b, i) => (
          <div key={b.id} className={s.row}>
            <button
              className={s.title}
              disabled={busy}
              onClick={() =>
                run(
                  async () => open({ book: b, text: await api.read(b.id) }),
                  "无法打开书库副本，请检查文件是否存在。",
                )
              }
            >
              <i
                style={{
                  background: ["#37685d", "#b77550", "#637993", "#987047"][
                    i % 4
                  ],
                }}
              >
                <BookText size={19} />
              </i>
              <strong title={b.title}>{b.title}</strong>
              <progress value={b.position ?? 0} max={b.size} />
              <span>{percent(b.position, b.size)}</span>
            </button>
            <button
              aria-label={"删除 " + b.title}
              disabled={busy}
              onClick={() => ask(b)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </section>
      <dialog ref={modal} onCancel={() => ask(undefined)}>
        <h2>从书架删除？</h2>
        <p>
          将删除「{target?.title}
          」的书库副本、阅读进度和全部标注，原文件会保留。
        </p>
        <div>
          <button onClick={() => ask(undefined)}>取消</button>
          <button
            className={s.danger}
            onClick={() => {
              if (target)
                void run(async () => {
                  await api.remove(target.id);
                  await refresh();
                }, "删除失败，请稍后重试。");
              ask(undefined);
            }}
          >
            确认删除
          </button>
        </div>
      </dialog>
    </main>
  );
}
function Illustration() {
  return (
    <svg width="238" height="154" viewBox="0 0 238 154" aria-hidden="true">
      <circle cx="121" cy="78" r="70" fill="#edece2" />
      <circle cx="162" cy="42" r="17" fill="#e6a461" />
      <g
        stroke="#284e45"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          fill="#649481"
          d="M57 107Q24 78 38 58Q61 65 57 107M53 95Q55 52 78 46Q82 70 53 95"
        />
        <path d="M29 130H209M43 137H86M164 137H196" />
        <path fill="#d38c5b" d="M62 107H180V130H62Q47 118 62 107Z" />
        <path fill="#fff9e9" d="M76 111H180Q176 118 180 126H76Z" />
        <path fill="#377263" d="M67 85H166Q185 96 166 107H67Z" />
        <path fill="#fff9e9" d="M67 89H141V103H67Q72 96 67 89Z" />
        <path
          fill="#fffdf5"
          d="M117 85Q97 69 59 75L53 48Q92 41 117 64Q139 41 180 48L174 75Q139 69 117 85Z"
        />
        <path
          fill="none"
          d="M117 64V84M65 56Q89 53 107 66M67 64Q87 61 103 71M129 66Q145 54 168 56M194 66V78M188 72H200"
        />
        <path fill="#ca603d" d="M147 51V76L153 71L159 75V49Z" />
      </g>
    </svg>
  );
}
function Reader({
  book,
  text,
  initial,
  back,
}: {
  book: Book;
  text: string;
  initial: Prefs;
  back: () => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    page = useRef<HTMLElement>(null);
  const pos = useRef(book.position ?? 0),
    [progress, update] = useState(pos.current),
    [prefs, configure] = useState(initial),
    [failed, fail] = useState(false);
  const { font, line, width: measure, gap, theme, face } = prefs;
  const [, paper, ink] = themes[theme];
  const [panel, toggle] = useState(false),
    [before, remember] = useState<number>(),
    [preview, show] = useState<number>(),
    [input, edit] = useState<string>();
  const [notesOpen, setNotesOpen] = useState(false);
  const [revision, refresh] = useState(0);
  const [prefError, setPrefError] = useState(false);
  function change(delta: Partial<Prefs>) {
    const next = { ...prefs, ...delta };
    configure(next);
    setPrefError(!api.configure(next));
  }
  function jump(target: number, undo = false) {
    show(undefined);
    edit(undefined);
    if (target === pos.current && !undo) return;
    remember(undo ? undefined : pos.current);
    pos.current = target;
    update(target);
    refresh((n) => n + 1);
  }
  const lines = useMemo(() => {
    let offset = 0;
    return text.split(/(?<=\n)/).map((value) => {
      const start = offset;
      offset += value.length;
      return { start, value };
    });
  }, [text]);
  const body = useMemo(
    () => lines.map(({ start, value }) => <div key={start}>{value}</div>),
    [lines],
  );
  function save() {
    const ok = api.save(book.id, pos.current, font);
    fail(!ok);
    return ok;
  }
  useLayoutEffect(() => {
    const el = box.current!,
      nodes = page.current!.children,
      range = document.createRange();
    const top = (i: number) => {
      let a = 0,
        b = lines.length;
      while (b - a > 1) {
        const mid = (a + b) >>> 1;
        if (lines[mid].start <= i) a = mid;
        else b = mid;
      }
      const node = nodes[a].firstChild!,
        offset = i - lines[a].start;
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
      return range.getBoundingClientRect().top - el.getBoundingClientRect().top;
    };
    let timer: number | undefined,
      restored = -1,
      width = 0,
      height = 0;
    function restore() {
      width = el.clientWidth;
      height = el.clientHeight;
      el.scrollTop =
        pos.current === 0
          ? 0
          : pos.current >= text.length
            ? el.scrollHeight
            : el.scrollTop + top(pos.current) - font * 0.45;
      restored = el.scrollTop;
    }
    // Find the first visible line without creating a DOM element per character.
    function scroll() {
      if (width !== el.clientWidth || height !== el.clientHeight) {
        restore();
        return;
      }
      if (el.scrollTop === restored) return;
      restored = el.scrollTop;
      let lo = 0,
        hi = text.length;
      if (el.scrollTop + height >= el.scrollHeight - 1) lo = hi;
      else
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (top(mid) < -font * 0.65) lo = mid + 1;
          else hi = mid;
        }
      pos.current = lo;
      update(lo);
      if (!timer) {
        save();
        const first = lo;
        timer = window.setTimeout(() => {
          if (pos.current !== first) save();
          timer = undefined;
        }, 450);
      }
    }
    function flush() {
      scroll();
      return save();
    }
    restore();
    save();
    const observer = new ResizeObserver(() => {
      if (width !== el.clientWidth || height !== el.clientHeight) restore();
    });
    observer.observe(el);
    el.addEventListener("scroll", scroll);
    window.addEventListener("beforeunload", flush);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      el.removeEventListener("scroll", scroll);
      window.removeEventListener("beforeunload", flush);
    };
  }, [prefs, revision]);
  return (
    <main
      className={s.reader}
      style={{
        background: paper,
        ...{ "--paper": paper },
        color: ink,
        colorScheme: theme === 4 ? "dark" : "light",
        accentColor: theme === 4 ? "#86cfb6" : "#236653",
      }}
    >
      <header>
        <button
          onClick={() => {
            if (save()) back();
          }}
        >
          <ArrowLeft size={18} />
          书架
        </button>
        <strong>{book.title}</strong>
        <Notes
          text={text}
          open={notesOpen}
          show={setNotesOpen}
          id={book.id}
          page={page}
          lines={lines}
          jump={jump}
          hide={() => toggle(false)}
        />
        <AssistantPanel
          key={progress}
          hidden={notesOpen || panel}
          id={book.id}
          end={progress}
          page={page}
          hideSettings={() => {
            toggle(false);
            setNotesOpen(false);
          }}
        />
        <div>
          <button
            disabled={font <= 14}
            onClick={() => change({ font: font - 2 })}
          >
            A−
          </button>
          {font}
          <button
            disabled={font >= 34}
            onClick={() => change({ font: font + 2 })}
          >
            A+
          </button>
          <button
            aria-label="阅读设置"
            aria-expanded={panel}
            onClick={() => {
              setNotesOpen(false);
              toggle(!panel);
            }}
          >
            <SlidersHorizontal size={18} />
            设置
          </button>
        </div>
      </header>
      <div
        ref={box}
        className={s.scroll}
        tabIndex={0}
        onClick={() => toggle(false)}
      >
        <article
          ref={page}
          style={{
            fontSize: font,
            fontFamily: faces[face][1],
            lineHeight: line / 100,
            maxWidth: measure * Math.min(1, font / defaults.font),
            rowGap: gap,
          }}
        >
          {body}
        </article>
      </div>
      {panel && (
        <aside className={s.settings}>
          <div>
            <strong>阅读设置</strong>
            <button aria-label="关闭设置" onClick={() => toggle(false)}>
              <X size={18} />
            </button>
          </div>
          <div>
            {themes.map(([name, bg, fg], i) => (
              <button
                key={name}
                aria-pressed={theme === i}
                onClick={() => change({ theme: i })}
              >
                <i style={{ background: bg, color: fg }}>
                  {theme === i && <Check size={18} />}
                </i>
                {name}
              </button>
            ))}
          </div>
          <div>
            {faces.map(([name, family], i) => (
              <button
                key={name}
                style={{ fontFamily: family }}
                aria-pressed={face === i}
                onClick={() => change({ face: i })}
              >
                {name}
              </button>
            ))}
          </div>
          {(
            [
              ["font", "字号", 14, 34, 2],
              ["line", "行距", 130, 260, 5],
              ["gap", "段距", 0, 40, 2],
              ["width", "页宽", 480, 1080, 20],
            ] as const
          ).map(([k, label, min, max, step]) => (
            <label key={k}>
              {label}
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={prefs[k]}
                onChange={(e) => change({ [k]: e.target.valueAsNumber })}
              />
              <output>
                {k === "line" ? line / 100 + " 倍" : prefs[k] + " px"}
              </output>
            </label>
          ))}
          <button onClick={() => change(defaults)}>恢复默认设置</button>
        </aside>
      )}
      <footer>
        {(failed || prefError) && <span role="alert">保存失败</span>}
        <button
          aria-label="返回跳转前位置"
          title="返回跳转前位置"
          disabled={before === undefined}
          onClick={() => jump(before!, true)}
        >
          <Undo2 size={17} />
        </button>
        <button aria-label="开头" title="开头" onClick={() => jump(0)}>
          <SkipBack size={16} />
        </button>
        <input
          type="range"
          aria-label="阅读进度"
          min={0}
          max={book.size}
          value={preview ?? progress}
          onChange={(e) => {
            edit(undefined);
            show(e.target.valueAsNumber);
          }}
          onPointerUp={(e) => jump(e.currentTarget.valueAsNumber)}
          onPointerCancel={() => show(undefined)}
          onKeyUp={(e) => jump(e.currentTarget.valueAsNumber)}
        />
        <button aria-label="末尾" title="末尾" onClick={() => jump(book.size)}>
          <SkipForward size={16} />
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = seek(input ?? "", book.size);
            if (target !== null) jump(target);
          }}
        >
          <input
            aria-label="进度百分比"
            type="number"
            min="0"
            max="100"
            step="any"
            required
            value={
              input ??
              Number((((preview ?? progress) * 100) / book.size).toFixed(1))
            }
            onChange={(e) => edit(e.target.value)}
          />
          %<button disabled={input === undefined}>跳转</button>
        </form>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
