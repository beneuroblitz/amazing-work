// Regeln des täglichen Rätsels, gemeinsam für Browser und Server.
// Den Weg selbst kennt nur der Server: Sonst ließe er sich im Voraus ausrechnen.

export const FIRST_DAY = "2026-12-27";
export const LOOK_PENALTY_MS = 10000;
export const ERROR_PENALTY_MS = 3000;

// Index 0 = Montag. n: Feldgröße, steps: Schritte, show: Sekunden zum Merken.
// walls: Mauern, die übersprungen werden müssen.
export const WEEK = [
  { n: 6, steps: 12, show: 5, walls: 0 },
  { n: 6, steps: 15, show: 6, walls: 0 },
  { n: 6, steps: 18, show: 7, walls: 0 },
  { n: 7, steps: 19, show: 7, walls: 1 },
  { n: 7, steps: 21, show: 8, walls: 1 },
  { n: 7, steps: 24, show: 9, walls: 2 },
  { n: 8, steps: 28, show: 10, walls: 3 },
];

// Übung: leicht, mittel und schwer wie Montag, Donnerstag und Sonntag.
export const PRACTICE = [WEEK[0], WEEK[3], WEEK[6]];

// Die leichtere Fassung der ersten beiden Tage. Ihre Wege sind schon gespeichert.
const HARDER_FROM = "2026-12-29";
const FIRST_WEEK = [
  { n: 5, steps: 8, show: 5 },
  { n: 5, steps: 9, show: 5 },
  { n: 5, steps: 11, show: 6 },
  { n: 6, steps: 13, show: 6 },
  { n: 6, steps: 15, show: 7 },
  { n: 6, steps: 17, show: 8 },
  { n: 7, steps: 20, show: 9 },
];

const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" });

// Weltweit derselbe Tag: Gewechselt wird um Mitternacht in Brüssel.
export const dayKey = (date = new Date()) => parts.format(date);

const dayNumber = (key) => Math.round(Date.parse(`${key}T00:00:00Z`) / 86400e3);
export const addDays = (key, days) => new Date((dayNumber(key) + days) * 86400e3).toISOString().slice(0, 10);
export const weekday = (key) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
export const puzzleNo = (key) => dayNumber(key) - dayNumber(FIRST_DAY) + 1;

export function dayInfo(key) {
  const day = weekday(key);
  return { key, day, no: puzzleNo(key), walls: 0, ...(key < HARDER_FROM ? FIRST_WEEK : WEEK)[day] };
}

// Wertungszeit: Zeit plus Zuschläge für Fehler und erneute Blicke.
export const scoreMs = ({ ms, e, looks }) => Math.round(ms + e * ERROR_PENALTY_MS + looks * LOOK_PENALTY_MS);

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

// Längste Serie unter allen gespeicherten Tagen.
export const bestStreak = (done) => Math.max(0, ...Object.keys(done).map((key) => streak(done, key)));

// Montag bis Sonntag der Woche, in der key liegt.
export const weekOf = (key) => WEEK.map((_x, i) => addDays(key, i - weekday(key)));

// Ein Feld je Schritt, ohne den Weg zu verraten: gelb auf Anhieb, schwarz mit Fehler.
export function shareGrid(misses, steps) {
  let grid = "";
  for (let i = 0; i < steps; i += 1) grid += misses.includes(i) ? "⬛" : "🟨";
  return `${grid}💡`;
}
