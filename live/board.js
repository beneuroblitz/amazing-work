import { isNeighbour } from "./core.js";

const NS = "http://www.w3.org/2000/svg";
const U = 100;

function svg(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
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
  function goal(cell) {
    const [x, y] = centre(cell);
    marks.append(svg("path", { d: `M${x - 14} ${y + 28}V${y - 28}L${x + 24} ${y - 13}L${x - 14} ${y + 2}`, class: "goal" }));
  }
  function clear() {
    lines.replaceChildren();
    marks.replaceChildren();
    cells.forEach((c) => c.setAttribute("class", "cell"));
  }

  const board = {
    el: root,
    clear,
    // Ganzer Weg, animiert vom Start zum Ziel.
    showPath(path, animate = true) {
      clear();
      lines.append(svg("polyline", { points: pts(path), class: `path${animate ? " draw" : ""}`, pathLength: 1 }));
      dot(path[0], "start", 22);
      goal(path[path.length - 1]);
    },
    // Weg in Dreierstücken für den Merktrick.
    showPieces(path) {
      clear();
      for (let i = 0, k = 0; i < path.length - 1; i += 3, k += 1) {
        lines.append(svg("polyline", { points: pts(path.slice(i, i + 4)), class: `path piece${k % 3}` }));
      }
      for (let i = 3; i < path.length - 1; i += 3) dot(path[i], "joint", 13);
      dot(path[0], "start", 22);
      goal(path[path.length - 1]);
    },
    // Dunkel: nur Start, Ziel und der bisher gefundene Weg.
    showTrail(path, p) {
      clear();
      if (p > 0) lines.append(svg("polyline", { points: pts(path.slice(0, p + 1)), class: "path" }));
      if (p < path.length - 1) goal(path[path.length - 1]);
      dot(path[p], "token", 26);
    },
    flashWrong(cell) {
      const rect = cells[cell];
      rect.setAttribute("class", "cell");
      void rect.getBBox();
      rect.setAttribute("class", "cell wrong");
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
