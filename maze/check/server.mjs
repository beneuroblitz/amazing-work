// Prüft einen laufenden lokalen Testserver (npm run dev), auch mit Schummelversuchen.
// Aufruf: HOST_PIN=... node check/server.mjs [Zahl der Handys]
import assert from "node:assert/strict";
import { ROUNDS } from "../public/core.js";
import { addDays, dayKey } from "../public/daily-core.js";

const BASE = "http://127.0.0.1:8787";
const PIN = process.env.HOST_PIN;
const PHONES = Number(process.argv[2]) || 20;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function post(path, data, origin = BASE) {
  const r = await fetch(`${BASE}/api/${path}`, { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify(data) });
  return { status: r.status, ...(await r.json()) };
}

function socket(code, origin = BASE) {
  const ws = new WebSocket(`${BASE.replace("http", "ws")}/api/rooms/${code}/ws`, { headers: { origin } });
  const log = [];
  ws.onmessage = (e) => log.push({ at: performance.now(), ...JSON.parse(e.data) });
  return {
    ws, log,
    opened: new Promise((resolve) => { ws.onopen = () => resolve(true); ws.onerror = () => resolve(false); }),
    send: (m) => ws.send(JSON.stringify(m)),
    async wait(test, ms = 15000) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const hit = log.find(test);
        if (hit) return hit;
        await sleep(20);
      }
      throw new Error("Zeit abgelaufen");
    },
  };
}

const wrongField = (n, path) => [path[0] - n, path[0] + n, path[0] % n ? path[0] - 1 : -1, path[0] % n < n - 1 ? path[0] + 1 : -1]
  .find((x) => x >= 0 && x < n * n && !path.includes(x));

async function daily() {
  const p = await post("daily/start", {});
  const { key, id, path } = p;
  const taps = (total) => path.slice(1).map((c, i) => [c, Math.round(((i + 1) * total) / (path.length - 1))]);
  assert.equal((await post("daily/finish", { key, id, taps: taps(100) })).status, 409, "übermenschlich schnell");
  assert.equal((await post("daily/finish", { key, id, taps: [[path.at(-1), 5000]] })).status, 409, "direkt ins Ziel gesprungen");
  assert.equal((await post("daily/finish", { key, id, taps: taps(5000).slice(0, -1) })).status, 409, "nicht angekommen");
  assert.equal((await post("daily/finish", { key, id: "erfunden", taps: taps(5000) })).status, 409, "erfundene Kennung");
  assert.equal((await post("daily/sign", { key, id, name: "Eva" })).status, 409, "Name ohne Ergebnis");
  assert.equal((await post("daily/start", { key: addDays(dayKey(), 1) })).status, 400, "Rätsel von morgen");
  const again = await post("daily/again", { key, id });
  assert.equal(again.looks, 1);
  assert.deepEqual(again.path, path);
  await sleep(200);
  const done = await post("daily/finish", { key, id, taps: taps(4000) });
  assert.equal(done.score, 14000, "4 s plus ein Blick");
  assert.equal((await post("daily/finish", { key, id, taps: taps(2000) })).score, 14000, "zweites Einreichen ändert nichts");
  assert.equal((await post("daily/again", { key, id })).status, 409, "Blick nach dem Ziel");
  assert.equal((await post("daily/sign", { key, id, name: "www.werbung.de" })).status, 422);
  const signed = await post("daily/sign", { key, id, name: "<b>Eva</b>", country: "BE" });
  assert.equal(signed.mine.name, "<b>Eva</b>");
  assert.ok(!JSON.stringify(signed).includes(id), "Kennung bleibt geheim");
  const other = await post("daily/board", { key });
  assert.equal(other.mine, null);
  // Wer viel länger braucht, als das Gerät behauptet, bekommt die Serverzeit.
  const slow = await post("daily/start", {});
  await sleep(slow.show * 1000 + 7000);
  const cheat = await post("daily/finish", { key, id: slow.id, taps: taps(1500) });
  assert.ok(cheat.ms > 6500, `gefälschte Zeit wird ersetzt (${cheat.ms})`);
  assert.equal((await post("daily/admin", { key, pin: "falsch" })).status, 403);
  const admin = await post("daily/admin", { key, pin: PIN });
  const no = admin.top.find((x) => x.name === "<b>Eva</b>").no;
  assert.ok(!(await post("daily/admin", { key, pin: PIN, remove: no })).top.some((x) => x.no === no));
  assert.equal((await post("daily/start", {}, "https://example.com")).status, 403, "fremde Website");
  console.log("Tagesrätsel ok");
}

