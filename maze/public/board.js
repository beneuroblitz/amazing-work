import { isNeighbour } from "./core.js";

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
  const lines = svg("g");
  const marks = svg("g");
  root.append(lines, marks);

  const centre = (cell) => [(cell % n) * U + U / 2, Math.floor(cell / n) * U + U / 2];
  const pts = (path) => path.map((c) => centre(c).join(",")).join(" ");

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
  // Der Funke: Start des Weges und Spielfigur.
  function spark(cell) {
    const [x, y] = centre(cell);
    const g = svg("g", { class: "spark", transform: `translate(${x} ${y})` });
    g.append(svg("circle", { r: 42, class: "halo" }), svg("circle", { r: 29, class: "core" }), svg("path", { d: BOLT, class: "bolt", transform: "translate(0 10) scale(.95)" }));
    marks.append(g);
  }
  // Einschlag von oben, nach unten hin schmaler.
  function strike(cell) {
    const [x, y] = centre(cell);
    const top = -3 * U;
    const knees = [[70, 0, 20], [8, .38, 16], [44, .42, 14], [-6, .72, 10], [22, .76, 8]].map(([dx, f, w]) => [x + dx, top + (y - top) * f, w]);
    const edge = [...knees.map(([a, b, w]) => `${a - w} ${b}`), `${x} ${y}`, ...knees.reverse().map(([a, b, w]) => `${a + w} ${b}`)];
    const g = svg("g", { class: "strike" });
    g.append(svg("path", { d: `M${edge.join("L")}Z`, class: "flash" }), svg("circle", { cx: x, cy: y, r: 48, class: "hit" }));
    marks.append(g);
  }
  function clear() {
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
      lines.append(svg("polyline", { points: pts(path), class: `path${animate ? " draw" : ""}`, pathLength: 1 }));
      spark(path[0]);
      goal(path[path.length - 1], true);
      if (animate) strike(path[0]);
    },
    // Weg in Dreierstücken für den Merktrick.
    showPieces(path) {
      clear();
      for (let i = 0, k = 0; i < path.length - 1; i += 3, k += 1) {
        lines.append(svg("polyline", { points: pts(path.slice(i, i + 4)), class: `path piece${k % 3}` }));
      }
      for (let i = 3; i < path.length - 1; i += 3) dot(path[i], "joint", 13);
      spark(path[0]);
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
    // Dunkel: nur Funke, Ziel und der bisher gefundene Weg.
    showTrail(path, p) {
      clear();
      if (p > 0) lines.append(svg("polyline", { points: pts(path.slice(0, p + 1)), class: "path" }));
      goal(path[path.length - 1], false);
      spark(path[p]);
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
  run.done = () => run.p === path.length - 1;
  // Liefert "ok", "wrong" oder null (Feld zählt nicht).
  run.step = (cell) => {
    if (run.done() || !isNeighbour(n, path[run.p], cell)) return null;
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
