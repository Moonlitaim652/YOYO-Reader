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
export interface API {
  list(): Promise<{ books: Book[]; font: number }>;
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
