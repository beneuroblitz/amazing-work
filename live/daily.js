import { addDays, dayKey, puzzle, shareGrid, streak, weekOf } from "./daily-core.js";
import { DAILY } from "./daily-i18n.js";
import { LANGS, browserLang, formatNumber } from "./i18n.js";
import { brand, bulbIcon, createBoard, createRun } from "./board.js";
import { h } from "./dom.js";

const KEEP_DAYS = 400;

// store: { load(), save(data) }. today() liefert den Tag als "JJJJ-MM-TT".
export function mountDaily(root, { store, today = dayKey, lang, shareUrl = "" }) {
  const data = { done: {}, open: null, ...store.load() };
  lang = [lang, data.lang].find((l) => LANGS.includes(l)) || browserLang();
  let key = today();
  let game = null;
  let timers = [];

  const text = (id, vars = {}) => DAILY[lang][id].replace(/\{(\w+)\}/g, (_m, k) => vars[k] ?? "");
  const pick = (id) => DAILY[lang][id];
  const secs = (ms) => text("sec", { n: formatNumber(ms / 1000, lang, 1) });
  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const show = (cls, ...nodes) => {
    root.className = `phone daily ${cls}`;
    root.replaceChildren(...nodes.flat().filter(Boolean));
  };

  function save() {
    const oldest = addDays(key, -KEEP_DAYS);
    for (const k of Object.keys(data.done)) if (k < oldest) delete data.done[k];
    store.save(data);
  }

  function home() {
    stop();
    game = null;
    key = today();
    document.documentElement.lang = lang;
    if (data.open && data.open.key !== key) data.open = null;
    const p = puzzle(key);
    if (data.done[key]) { result(p); return; }
    const langs = h("nav", { class: "langs" }, LANGS.map((l) =>
      h("button", { type: "button", "aria-pressed": String(l === lang), onclick: () => { lang = l; data.lang = l; save(); home(); } }, l.toUpperCase())));
    show("start",
      h("header", {}, bulbIcon(), h("div", {}, h("h1", {}, text("title")), h("p", {}, text("sub")))),
      h("div", { class: "today" },
        h("h2", {}, text("no", { n: p.no, day: pick("days")[p.day] })),
        h("p", {}, `${pick("level")[p.day]}, ${text("steps", { n: p.steps })}`),
        h("p", {}, text("intro"))),
      h("button", { type: "button", class: "main", onclick: () => begin(p) }, text(data.open ? "resume" : "start")),
      week(), langs, brand());
  }

  function week() {
    const count = streak(data.done, key);
    return h("section", { class: "week" },
      h("ol", {}, weekOf(key).map((day, i) => h("li", { class: `${data.done[day] ? "done" : ""}${day === key ? " now" : ""}` },
        bulbIcon(Boolean(data.done[day])), pick("short")[i]))),
      count > 0 && h("p", {}, count === 1 ? text("streak1") : text("streak", { n: count })));
  }

  // Nach einem Neuladen geht es beim letzten Schritt weiter, der erneute Blick wird gezählt.
  function begin(p) {
    const old = data.open;
    const run = createRun(p.n, p.path);
    if (old) {
      run.p = old.p;
      run.e = old.e;
    }
    game = {
      p, run, ms: old?.ms || 0, looks: old ? old.looks + 1 : 0, misses: old?.misses || [], since: 0, live: false,
      head: h("h1", { "aria-live": "polite" }), bar: h("i", {}), clock: h("strong", {}), errors: h("span", {}),
      peek: h("button", { type: "button", class: "quiet", onclick: peek }, text("peek")),
    };
    game.board = createBoard(p.n, { onStep: step, label: text("intro") });
    keep();
    look();
  }

  function keep() {
    const { p, run, looks, misses } = game;
    data.open = { key: p.key, p: run.p, e: run.e, ms: Math.round(elapsed()), looks, misses };
    save();
  }

  const elapsed = () => game.ms + (game.live ? performance.now() - game.since : 0);

  function pause() {
    if (!game?.live) return;
    game.ms = elapsed();
    game.live = false;
  }

  function peek() {
    if (!game?.live) return;
    pause();
    game.looks += 1;
    keep();
    look();
  }

  function look() {
    const { p, board, head, bar, clock, errors, peek: button } = game;
    stop();
    head.textContent = text("memorise");
    show("game", head, h("div", { class: "timer" }, bar), h("div", { class: "field" }, board.el),
      h("div", { class: "foot" }, clock, errors, button));
    button.hidden = true;
    clock.textContent = "";
    errors.textContent = "";
    board.showPath(p.path);
    bar.style.transition = "none";
    bar.style.transform = "scaleX(1)";
    void bar.offsetWidth;
    bar.style.transition = `transform ${p.show}s linear`;
    bar.style.transform = "scaleX(0)";
    timers.push(setTimeout(play, p.show * 1000));
  }

  function play() {
    const { p, run, board, head, clock, errors, peek: button } = game;
    root.classList.add("dark");
    root.querySelector(".timer").classList.add("off");
    head.textContent = text("go");
    board.showTrail(p.path, run.p);
    button.hidden = false;
    errors.textContent = text("nErrors", { n: run.e });
    game.live = true;
    game.since = performance.now();
    const tick = () => {
      if (!game?.live) return;
      clock.textContent = secs(elapsed());
      timers.push(setTimeout(tick, 100));
    };
    tick();
  }

  function step(cell) {
    if (!game?.live) return;
    const { p, run, board, misses } = game;
    const outcome = run.step(cell);
    if (outcome === "ok") {
      board.showTrail(p.path, run.p);
      if (run.done()) finish();
      else keep();
    } else if (outcome === "wrong") {
      if (!misses.includes(run.p)) misses.push(run.p);
      board.flashWrong(cell);
      game.errors.textContent = text("nErrors", { n: run.e });
      navigator.vibrate?.(60);
      keep();
    }
  }

  function finish() {
    pause();
    stop();
    const { p, run, looks, misses, ms } = game;
    data.done[p.key] = { ms: Math.round(ms), e: run.e, looks, misses };
    data.open = null;
    save();
    game = null;
    result(p);
  }

  function result(p) {
    const res = data.done[p.key];
    const board = createBoard(p.n, { label: text("won") });
    const button = h("button", { type: "button", class: "main" }, text("share"));
    button.addEventListener("click", () => share(p, res, button));
    const fact = (label, value) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
    show("game won result",
      h("h1", {}, text("won")),
      h("p", {}, text("no", { n: p.no, day: pick("days")[p.day] })),
      h("div", { class: "field" }, board.el),
      h("dl", {}, fact(text("time"), secs(res.ms)), fact(text("errors"), String(res.e)), fact(text("looks"), String(res.looks))),
      button, week(),
      h("section", { class: "tip" }, h("h2", {}, text("tip")), h("p", {}, pick("tips")[p.day])),
      h("p", {}, text("next")), brand());
    board.showPath(p.path, false);
    requestAnimationFrame(() => board.light(p.path[p.path.length - 1], 1));
  }

  function shareText(p, res) {
    const facts = [secs(res.ms), res.e ? text("nErrors", { n: res.e }) : text("clean")];
    if (res.looks) facts.push(text("nLooks", { n: res.looks }));
    return [`${text("title")} ${text("no", { n: p.no, day: pick("days")[p.day] })}`, shareGrid(res.misses, p.steps), facts.join(", "), shareUrl]
      .filter(Boolean).join("\n");
  }

  async function share(p, res, button) {
    const message = shareText(p, res);
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text: message });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      button.textContent = text("copied");
      setTimeout(() => { button.textContent = text("share"); }, 2500);
    } catch (_err) {
      // Kein Zugriff auf die Zwischenablage: Text zum Markieren anzeigen.
      const area = h("textarea", { readonly: true, rows: 5, "aria-label": text("share") });
      area.value = message;
      button.replaceWith(area);
      area.select();
    }
  }

  function onKey(event) {
    if (!game?.live) return;
    const { n, path } = game.p;
    const at = path[game.run.p];
    const x = at % n;
    const target = {
      ArrowUp: at - n, ArrowDown: at + n,
      ArrowLeft: x > 0 ? at - 1 : -1, ArrowRight: x < n - 1 ? at + 1 : -1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (target >= 0 && target < n * n) step(target);
  }

  // Im Hintergrund steht die Uhr. Nach Mitternacht erscheint das neue Rätsel.
  function onVisible() {
    if (document.hidden) {
      if (game?.live) {
        pause();
        game.hidden = true;
        keep();
      }
    } else if (game?.hidden) {
      game.hidden = false;
      play();
    } else if (!game && today() !== key) home();
  }

  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisible);
  home();
  return () => {
    stop();
    game = null;
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
