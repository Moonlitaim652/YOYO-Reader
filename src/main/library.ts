import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { join, basename, extname } from "node:path";
import { mkdirSync, copyFileSync, readFileSync, rmSync } from "node:fs";
import iconv from "iconv-lite";
import { defaults, valid, type Book, type Prefs } from "../shared";
export function decode(data: Buffer, encoding?: string) {
  let text: string;
  try {
    if (encoding === "gbk") throw Error();
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    encoding = "utf8";
  } catch {
    if (encoding === "utf8") throw Error();
    text = iconv.decode(data, "gbk");
    encoding = "gbk";
    if (text.includes("\uFFFD")) throw Error();
  }
  if (!text.trim() || text.includes("\0")) throw Error();
  return { encoding, text: text.replace(/\r\n?/g, "\n") };
}
export class Library {
  db: DatabaseSync;
  constructor(private root: string) {
    mkdirSync(root, { recursive: true });
    this.db = new DatabaseSync(join(root, "library.db"));
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY,data TEXT)",
    );
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,title TEXT,encoding TEXT,size INTEGER,position INTEGER); CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,font INTEGER); INSERT OR IGNORE INTO settings VALUES(1,20)",
    );
  }
  private file(id: string) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw Error();
    return join(this.root, id + ".txt");
  }
  add(path: string) {
    if (extname(path).toLowerCase() !== ".txt") throw Error();
    const id = randomUUID(),
      file = this.file(id);
    try {
      copyFileSync(path, file);
      const { encoding, text } = decode(readFileSync(file));
      this.db
        .prepare("INSERT INTO books VALUES(?,?,?,?,NULL)")
        .run(id, basename(path), encoding, text.length);
      return id;
    } catch (e) {
      rmSync(file, { force: true });
      throw e;
    }
  }
  configure(p: Prefs) {
    if (!valid(p)) return false;
    this.db.exec("BEGIN");
    try {
      this.db
        .prepare("INSERT OR REPLACE INTO preferences VALUES(1,?)")
        .run(JSON.stringify(p));
      this.db.prepare("UPDATE settings SET font=? WHERE id=1").run(p.font);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return true;
  }
  list() {
    const row = this.db
      .prepare("SELECT data FROM preferences WHERE id=1")
      .get();
    const font = Number(
      this.db.prepare("SELECT font FROM settings").get()?.font,
    );
    const prefs = row ? JSON.parse(String(row.data)) : defaults;
    return {
      books: this.db
        .prepare("SELECT * FROM books ORDER BY rowid DESC")
        .all() as unknown as Book[],
      font,
      prefs: { ...(valid(prefs) ? prefs : defaults), font },
    };
  }
  read(id: string) {
    const book = this.db
      .prepare("SELECT encoding FROM books WHERE id=?")
      .get(id);
    if (!book) throw Error();
    return decode(readFileSync(this.file(id)), String(book.encoding)).text;
  }
  remove(id: string) {
    rmSync(this.file(id), { force: true });
    this.db.prepare("DELETE FROM books WHERE id=?").run(id);
  }
  save(id: string, pos: number, font: number) {
    if (
      !Number.isInteger(pos) ||
      !Number.isInteger(font) ||
      font < 14 ||
      font > 34
    )
      return false;
    if (
      !this.db
        .prepare(
          "UPDATE books SET position=? WHERE id=? AND ? BETWEEN 0 AND size",
        )
        .run(pos, id, pos).changes
    )
      return false;
    this.db.prepare("UPDATE settings SET font=?").run(font);
    return true;
  }
}
