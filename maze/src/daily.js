import { DurableObject } from "cloudflare:workers";
import { fairTime, makePath, replay } from "../public/core.js";
import { addDays, dayInfo, scoreMs } from "../public/daily-core.js";
import { random, safeName, token } from "./util.js";

const KEEP_DAYS = 30;
const TOP = 20;
const MIN_STEP_MS = 40;

// Ein Rätseltag mit seiner Rangliste.
export class Daily extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, started INTEGER, looks INTEGER DEFAULT 0, score INTEGER, ms INTEGER, e INTEGER, name TEXT, country TEXT)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS byScore ON runs (score)");
  }

  async puzzle(key) {
    let path = await this.ctx.storage.get("path");
    const info = dayInfo(key);
    if (!path) {
      path = makePath(info.n, info.steps, random, info.walls);
      await this.ctx.storage.put("path", path);
      await this.ctx.storage.setAlarm(Date.parse(`${addDays(key, KEEP_DAYS + 1)}T00:00:00Z`));
    }
    return { ...info, path };
  }

  async start(key) {
    const puzzle = await this.puzzle(key);
    const id = token();
    this.sql.exec("INSERT INTO runs (id, started) VALUES (?, ?)", id, Date.now());
    return { id, ...puzzle };
  }

  row(id) {
    return typeof id === "string" ? this.sql.exec("SELECT * FROM runs WHERE id = ?", id).toArray()[0] : undefined;
  }

  async again(key, id) {
    const row = this.row(id);
    if (!row || row.score !== null) return null;
    this.sql.exec("UPDATE runs SET looks = looks + 1 WHERE id = ?", id);
    return { id, looks: row.looks + 1, ...(await this.puzzle(key)) };
  }

  async finish(key, id, taps) {
    const row = this.row(id);
    if (!row) return null;
    if (row.score === null) {
      const { n, path, show } = await this.puzzle(key);
      const run = replay(n, path, taps);
      if (!run?.done || run.ms < (path.length - 1) * MIN_STEP_MS) return null;
      // Gemessen wird ab dem Start auf dem Server, abzüglich der Zeit zum Merken.
      const server = Math.max(0, Date.now() - row.started - (1 + row.looks) * show * 1000);
      // Eine schnellere Uhr im Gerät hilft nicht: Unter die Serverzeit geht es nur um 2 Sekunden.
      const ms = Math.round(fairTime(Math.max(server, run.ms), run.ms, 2000));
      row.score = scoreMs({ ms, e: run.e, looks: row.looks });
      row.ms = ms;
      row.e = run.e;
      this.sql.exec("UPDATE runs SET score = ?, ms = ?, e = ? WHERE id = ?", row.score, ms, run.e, id);
    }
    return { ms: row.ms, e: row.e, looks: row.looks, score: row.score, ...this.place(row.score) };
  }

  place(score) {
    const { total, better } = this.sql.exec("SELECT COUNT(*) AS total, SUM(score < ?) AS better FROM runs WHERE score IS NOT NULL", score).one();
    return { rank: (better || 0) + 1, total };
  }

  async sign(id, rawName, rawCountry) {
    const row = this.row(id);
    if (!row || row.score === null) return "unknown";
    const name = safeName(rawName);
    if (!name) return "name";
    const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : null;
    this.sql.exec("UPDATE runs SET name = ?, country = ? WHERE id = ?", name, country, id);
    return "ok";
  }

  async unsign(id) {
    this.sql.exec("UPDATE runs SET name = NULL, country = NULL WHERE id = ?", String(id));
  }

  async board(id, admin = false) {
    const rows = this.sql.exec("SELECT rowid AS no, id, name, country, score, ms, e, looks FROM runs WHERE name IS NOT NULL AND score IS NOT NULL ORDER BY score, started LIMIT ?", admin ? 500 : TOP).toArray();
    const top = rows.map(({ no, id: rowId, ...x }) => ({ ...x, ...this.place(x.score), me: Boolean(id) && rowId === id, ...(admin ? { no } : {}) }));
    const mine = this.row(id);
    return {
      top,
      mine: mine && mine.score !== null ? { score: mine.score, name: mine.name, country: mine.country, ...this.place(mine.score) } : null,
      total: this.sql.exec("SELECT COUNT(*) AS c FROM runs WHERE score IS NOT NULL").one().c,
    };
  }

  async clearName(no) {
    this.sql.exec("UPDATE runs SET name = NULL, country = NULL WHERE rowid = ?", Number(no));
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