async function live() {
  assert.equal((await post("rooms", { pin: "" })).status, 403);
  const { code, key } = await post("rooms", { pin: PIN, lang: "de" });
  assert.equal(await socket(code, "https://example.com").opened, false, "fremde Website");
  assert.equal(await socket("QQQQ").opened, false, "Raum gibt es nicht");
  const fake = socket(code);
  await fake.opened;
  fake.send({ type: "host", key: "geraten" });
  await fake.wait((m) => m.type === "denied");
  const host = socket(code);
  await host.opened;
  host.send({ type: "host", key });
  await host.wait((m) => m.type === "host");

  const start = performance.now();
  const phones = await Promise.all(Array.from({ length: PHONES }, async (_x, i) => {
    const s = socket(code);
    assert.ok(await s.opened);
    s.send({ type: "join", name: `Gast ${i}` });
    s.me = await s.wait((m) => m.type === "joined");
    return s;
  }));
  console.log(`${PHONES} Handys verbunden in ${Math.round(performance.now() - start)} ms`);
  phones[0].send({ type: "next", phase: "lobby", r: 0 });
  phones[0].send({ type: "finish" });
  await sleep(300);
  assert.ok(!phones[1].log.some((m) => m.room?.phase === "round"), "Handy darf nicht steuern");

  const sent = performance.now();
  host.send({ type: "next", phase: "lobby", r: 0 });
  host.send({ type: "next", phase: "lobby", r: 0 });
  const rounds = await Promise.all(phones.map((s) => s.wait((m) => m.room?.phase === "round")));
  console.log(`Rundenstart überall nach ${Math.round(Math.max(...rounds.map((m) => m.at)) - sent)} ms`);
  const { path, r, inMs } = rounds[0].room;
  const walk = (s, t) => path.slice(1).forEach((cell, i) => s.send({ type: "step", r, cell, t: t * (i + 1) / path.length }));
  walk(phones[0], 0.1);
  await sleep(300);
  assert.ok(!phones[0].log.some((m) => m.type === "result"), "Tippen vor dem Start zählt nicht");
  await sleep(inMs + 3500 - (performance.now() - rounds[0].at));
  // Falsches Feld, dann Sprung ins Ziel, dann richtig mit gefälschter Zeit.
  const wrong = wrongField(ROUNDS[r].n, path);
  if (wrong !== undefined) phones[0].send({ type: "step", r, cell: wrong, t: 0.1 });
  phones[0].send({ type: "step", r, cell: path.at(-1), t: 0.1 });
  walk(phones[0], 0.1);
  const { result } = await phones[0].wait((m) => m.type === "result");
  assert.ok(result.t > 3, `gefälschte Zeit wird ersetzt (${result.t})`);
  assert.equal(result.e, wrong === undefined ? 0 : 1);
  phones.slice(1).forEach((s) => walk(s, 3));
  await Promise.all(phones.map((s) => s.wait((m) => m.type === "result")));
  const end = await Promise.all(phones.map((s) => s.wait((m) => m.room?.phase === "results")));
  assert.ok(end.every((m) => m.room.mine[2] === PHONES), "alle haben einen Platz");
  assert.equal(host.log.filter((m) => m.room?.phase === "round").length, 1, "Doppelklick startet nur eine Runde");
  // Wieder verbinden mit fremder Kennung, aber ohne deren Schlüssel, ergibt einen neuen Gast.
  const thief = socket(code);
  await thief.opened;
  thief.send({ type: "join", id: phones[1].me.id, key: "geraten", name: "Dieb" });
  assert.notEqual((await thief.wait((m) => m.type === "joined")).id, phones[1].me.id);
  host.send({ type: "finish" });
  await phones[1].wait((m) => m.type === "gone");
  assert.deepEqual(await (await fetch(`${BASE}/api/rooms/${code}`)).json(), { open: false });
  console.log("Live-Spiel ok");
}

await Promise.all([daily(), live()]);
let status;
for (let i = 0; i < 10; i += 1) ({ status } = await post("rooms", { pin: `x${i}` }));
assert.equal(status, 429, "PIN-Raten wird gebremst");
console.log("PIN-Bremse ok");
process.exit(0);
