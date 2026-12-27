import test from "node:test";
import assert from "node:assert/strict";
import { WEEK, addDays, dayKey, puzzle, shareGrid, streak, weekOf, weekday } from "../daily-core.js";
import { DAILY } from "../daily-i18n.js";
import { isNeighbour } from "../core.js";

test("Ein Datum ergibt immer denselben Weg", () => {
  // Fester Wert: Ändert er sich, bekämen Spieler nach einem Update ein anderes Rätsel.
  assert.deepEqual(puzzle("2026-12-28"), puzzle("2026-12-28"));
  assert.deepEqual(puzzle("2026-12-28").path, [15,10,5,6,7,12,13,8,3]);
});

test("Ein Jahr: gültige Wege, passende Schwierigkeit, keine direkten Wiederholungen", () => {
  let key = "2026-12-28";
  let last = "";
  for (let i = 0; i < 366; i += 1) {
    const p = puzzle(key);
    assert.equal(p.no, i + 1);
    assert.equal(p.path.length, WEEK[p.day].steps + 1);
    assert.equal(new Set(p.path).size, p.path.length);
    for (let k = 1; k < p.path.length; k += 1) assert.ok(isNeighbour(p.n, p.path[k - 1], p.path[k]));
    assert.notEqual(p.path.join(), last);
    last = p.path.join();
    key = addDays(key, 1);
  }
});

test("Die Woche wird von Montag bis Sonntag länger", () => {
  for (let i = 1; i < 7; i += 1) assert.ok(WEEK[i].steps > WEEK[i - 1].steps);
  assert.equal(weekday("2026-12-28"), 0);
  assert.equal(weekday("2027-01-03"), 6);
  assert.deepEqual(weekOf("2027-01-01")[0], "2026-12-28");
});

test("Tag folgt dem Kalender vor Ort, auch bei Zeitumstellung und Jahreswechsel", () => {
  assert.equal(dayKey(new Date(2027, 0, 1, 0, 1)), "2027-01-01");
  assert.equal(addDays("2027-03-27", 2), "2027-03-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("Serie", () => {
  const d = { "2027-01-01": 1, "2027-01-02": 1, "2026-12-30": 1 };
  assert.equal(streak(d, "2027-01-02"), 2);
  assert.equal(streak(d, "2027-01-03"), 2);
  assert.equal(streak(d, "2027-01-04"), 0);
});

test("Teilen verrät nur, wo Fehler waren", () => assert.equal(shareGrid([1], 3), "🟨⬛🟨💡"));

test("Alle Sprachen vollständig", () => {
  for (const lang of ["fr", "en"]) {
    assert.deepEqual(Object.keys(DAILY[lang]).sort(), Object.keys(DAILY.de).sort());
    for (const id of ["tips", "days", "short", "level"]) assert.equal(DAILY[lang][id].length, 7);
  }
});
