import { addDays, dayInfo, dayKey, scoreMs, shareGrid, streak, weekOf } from "./daily-core.js";
import { DAILY } from "./daily-i18n.js";
import { NAME_MAX, cleanName, replay } from "./core.js";
import { LANGS, browserLang, formatNumber } from "./i18n.js";
import { brand, bulbIcon, createBoard, createRun } from "./board.js";
import { h } from "./dom.js";

const KEEP_DAYS = 400;
const PRIVACY_URL = "https://www.neuroblitz.de/de/dsvgo";
const COUNTRIES = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");

// store: { load(), save(data) } im Browser. server: start, again, finish, board, sign, unsign, country.
export function mountDaily(root, { store, server, today = dayKey, lang, shareUrl = "" }) {
  const data = { done: {}, open: null, ...store.load() };
  lang = [lang, data.lang].find((l) => LANGS.includes(l)) || browserLang();
  let key = today();
  let game = null;
  let timers = [];
  let alive = true;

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
    for (const k of Object.keys(data.done)) {
      if (k < oldest) delete data.done[k];
      // Weg und Kennung braucht nur das heutige Ergebnis.
      else if (k !== key && data.done[k].path) data.done[k] = { score: data.done[k].score };
    }
    store.save(data);
  }

  function home(message = "") {
    stop();
    game = null;
    key = today();
    document.documentElement.lang = lang;
    if (data.open && data.open.key !== key) data.open = null;
    if (data.done[key]) { result(); return; }
    const p = dayInfo(key);
    const button = h("button", { type: "button", class: "main" }, text(data.open ? "resume" : "start"));
    button.addEventListener("click", () => begin(button));
    const langs = h("nav", { class: "langs" }, LANGS.map((l) =>
      h("button", { type: "button", "aria-pressed": String(l === lang), onclick: () => { lang = l; data.lang = l; save(); home(); } }, l.toUpperCase())));
    show("start",
      h("header", {}, bulbIcon(), h("div", {}, h("h1", {}, text("title")), h("p", {}, text("sub")))),
      h("div", { class: "today" },
        h("h2", {}, text("no", { n: p.no, day: pick("days")[p.day] })),
        h("p", {}, `${pick("level")[p.day]}, ${text("steps", { n: p.steps })}`),
        h("p", {}, text("intro"))),
      message && h("p", { class: "msg", role: "alert" }, message),
      button, week(), langs, brand());
  }

  function week() {
    const count = streak(data.done, key);
    return h("section", { class: "week" },
      h("ol", {}, weekOf(key).map((day, i) => h("li", { class: `${data.done[day] ? "done" : ""}${day === key ? " now" : ""}` },
        bulbIcon(Boolean(data.done[day])), pick("short")[i]))),
      count > 0 && h("p", {}, count === 1 ? text("streak1") : text("streak", { n: count })));
  }

  // Der Server gibt den Weg heraus und startet die Uhr.
  // Nach einem Neuladen geht es beim letzten Schritt weiter, der erneute Blick wird gezählt.
  async function begin(button) {
    button.disabled = true;
    const old = data.open;
    if (old && replay(old.n, old.path, old.taps)?.done) { finish(old); return; }
    try {
      if (old) {
        const more = await server.again(old.key, old.id);
        old.looks = more.looks;
      } else {
        const p = await server.start();
        data.open = { key: p.key, id: p.id, n: p.n, steps: p.steps, show: p.show, path: p.path, started: Date.now(), looks: 0, taps: [] };
      }
    } catch (err) {
      // Der Server kennt den Lauf nicht mehr: neu anfangen.
      if (err.message === "unknown") data.open = null;
      save();
      if (alive) home(text("offline"));
      return;
    }
    save();
    if (!alive) return;
    const p = data.open;
    const run = createRun(p.n, p.path);
    const before = replay(p.n, p.path, p.taps);
    Object.assign(run, { p: before.p, e: before.e });
    game = {
      p, run, live: false,
      head: h("h1", { "aria-live": "polite" }), bar: h("i", {}), clock: h("strong", {}), errors: h("span", {}),
      peek: h("button", { type: "button", class: "quiet", onclick: peek }, text("peek")),
    };
    game.board = createBoard(p.n, { onStep: step, label: text("intro") });
    look();
  }

  // Die Zeit zum Merken zählt nicht mit, Pausen schon.
  const elapsed = (p) => Math.max(0, Date.now() - p.started - (1 + p.looks) * p.show * 1000);

  async function peek() {
    if (!game?.live) return;
    game.live = false;
    game.peek.disabled = true;
    try {
      game.p.looks = (await server.again(game.p.key, game.p.id)).looks;
      save();
      if (alive && game) look();
    } catch (_err) {
      if (!alive || !game) return;
      game.live = true;
      game.peek.disabled = false;
      game.errors.textContent = text("offline");
      tick();
    }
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

  function tick() {
    if (!game?.live) return;
    game.clock.textContent = secs(elapsed(game.p));
    timers.push(setTimeout(tick, 100));
  }

  function play() {
    const { p, run, board, head, errors, peek: button } = game;
    root.classList.add("dark");
    root.querySelector(".timer").classList.add("off");
    head.textContent = text("go");
    board.showTrail(p.path, run.p);
    button.hidden = false;
    button.disabled = false;
    errors.textContent = text("nErrors", { n: run.e });
    game.live = true;
    tick();
  }

  function step(cell) {
    if (!game?.live) return;
    const { p, run, board } = game;
    const outcome = run.step(cell);
    if (!outcome) return;
    p.taps.push([cell, Math.max(Math.round(elapsed(p)), p.taps.at(-1)?.[1] || 0)]);
    save();
    if (outcome === "ok") {
      board.showTrail(p.path, run.p);
      if (run.done()) finish(p);
    } else {
      board.flashWrong(cell);
      game.errors.textContent = text("nErrors", { n: run.e });
      navigator.vibrate?.(60);
    }
  }

  async function finish(p) {
    if (game) game.live = false;
    stop();
    const run = replay(p.n, p.path, p.taps);
    const mine = { ms: run.ms, e: run.e, looks: p.looks };
    let checked = null;
    try {
      checked = await server.finish(p.key, p.id, p.taps);
    } catch (err) {
      if (err.message !== "unknown") {
        // Ergebnis bleibt gespeichert, "Weiterspielen" schickt es noch einmal.
        if (alive) home(text("offline"));
        return;
      }
    }
    data.done[p.key] = { ...mine, score: scoreMs(mine), ...checked, id: checked ? p.id : null, n: p.n, path: p.path, misses: run.misses };
    data.open = null;
    game = null;
    save();
    if (alive) home();
  }

  function result() {
    const p = dayInfo(key);
    const res = data.done[key];
    const board = createBoard(res.n, { label: text("won") });
    const button = h("button", { type: "button", class: "main" }, text("share"));
    button.addEventListener("click", () => share(p, res, button));
    const fact = (label, value) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
    const ranking = h("section", { class: "world" }, h("h2", {}, text("world")));
    show("game won result",
      h("h1", {}, text("won")),
      h("p", {}, text("no", { n: p.no, day: pick("days")[p.day] })),
      h("div", { class: "field" }, board.el),
      h("dl", {}, fact(text("time"), secs(res.ms)), fact(text("errors"), String(res.e)), fact(text("looks"), String(res.looks))),
      h("p", { class: "score" }, text("score", { n: secs(res.score) }), h("small", {}, text("rule"))),
      button, ranking, week(),
      h("section", { class: "tip" }, h("h2", {}, text("tip")), h("p", {}, pick("tips")[p.day])),
      h("p", {}, text("next")), brand());
    board.showPath(res.path, false);
    requestAnimationFrame(() => board.light(res.path[res.path.length - 1], 1));
    const day = key;
    const paint = (list) => { if (alive && day === key) ranking.replaceChildren(...world(day, res, list, paint)); };
    server.board(day, res.id).then(paint).catch(() => {
      ranking.append(h("p", {}, text("offline")));
    });
  }

  function world(day, res, list, paint) {
    const regions = new Intl.DisplayNames([lang], { type: "region" });
    const label = (code) => { try { return regions.of(code); } catch (_err) { return code; } };
    const rows = list.top.map((x) => h("li", { class: x.me ? "me" : null },
      h("b", {}, String(x.rank)),
      h("span", {}, x.name),
      h("abbr", { title: x.country ? label(x.country) : null }, x.country || ""),
      h("strong", {}, secs(x.score))));
    const parts = [h("h2", {}, text("world"))];
    if (list.mine) parts.push(h("p", {}, text("place", { n: formatNumber(list.mine.rank, lang), m: formatNumber(list.mine.total, lang) })));
    parts.push(rows.length ? h("ol", {}, rows) : h("p", {}, text("empty")));
    if (!list.mine) return parts;
    const msg = h("p", { class: "msg", role: "alert" });
    const problem = (err) => { msg.textContent = text(err.message === "name" ? "badName" : "offline"); };
    if (list.mine.name) {
      parts.push(h("button", { type: "button", class: "quiet", onclick: () => server.unsign(day, res.id).then(paint).catch(problem) }, text("unsign")), msg);
      return parts;
    }
    const nameIn = h("input", { id: "nick", maxlength: NAME_MAX, autocomplete: "nickname", value: data.name || "" });
    const countries = COUNTRIES.map((c) => [c, label(c)]).sort((a, b) => a[1].localeCompare(b[1], lang));
    const countryIn = h("select", { id: "country" }, h("option", { value: "" }, text("noCountry")),
      countries.map(([c, n]) => h("option", { value: c }, n)));
    if (data.country !== undefined) countryIn.value = data.country;
    else server.country().then((c) => { if (c && !countryIn.value) countryIn.value = c; }).catch(() => {});
    parts.push(h("form", {
      onsubmit: (event) => {
        event.preventDefault();
        const name = cleanName(nameIn.value);
        if (!name) { problem({ message: "name" }); nameIn.focus(); return; }
        server.sign(day, res.id, name, countryIn.value).then((next) => {
          data.name = name;
          data.country = countryIn.value;
          save();
          paint(next);
        }).catch(problem);
      },
    },
      h("label", { for: "nick" }, text("nick")), nameIn,
      h("label", { for: "country" }, text("country")), countryIn,
      msg,
      h("button", { type: "submit", class: "main" }, text("sign")),
      h("p", { class: "small" }, text("public"), " ", h("a", { href: PRIVACY_URL, target: "_blank", rel: "noopener" }, text("privacy")))));
    return parts;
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

  // Nach Mitternacht erscheint beim Zurückkommen das neue Rätsel.
  function onVisible() {
    if (!document.hidden && !game && today() !== key) home();
  }

  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisible);
  home();
  return () => {
    alive = false;
    stop();
    game = null;
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
