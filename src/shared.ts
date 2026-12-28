export interface Book {
  id: string;
  title: string;
  position: number | null;
  size: number;
  encoding: string;
}
export function percent(pos: number | null, size: number) {
  return pos === null
    ? "未读"
    : (pos === size ? 100 : Math.floor((100 * pos) / size)) + "%";
}
export const themes = [
  ["明亮白", "#ffffff", "#262626"],
  ["羊皮纸", "#f5efd9", "#403929"],
  ["豆沙绿", "#cce8cf", "#2c4030"],
  ["浅灰色", "#e9ecef", "#343a40"],
  ["夜间黑", "#1e1e1e", "#bdbdbd"],
];
export const faces = [
  ["宋体", "SimSun, serif"],
  ["微软雅黑", "Microsoft YaHei, sans-serif"],
  ["楷体", "KaiTi, STKaiti, cursive"],
];
export const defaults = {
  theme: 0,
  face: 0,
  font: 20,
  line: 195,
  gap: 0,
  width: 760,
};
export type Prefs = typeof defaults;
export function valid(p: Prefs) {
  return (
    !!p &&
    Object.keys(defaults).every((k) => Number.isInteger(p[k as keyof Prefs])) &&
    p.theme >= 0 &&
    p.theme < themes.length &&
    p.face >= 0 &&
    p.face < faces.length &&
    p.font >= 14 &&
    p.font <= 34 &&
    p.line >= 130 &&
    p.line <= 260 &&
    p.gap >= 0 &&
    p.gap <= 40 &&
    p.width >= 480 &&
    p.width <= 1080
  );
}
export function seek(value: string, size: number) {
  const n = Number(value);
  return value.trim() && Number.isFinite(n) && n >= 0 && n <= 100
    ? Math.round((n * size) / 100)
    : null;
}
export type Mark = { start: number; end: number; color: number; note: string };
export type Task = {
  mode?: "快速" | "标准" | "详细";
  model?: string;
  id: string;
  kind: "recap" | "word";
  end: number;
  start?: number;
};
export type Preview = {
  token: string;
  mode?: Task["mode"];
  before?: string;
  after?: string;
  text: string;
  model: string;
  kind: Task["kind"];
};
export interface API {
  marks(id: string, change?: Mark | number): Promise<Mark[]>;
  preview(task: Task): Promise<Preview | string>;
  generate(token: string): Promise<{ error?: string; answer?: string }>;
  cancel(): void;
  list(): Promise<{ books: Book[]; font: number; prefs: Prefs }>;
  configure(p: Prefs): boolean;
  select(): Promise<void>;
  read(id: string): Promise<string>;
  remove(id: string): Promise<void>;
  save(id: string, pos: number, font: number): boolean;
}
declare global {
  interface Window {
    library: API;
  }
}
