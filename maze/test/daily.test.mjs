import test from "node:test";
import assert from "node:assert/strict";
import { WEEK, addDays, bestStreak, dayInfo, dayKey, scoreMs, shareGrid, streak, weekOf, weekday } from "../public/daily-core.js";
import { DAILY } from "../public/daily-i18n.js";

test("Nummern zählen ab dem ersten Tag", () => {
  assert.equal(dayInfo("2026-12-27").no, 1);
  assert.equal(dayInfo("2027-12-27").no, 366);
});

test("Der Weg steht nicht im öffentlichen Code", async () => {
  assert.equal((await import("../public/daily-core.js")).puzzle, undefined);
});

test("Wertung: Fehler und Blicke kosten Zeit", () => assert.equal(scoreMs({ ms: 5000, e: 2, looks: 1 }), 21000));

test("Die Woche wird von Montag bis Sonntag länger", () => {
  for (let i = 1; i < 7; i += 1) assert.ok(WEEK[i].steps > WEEK[i - 1].steps);
  assert.equal(weekday("2026-12-28"), 0);
  assert.equal(weekday("2027-01-03"), 6);
  assert.deepEqual(weekOf("2027-01-01")[0], "2026-12-28");
});

test("Tag wechselt um Mitternacht in Brüssel, auch bei Zeitumstellung und Jahreswechsel", () => {
  assert.equal(dayKey(new Date("2026-12-31T23:01:00Z")), "2027-01-01");
  assert.equal(dayKey(new Date("2026-12-31T22:59:00Z")), "2026-12-31");
  assert.equal(dayKey(new Date("2027-07-01T22:01:00Z")), "2027-07-02");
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

test("Schwieriger ab 29.12.2026, die schon gespeicherten Rätsel bleiben gültig", () => {
  assert.equal(dayInfo("2026-12-28").steps, 8);
  assert.equal(dayInfo("2026-12-27").steps, 20);
  assert.equal(dayInfo("2026-12-29").steps, WEEK[1].steps);
});

test("Längste Serie", () => assert.equal(bestStreak({ "2027-01-01": 1, "2027-01-02": 1, "2027-01-05": 1 }), 2));
