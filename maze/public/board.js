import { isJump, isNeighbour, wallsOf } from "./core.js";

const NS = "http://www.w3.org/2000/svg";
const U = 100;

const BULB = "M-11 20C-11 9 -26 3 -26 -14A26 26 0 0 1 26 -14C26 3 11 9 11 20Z";
const BOLT = "M5 -31L-13 -9H-2L-6 9L13 -15H2Z";

function svg(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

// Die Glühbirne mit Blitz: Ziel im Spielfeld und Zeichen des Spiels.
function bulb(lit) {
  const g = svg("g", { class: `bulb${lit ? " on" : ""}` });
  const rays = svg("g", { class: "rays" });
  for (const deg of [-90, -45, 0, 45, 90]) rays.append(svg("path", { d: "M0 -48V-56", transform: `translate(0 5) rotate(${deg} 0 -19)` }));
  g.append(rays, svg("path", { d: BULB, class: "glass" }), svg("path", { d: BOLT, class: "bolt" }), svg("path", { d: "M-10 27H10M-6 35H6", class: "base" }));
  return g;
}

export function bulbIcon(lit = true) {
  const root = svg("svg", { viewBox: "-52 -58 104 100", class: "bulb-icon", "aria-hidden": "true" });
  root.append(bulb(lit));
  return root;
}

export function brand() {
  const node = document.createElement("p");
  node.className = "brand";
  const icon = svg("svg", { viewBox: "-15 -33 30 44", "aria-hidden": "true" });
  icon.append(svg("path", { d: BOLT }));
  node.append(icon, "Neuroblitz");
  return node;
}

// Das Spielfeld für Handy und Leinwand. onStep(cell) nur, wenn gespielt werden darf.
export function createBoard(n, { onStep, label = "" } = {}) {
  const root = svg("svg", { viewBox: `-6 -6 ${n * U + 12} ${n * U + 12}`, class: "board", role: "img", "aria-label": label });
  const cells = Array.from({ length: n * n }, (_x, i) => {
    const rect = svg("rect", { x: (i % n) * U + 5, y: Math.floor(i / n) * U + 5, width: U - 10, height: U - 10, rx: 16, class: "cell" });
    root.append(rect);
    return rect;
  });
  const walls = svg("g");
  const lines = svg("g");
  const marks = svg("g");
  root.append(walls, lines, marks);

  const centre = (cell) => [(cell % n) * U + U / 2, Math.floor(cell / n) * U + U / 2];
  // Gerade von Feld zu Feld, im Bogen über Mauern.
  const line = (path) => path.map((c, i) => {
    const [x, y] = centre(c);
    if (i === 0) return `M${x} ${y}`;
    if (!isJump(n, path[i - 1], c)) return `L${x} ${y}`;
    const [px, py] = centre(path[i - 1]);
    return px === x ? `Q${x + U * .8} ${(py + y) / 2} ${x} ${y}` : `Q${(px + x) / 2} ${y - U * .8} ${x} ${y}`;
  }).join("");
  function showWalls(path) {
    for (const cell of wallsOf(n, path)) {
      const [x, y] = [(cell % n) * U, Math.floor(cell / n) * U];
      walls.append(svg("rect", { x: x + 5, y: y + 5, width: U - 10, height: U - 10, rx: 10, class: "wall" }),
        svg("path", { d: `M${x + 5} ${y + 35}h90M${x + 5} ${y + 65}h90M${x + 50} ${y + 5}v30M${x + 28} ${y + 35}v30M${x + 72} ${y + 35}v30M${x + 50} ${y + 65}v30`, class: "mortar" }));
    }
  }

  function dot(cell, cls, r) {
    const [cx, cy] = centre(cell);
    marks.append(svg("circle", { cx, cy, r, class: cls }));
  }
  function goal(cell, lit) {
    const [x, y] = centre(cell);
    const node = svg("g", { transform: `translate(${x} ${y + 4}) scale(.92)` });
    node.append(bulb(lit));
    marks.append(node);
  }
  function clear() {
    walls.replaceChildren();
    lines.replaceChildren();
    marks.replaceChildren();
    cells.forEach((c) => { c.classList.remove("wrong"); });
  }

  const board = {
    el: root,
    clear,
    // Ganzer Weg, animiert vom Start zum Ziel.
    showPath(path, animate = true) {
      clear();
      showWalls(path);
      lines.append(svg("path", { d: line(path), class: `path${animate ? " draw" : ""}`, pathLength: 1 }));
      dot(path[0], "start", 22);
      goal(path[path.length - 1], true);
    },
    // Weg in Dreierstücken für den Merktrick.
    showPieces(path) {
      clear();
      for (let i = 0, k = 0; i < path.length - 1; i += 3, k += 1) {
        lines.append(svg("path", { d: line(path.slice(i, i + 4)), class: `path piece${k % 3}` }));
      }
      for (let i = 3; i < path.length - 1; i += 3) dot(path[i], "joint", 13);
      dot(path[0], "start", 22);
      goal(path[path.length - 1], true);
    },
    // Licht breitet sich von der Glühbirne aus. share: Anteil heller Felder, 0 bis 1.
    light(from, share) {
      const far = (c) => Math.hypot((c % n) - (from % n), Math.floor(c / n) - Math.floor(from / n));
      const order = cells.map((_c, i) => i).sort((a, b) => far(a) - far(b));
      const count = share > 0 ? Math.max(1, Math.round(share * order.length)) : 0;
      order.forEach((c, i) => {
        cells[c].style.transitionDelay = `${Math.round(far(c) * 90)}ms`;
        cells[c].classList.toggle("lit", i < count);
      });
      marks.querySelector(".bulb")?.classList.toggle("on", count > 0);
    },
    // Der nächste Schritt wird ein Sprung (Leertaste).
    arm(on) { marks.querySelector(".token")?.classList.toggle("armed", on); },
    // Dunkel: nur Start, Ziel und der bisher gefundene Weg.
    showTrail(path, p) {
      clear();
      showWalls(path.slice(0, p + 1));
      if (p > 0) lines.append(svg("path", { d: line(path.slice(0, p + 1)), class: "path" }));
      goal(path[path.length - 1], false);
      dot(path[p], "token", 26);
    },
    flashWrong(cell) {
      const rect = cells[cell];
      rect.classList.remove("wrong");
      void rect.getBBox();
      rect.classList.add("wrong");
    },
  };

  if (onStep) {
    root.classList.add("touch");
    let last = -1;
    let down = false;
    const cellAt = (event) => {
      const box = root.getBoundingClientRect();
      const size = (n * U + 12) / box.width;
      const x = Math.floor(((event.clientX - box.left) * size - 6) / U);
      const y = Math.floor(((event.clientY - box.top) * size - 6) / U);
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    };
    const handle = (event) => {
      const cell = cellAt(event);
      if (cell < 0 || cell === last) return;
      last = cell;
      onStep(cell);
    };
    root.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try { root.setPointerCapture(event.pointerId); } catch (_err) { /* nicht überall möglich */ }
      down = true;
      last = -1;
      handle(event);
    });
    root.addEventListener("pointermove", (event) => {
      if (!down) return;
      const list = event.getCoalescedEvents?.() || [];
      (list.length ? list : [event]).forEach(handle);
    });
    const up = () => { down = false; };
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
  }
  return board;
}

// Spielzustand eines Handys in einer Runde.
export function createRun(n, path) {
  const run = { p: 0, e: 0 };
  const jumps = wallsOf(n, path).length > 0;
  const reach = (cell) => isNeighbour(n, path[run.p], cell) || (jumps && isJump(n, path[run.p], cell));
  run.done = () => run.p === path.length - 1;
  // Liefert "ok", "wrong" oder null (Feld zählt nicht).
  run.step = (cell) => {
    if (run.done() || !reach(cell)) return null;
    if (path.slice(0, run.p + 1).includes(cell)) return null;
    if (cell === path[run.p + 1]) {
      run.p += 1;
      return "ok";
    }
    run.e += 1;
    return "wrong";
  };
  return run;
}
