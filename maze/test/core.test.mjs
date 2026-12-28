import test from "node:test";
import assert from "node:assert/strict";
import { ROUNDS, cleanName, compareTrick, fairTime, isJump, isNeighbour, makeCode, makePath, nextStep, points, ranking, replay, wallsOf } from "../public/core.js";
import { WEEK } from "../public/daily-core.js";
import { dictionaries } from "../public/i18n.js";
import { createRun } from "../public/board.js";

test("Wege sind zusammenhängend und ohne doppelte Felder", () => {
  for (const { n, steps } of ROUNDS) {
    for (let i = 0; i < 300; i += 1) {
      const path = makePath(n, steps);
      assert.equal(path.length, steps + 1);
      assert.equal(new Set(path).size, path.length);
      for (let k = 1; k < path.length; k += 1) assert.ok(isNeighbour(n, path[k - 1], path[k]));
    }
  }
});

test("Runde 1 und 2 sind gleich schwer", () => assert.deepEqual(ROUNDS[0], ROUNDS[1]));

test("Punkte: schnell schlägt langsam, fehlerfrei schlägt fehlerhaft, Ziel schlägt Abbruch", () => {
  assert.ok(points(0, { p: 9, t: 5, e: 0 }) > points(0, { p: 9, t: 15, e: 0 }));
  assert.ok(points(0, { p: 9, t: 5, e: 0 }) > points(0, { p: 9, t: 5, e: 2 }));
  assert.ok(points(0, { p: 9, t: 30, e: 50 }) > points(0, { p: 8, t: 30, e: 0 }));
  assert.equal(points(3, { p: 17, t: 0, e: 0 }), 2000);
});

test("Unsinnige Werte vom Handy schaden nicht", () => {
  assert.equal(points(0, null), 0);
  assert.equal(points(0, "x"), 0);
  assert.ok(points(0, { p: 1e9, t: -5, e: -3 }) <= 1000);
  assert.equal(points(0, { p: NaN, t: "a", e: {} }), 0);
});

test("Rangliste sortiert und teilt gleiche Plätze", () => {
  const res = { 0: { p: 9, t: 6, e: 0 } };
  const rows = ranking([{ id: "a", name: "A", results: {} }, { id: "b", name: "B", results: res }, { id: "c", name: "C", results: res }], 0);
  assert.deepEqual(rows.map((x) => [x.id, x.rank]), [["b", 1], ["c", 1], ["a", 3]]);
});

test("Vergleich zählt nur, wer beide Runden gespielt hat", () => {
  const good = { p: 9, t: 6, e: 0 };
  const bad = { p: 9, t: 6, e: 1 };
  const cmp = compareTrick([{ results: { 0: bad, 1: good } }, { results: { 1: good } }, { results: { 0: good, 1: good } }]);
  assert.deepEqual(cmp, { n: 2, before: 50, after: 100 });
});

test("Ablauf führt von der Lobby bis zum Finale", () => {
  let step = { phase: "lobby", r: 0 };
  const seen = [];
  while (step) { seen.push(`${step.phase}${step.r}`); step = nextStep(step.phase, step.r); }
  assert.deepEqual(seen, ["lobby0", "round0", "results0", "tip0", "round1", "results1", "round2", "results2", "round3", "final3"]);
});

test("Lauf: richtig, falsch, nicht benachbart", () => {
  const run = createRun(5, [0, 1, 6]);
  assert.equal(run.step(24), null);
  assert.equal(run.step(5), "wrong");
  assert.equal(run.step(1), "ok");
  assert.equal(run.step(0), null);
  assert.equal(run.step(6), "ok");
  assert.ok(run.done());
  assert.equal(run.e, 1);
});

test("Alle Sprachen haben dieselben Texte und Platzhalter", () => {
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const lang of ["fr", "en"]) {
    assert.deepEqual(Object.keys(dictionaries[lang]).sort(), Object.keys(dictionaries.de).sort());
    for (const [k, v] of Object.entries(dictionaries.de)) assert.equal(holes(dictionaries[lang][k]), holes(v), `${lang}.${k}`);
  }
});

test("Namen und Codes", () => {
  assert.equal(cleanName("  A   B  "), "A B");
  assert.match(makeCode(), /^[A-Z]{4}$/);
});

test("Nachspielen prüft jeden Schritt", () => {
  const path = [0, 1, 6];
  assert.deepEqual(replay(5, path, [[5, 100], [1, 200], [6, 300]]), { p: 2, e: 1, misses: [0], ms: 300, done: true });
  assert.equal(replay(5, path, [[6, 100]]), null, "Sprung");
  assert.equal(replay(5, path, [[1, 200], [6, 100]]), null, "Zeit läuft rückwärts");
  assert.equal(replay(5, path, [[1, 1], [6, 2], [7, 3]]), null, "weiter nach dem Ziel");
  assert.equal(replay(5, path, "x"), null);
});

test("Zeit: Gerät darf nur wenig unter dem Server liegen", () => {
  assert.equal(fairTime(10, 9), 9);
  assert.equal(fairTime(10, 2), 10);
  assert.equal(fairTime(10, 12), 10);
  assert.equal(fairTime(10, NaN), 10);
});

test("Weg mit Mauern: genau so viele Sprünge, keine Mauer wird betreten", () => {
  for (const { n, steps, walls } of WEEK) {
    for (let i = 0; i < 40; i += 1) {
      const path = makePath(n, steps, Math.random, walls);
      const blocked = wallsOf(n, path);
      assert.equal(path.length, steps + 1);
      assert.equal(new Set([...path, ...blocked]).size, path.length + walls);
      assert.ok(path.slice(1).every((c, k) => isNeighbour(n, path[k], c) || isJump(n, path[k], c)));
    }
  }
});

test("Sprung zählt nur auf Wegen mit Mauern", () => {
  const walls = [0, 1, 3, 4];
  assert.deepEqual(replay(5, walls, [[1, 1], [2, 2], [3, 3], [4, 4]]), { p: 3, e: 1, misses: [1], ms: 4, done: true });
  assert.equal(replay(5, [0, 1, 2], [[2, 1]]), null);
  assert.equal(replay(5, [4, 3, 1], [[3, 1], [5, 2]]), null, "nicht über den Rand");
});
