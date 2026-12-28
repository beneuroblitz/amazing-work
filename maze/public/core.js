// Spielregeln ohne Oberfläche: Rundenplan, Wege, Punkte, Rangliste.

export const COUNTDOWN_S = 3;
export const GRACE_S = 1.5;
export const NAME_MAX = 16;

// Runde 1 und 2 sind absichtlich gleich schwer: So ist der Vergleich
// "ohne Merktrick / mit Merktrick" fair.
export const ROUNDS = [
  { n: 5, steps: 9, show: 5, limit: 30, factor: 1 },
  { n: 5, steps: 9, show: 5, limit: 30, factor: 1 },
  { n: 6, steps: 13, show: 6, limit: 40, factor: 1 },
  { n: 6, steps: 17, show: 8, limit: 45, factor: 2 },
];

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export function makeCode(rnd = Math.random) {
  return Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)]).join("");
}

export function cleanCode(text) {
  return String(text || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

export function cleanName(text) {
  return String(text || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

export function isNeighbour(n, a, b) {
  const dx = Math.abs((a % n) - (b % n));
  const dy = Math.abs(Math.floor(a / n) - Math.floor(b / n));
  return dx + dy === 1;
}

// Sprung geradeaus über genau ein Feld: Dort steht eine Mauer.
export function isJump(n, a, b) {
  const dx = Math.abs((a % n) - (b % n));
  const dy = Math.abs(Math.floor(a / n) - Math.floor(b / n));
  return (dx === 2 && dy === 0) || (dx === 0 && dy === 2);
}

// Die Mauern eines Weges ergeben sich aus seinen Sprüngen.
export function wallsOf(n, path) {
  return path.slice(1).flatMap((cell, i) => (isJump(n, path[i], cell) ? [(path[i] + cell) / 2] : []));
}

function neighbours(n, cell) {
  const x = cell % n;
  const list = [];
  if (cell >= n) list.push(cell - n);
  if (x < n - 1) list.push(cell + 1);
  if (cell < n * (n - 1)) list.push(cell + n);
  if (x > 0) list.push(cell - 1);
  return list;
}

function countTurns(n, path) {
  const way = (i) => (path[i] - path[i - 1]) / (isJump(n, path[i - 1], path[i]) ? 2 : 1);
  let turns = 0;
  for (let i = 2; i < path.length; i += 1) {
    if (way(i) !== way(i - 1)) turns += 1;
  }
  return turns;
}

// Welche Schritte Sprünge sind: nie der erste oder letzte, nie zwei hintereinander.
function pickJumps(steps, walls, rnd) {
  const jumps = [];
  while (jumps.length < walls) {
    const i = 2 + Math.floor(rnd() * (steps - 2));
    if (jumps.every((j) => Math.abs(i - j) > 1)) jumps.push(i);
  }
  return jumps;
}

// Zufälliger Weg über steps + 1 Felder, ohne ein Feld doppelt zu betreten.
// walls: So oft springt der Weg über eine Mauer.
export function makePath(n, steps, rnd = Math.random, walls = 0) {
  const minTurns = Math.floor(steps * 0.45);
  for (;;) {
    const path = [Math.floor(rnd() * n * n)];
    const blocked = [];
    const jumps = pickJumps(steps, walls, rnd);
    while (path.length <= steps) {
      const at = path[path.length - 1];
      const open = (c) => !path.includes(c) && !blocked.includes(c);
      const jump = jumps.includes(path.length);
      const free = neighbours(n, at).filter((c) => {
        const far = 2 * c - at;
        return open(c) && (!jump || (far >= 0 && far < n * n && isJump(n, at, far) && open(far)));
      });
      if (!free.length) break;
      const next = free[Math.floor(rnd() * free.length)];
      if (jump) blocked.push(next);
      path.push(jump ? 2 * next - at : next);
    }
    if (path.length === steps + 1 && countTurns(n, path) >= minTurns) return path;
  }
}

function num(value, min, max) {
  const v = Number(value);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
}

// Ergebnis eines Handys: p = richtige Schritte, t = Sekunden, e = Fehler.
export function cleanResult(r, raw) {
  const round = ROUNDS[r];
  if (!round || !raw || typeof raw !== "object") return null;
  const p = Math.floor(num(raw.p, 0, round.steps));
  return { p, t: num(raw.t, 0, round.limit), e: Math.floor(num(raw.e, 0, 99)), done: p === round.steps };
}

export function points(r, raw) {
  const res = cleanResult(r, raw);
  if (!res) return 0;
  const { limit, steps, factor } = ROUNDS[r];
  const value = res.done
    ? Math.max(400, 500 + 500 * (1 - res.t / limit) - 40 * res.e)
    : Math.max(0, (350 * res.p) / steps - 25 * res.e);
  return Math.round(value) * factor;
}

// players: [{ id, name, results: { "0": {p,t,e} } }]
export function ranking(players, lastRound) {
  const rows = players.map((pl) => {
    let total = 0;
    let time = 0;
    for (let r = 0; r <= lastRound; r += 1) {
      total += points(r, pl.results?.[r]);
      time += cleanResult(r, pl.results?.[r])?.t ?? ROUNDS[r].limit;
    }
    return { id: pl.id, name: pl.name, total, time, gained: points(lastRound, pl.results?.[lastRound]) };
  });
  rows.sort((a, b) => b.total - a.total || a.time - b.time || a.name.localeCompare(b.name));
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    row.rank = prev && prev.total === row.total && prev.time === row.time ? prev.rank : i + 1;
  });
  return rows;
}

export function roundStats(players, r) {
  const list = players.map((pl) => cleanResult(r, pl.results?.[r])).filter(Boolean);
  const share = (n) => (list.length ? Math.round((100 * n) / list.length) : 0);
  return {
    played: list.length,
    done: list.filter((x) => x.done).length,
    donePct: share(list.filter((x) => x.done).length),
    flawlessPct: share(list.filter((x) => x.done && x.e === 0).length),
  };
}

// Ergebnis eines Laufs aus den angetippten Feldern: [[Feld, Millisekunden], ...].
// Prüft jeden Schritt; liefert null, wenn die Liste nicht stimmen kann.
export function replay(n, path, taps) {
  if (!Array.isArray(taps) || taps.length > 2000) return null;
  const jumps = wallsOf(n, path).length > 0;
  let p = 0;
  let e = 0;
  let last = 0;
  const misses = [];
  for (const tap of taps) {
    if (!Array.isArray(tap) || !Number.isInteger(tap[0]) || !Number.isFinite(tap[1]) || tap[1] < last) return null;
    [, last] = tap;
    if (p === path.length - 1 || tap[0] < 0 || tap[0] >= n * n) return null;
    if (!isNeighbour(n, path[p], tap[0]) && !(jumps && isJump(n, path[p], tap[0]))) return null;
    if (tap[0] === path[p + 1]) p += 1;
    else {
      e += 1;
      if (!misses.includes(p)) misses.push(p);
    }
  }
  return { p, e, misses, ms: last, done: p === path.length - 1 };
}

// Zeit laut Server gilt. Die Angabe des Geräts zählt nur, wenn sie höchstens
// slack darunter liegt: So kostet eine langsame Leitung keine Punkte.
export function fairTime(server, device, slack = 1.5) {
  return Number.isFinite(device) && device >= server - slack && device <= server ? device : server;
}

// Vergleich nur mit Leuten, die beide Runden gespielt haben.
export function compareTrick(players) {
  const both = players.filter((pl) => cleanResult(0, pl.results?.[0]) && cleanResult(1, pl.results?.[1]));
  return { n: both.length, before: roundStats(both, 0).flawlessPct, after: roundStats(both, 1).flawlessPct };
}

// Ablauf der Show: was nach welcher Ansicht kommt.
export function nextStep(phase, r) {
  if (phase === "lobby") return { phase: "round", r: 0 };
  if (phase === "round") return { phase: r === ROUNDS.length - 1 ? "final" : "results", r };
  if (phase === "results" && r === 0) return { phase: "tip", r: 0 };
  if (phase === "results" || phase === "tip") return { phase: "round", r: r + 1 };
  return null;
}
