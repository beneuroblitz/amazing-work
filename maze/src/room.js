import { DurableObject } from "cloudflare:workers";
import {
  COUNTDOWN_S, GRACE_S, ROUNDS, cleanName, fairTime, isNeighbour, makePath, nextStep, ranking,
} from "../public/core.js";
import { random, safeName, same, token } from "./util.js";

const ROOM_MS = 12 * 3600e3;
const MAX_PLAYERS = 600;
const MAX_STEPS = 400;

// Ein Spielraum. Der Raum führt Uhr, Wege und Punkte; Geräte melden nur angetippte Felder.
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    this.players = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get("room")) || null;
      // Falsch getippte Codes sollen keinen Speicher anlegen.
      if (!this.room) return;
      for (const row of ctx.storage.sql.exec("SELECT * FROM players")) {
        this.players.set(row.id, { ...row, removed: Boolean(row.removed), results: JSON.parse(row.results), run: row.run ? JSON.parse(row.run) : null });
      }
      // Läufe, die beim Einschlafen des Objekts unterwegs waren, hängen an den Verbindungen.
      for (const ws of ctx.getWebSockets()) {
        const { id, run } = ws.deserializeAttachment() || {};
        const player = this.players.get(id);
        if (player && run) player.run = run;
      }
    });
  }

  async open(lang) {
    if (this.room) return null;
    const hostKey = token();
    this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key TEXT, name TEXT, removed INTEGER DEFAULT 0, results TEXT DEFAULT '{}', run TEXT)");
    this.room = { hostKey, lang, phase: "lobby", r: 0, path: [], darkAt: 0, endAt: 0, expires: Date.now() + ROOM_MS };
    await this.saveRoom();
    return hostKey;
  }

  async saveRoom() {
    await this.ctx.storage.put("room", this.room);
    const next = this.room.phase === "round" ? Math.min(this.room.endAt, this.room.expires) : this.room.expires;
    await this.ctx.storage.setAlarm(next);
  }

  savePlayer(p) {
    this.ctx.storage.sql.exec(
      "INSERT INTO players (id, key, name, removed, results, run) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, removed = excluded.removed, results = excluded.results, run = excluded.run",
      p.id, p.key, p.name, p.removed ? 1 : 0, JSON.stringify(p.results), p.run ? JSON.stringify(p.run) : null
    );
  }

  async fetch() {
    if (!this.room) return new Response("no room", { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  exists() {
    return Boolean(this.room);
  }

  send(ws, message) {
    try { ws.send(JSON.stringify(message)); } catch (_err) { /* Verbindung ist schon weg */ }
  }

  // Tags lassen sich nach accept nicht setzen, daher steht die Rolle im Anhang.
  sockets(role) {
    return this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.role === role);
  }

  active() {
    return [...this.players.values()].filter((p) => !p.removed);
  }

  view(p) {
    return { id: p.id, name: p.name, results: p.results };
  }

  publicRoom() {
    const { lang, phase, r, path, darkAt } = this.room;
    return { lang, phase, r, path, inMs: phase === "round" ? darkAt - Date.now() : 0 };
  }

  tellHosts(message) {
    for (const ws of this.sockets("host")) this.send(ws, message);
  }

  tellPlayers() {
    const room = this.publicRoom();
    const scored = room.phase === "results" || room.phase === "final";
    const rows = scored ? new Map(ranking(this.active(), room.r).map((x) => [x.id, x])) : null;
    for (const ws of this.sockets("player")) {
      const mine = rows?.get(ws.deserializeAttachment().id);
      this.send(ws, { type: "room", room: { ...room, mine: mine ? [mine.rank, mine.total, rows.size] : null } });
    }
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 2000) { ws.close(1009, "size"); return; }
    let m;
    try { m = JSON.parse(data); } catch (_err) { ws.close(1003, "json"); return; }
    if (!m || typeof m !== "object") return;
    const who = ws.deserializeAttachment();
    if (!this.room) { this.send(ws, { type: "gone" }); return; }
    if (!who) {
      if (m.type === "host") await this.helloHost(ws, m);
      else if (m.type === "join") this.join(ws, m);
      else ws.close(1008, "hello");
    } else if (who.role === "host") await this.fromHost(m);
    else if (m.type === "step") await this.step(ws, who, m);
    else if (m.type === "join") this.join(ws, m);
  }

  async helloHost(ws, m) {
    if (!(await same(m.key ?? "", this.room.hostKey))) { this.send(ws, { type: "denied" }); ws.close(1008, "key"); return; }
    ws.serializeAttachment({ role: "host" });
    this.send(ws, { type: "host", room: this.publicRoom(), players: this.active().map((p) => this.view(p)) });
  }

  join(ws, m) {
    const name = safeName(cleanName(m.name));
    if (!name) { this.send(ws, { type: "problem", id: "needName" }); return; }
    const old = typeof m.id === "string" ? this.players.get(m.id) : null;
    const known = old && old.key === m.key ? old : null;
    if (known?.removed && known.name === name) { this.send(ws, { type: "problem", id: "removed" }); return; }
    if (!known && this.players.size >= MAX_PLAYERS) { this.send(ws, { type: "problem", id: "full" }); return; }
    const player = known || { id: token(), key: token(), name, removed: false, results: {}, run: null };
    const changed = !known || known.name !== name || known.removed;
    player.name = name;
    player.removed = false;
    this.players.set(player.id, player);
    if (changed) this.savePlayer(player);
    for (const other of this.sockets("player")) {
      if (other !== ws && other.deserializeAttachment().id === player.id) other.close(4000, "replaced");
    }
    ws.serializeAttachment({ role: "player", id: player.id, run: player.run });
    const { r } = this.room;
    const run = player.run?.r === r ? { p: player.run.p, e: player.run.e } : null;
    this.send(ws, { type: "joined", id: player.id, key: player.key, played: Object.keys(player.results).map(Number), run });
    const rows = this.room.phase === "results" || this.room.phase === "final" ? ranking(this.active(), r) : [];
    const mine = rows.find((x) => x.id === player.id);
    this.send(ws, { type: "room", room: { ...this.publicRoom(), mine: mine ? [mine.rank, mine.total, rows.length] : null } });
    if (changed) this.tellHosts({ type: "player", player: this.view(player) });
  }

  async fromHost(m) {
    if (m.type === "next") {
      // Doppelklick oder zweites Fenster: nur weiter, wenn beide dieselbe Ansicht meinen.
      if (m.phase === this.room.phase && m.r === this.room.r) await this.advance();
    } else if (m.type === "lang" && ["de", "fr", "en"].includes(m.lang)) {
      this.room.lang = m.lang;
      await this.saveRoom();
    } else if (m.type === "remove") {
      const player = this.players.get(m.id);
      if (!player) return;
      player.removed = true;
      this.savePlayer(player);
      for (const ws of this.sockets("player")) {
        if (ws.deserializeAttachment().id === player.id) this.send(ws, { type: "problem", id: "removed" });
      }
      this.tellHosts({ type: "gonePlayer", id: player.id });
    } else if (m.type === "finish") await this.destroy();
  }

  async advance() {
    const step = nextStep(this.room.phase, this.room.r);
    if (!step) return;
    if (step.phase === "round") {
      if (!this.active().length) return;
      const { n, steps, show, limit } = ROUNDS[step.r];
      step.path = makePath(n, steps, random);
      step.darkAt = Date.now() + (COUNTDOWN_S + show) * 1000;
      step.endAt = step.darkAt + (limit + GRACE_S) * 1000;
      for (const p of this.players.values()) p.run = null;
    } else if (this.room.phase === "round") this.closeRound();
    Object.assign(this.room, step);
    await this.saveRoom();
    this.tellHosts({ type: "room", room: this.publicRoom() });
    this.tellPlayers();
  }

  // Wer noch unterwegs ist, bekommt Punkte für die geschafften Schritte.
  closeRound() {
    const { r } = this.room;
    for (const p of this.active()) {
      if (p.results[r] || p.run?.r !== r) continue;
      p.results[r] = { p: p.run.p, t: ROUNDS[r].limit, e: p.run.e };
      p.run = null;
      this.savePlayer(p);
      this.tellHosts({ type: "player", player: this.view(p) });
    }
  }

  async step(ws, who, m) {
    const player = this.players.get(who.id);
    const { phase, r, path, darkAt } = this.room;
    if (!player || player.removed || phase !== "round" || m.r !== r || player.results[r]) return;
    const { n, steps, limit } = ROUNDS[r];
    const now = (Date.now() - darkAt) / 1000;
    if (now < 0 || now > limit + GRACE_S) return;
    const run = player.run?.r === r ? player.run : { r, p: 0, e: 0, count: 0 };
    player.run = run;
    run.count += 1;
    const at = path[run.p];
    if (run.count > MAX_STEPS || !Number.isInteger(m.cell) || m.cell < 0 || m.cell >= n * n || !isNeighbour(n, at, m.cell)) return;
    if (path.slice(0, run.p + 1).includes(m.cell)) return;
    if (m.cell === path[run.p + 1]) run.p += 1;
    else run.e += 1;
    if (run.p === steps) {
      const t = Math.round(Math.min(limit, fairTime(now, Number(m.t))) * 100) / 100;
      player.results[r] = { p: run.p, t, e: run.e };
      player.run = null;
      this.savePlayer(player);
      this.send(ws, { type: "result", r, result: player.results[r] });
      this.tellHosts({ type: "player", player: this.view(player) });
      // Fertig sind alle, die verbunden sind: Ein ausgeschaltetes Handy hält niemanden auf.
      const online = new Set(this.sockets("player").map((s) => s.deserializeAttachment().id));
      if (this.active().every((p) => p.results[r] || !online.has(p.id))) {
        this.room.endAt = Math.min(this.room.endAt, Date.now() + GRACE_S * 1000);
        await this.saveRoom();
      }
    }
    ws.serializeAttachment({ ...who, run: player.run });
  }

  async webSocketClose(ws) {
    const who = ws.deserializeAttachment();
    const player = who?.role === "player" ? this.players.get(who.id) : null;
    if (player?.run) this.savePlayer(player);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    if (!this.room) return;
    if (Date.now() >= this.room.expires - 50) await this.destroy();
    else if (this.room.phase === "round" && Date.now() >= this.room.endAt - 50) await this.advance();
    else await this.saveRoom();
  }

  async destroy() {
    for (const ws of this.ctx.getWebSockets()) {
      this.send(ws, { type: "gone" });
      try { ws.close(1000, "gone"); } catch (_err) { /* schon zu */ }
    }
    this.room = null;
    this.players.clear();
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
