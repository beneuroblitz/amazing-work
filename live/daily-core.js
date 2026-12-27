// Regeln des täglichen Rätsels: Datum bestimmt den Weg, für alle gleich.
import { makePath } from "./core.js";

const FIRST_DAY = "2026-12-28"; // Nr. 1, ein Montag

// Index 0 = Montag. n: Feldgröße, steps: Schritte, show: Sekunden zum Merken.
export const WEEK = [
  { n: 5, steps: 8, show: 5 },
  { n: 5, steps: 9, show: 5 },
  { n: 5, steps: 11, show: 6 },
  { n: 6, steps: 13, show: 6 },
  { n: 6, steps: 15, show: 7 },
  { n: 6, steps: 17, show: 8 },
  { n: 7, steps: 20, show: 9 },
];

// Kalendertag am Ort des Spielers, unabhängig von der Uhrzeit.
export function dayKey(date = new Date()) {
  const two = (v) => String(v).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

const dayNumber = (key) => Math.round(Date.parse(`${key}T00:00:00Z`) / 86400e3);
export const addDays = (key, days) => new Date((dayNumber(key) + days) * 86400e3).toISOString().slice(0, 10);
export const weekday = (key) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;

// Fester Zufall (mulberry32): gleiche Zahl, gleicher Weg, in jedem Browser.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function puzzle(key) {
  const day = weekday(key);
  const { n, steps, show } = WEEK[day];
  return { key, day, n, steps, show, no: dayNumber(key) - dayNumber(FIRST_DAY) + 1, path: makePath(n, steps, seeded(dayNumber(key) * 7919)) };
}

// Tage in Folge bis heute. Ist heute noch offen, zählt die Serie bis gestern.
export function streak(done, today) {
  let key = done[today] ? today : addDays(today, -1);
  let count = 0;
  while (done[key]) {
    count += 1;
    key = addDays(key, -1);
  }
  return count;
}

// Montag bis Sonntag der Woche, in der key liegt.
export const weekOf = (key) => WEEK.map((_x, i) => addDays(key, i - weekday(key)));

// Ein Feld je Schritt, ohne den Weg zu verraten: gelb auf Anhieb, schwarz mit Fehler.
export function shareGrid(misses, steps) {
  let grid = "";
  for (let i = 0; i < steps; i += 1) grid += misses.includes(i) ? "⬛" : "🟨";
  return `${grid}💡`;
}
