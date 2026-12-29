import { NAME_MAX, ROUNDS, cleanCode, cleanName, points } from "./core.js";
import { PRIVACY_URL, LANGS, browserLang, formatNumber, translator } from "./i18n.js";
import { brand, bulbIcon, createBoard, createRun } from "./board.js";
import { h } from "./dom.js";

// Handy-Ansicht. connect() liefert einen Speicher aus store.js.
export function mountPlayer(root, { connect, code = "", name = "", lang = browserLang(), memory = {} }) {
  let t = translator(lang);
  let store = null;
  let room = null;
  let game = null; // laufende Runde auf diesem Handy
  let screen = "join";
  let timers = [];

  const later = (fn, s) => timers.push(setTimeout(fn, s * 1000));
  const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const show = (cls, ...nodes) => {
    root.className = `phone ${cls}`;
    root.replaceChildren(...nodes.flat().filter(Boolean));
  };

  function joinScreen(message = "") {
    screen = "join";
    const codeIn = h("input", { id: "code", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: 4, value: code, placeholder: "ABCD" });
    const nameIn = h("input", { id: "name", autocomplete: "nickname", maxlength: NAME_MAX, value: name });
    const button = h("button", { class: "main", type: "submit" }, t("join"));
    const msg = h("p", { class: "msg", role: "alert" }, message);
    codeIn.addEventListener("input", () => { codeIn.value = cleanCode(codeIn.value); });
    const form = h("form", {
      onsubmit: async (event) => {
        event.preventDefault();
        code = cleanCode(codeIn.value);
        name = cleanName(nameIn.value);
        if (code.length !== 4) { msg.textContent = t("needCode"); codeIn.focus(); return; }
        if (!name) { msg.textContent = t("needName"); nameIn.focus(); return; }
        button.disabled = true;
        button.textContent = t("joining");
        const problem = await enter();
        if (problem) joinScreen(t(problem));
      },
    },
      h("label", { for: "code" }, t("code")), codeIn,
      h("label", { for: "name" }, t("name")), nameIn,
      h("p", { class: "small" }, t("nameHint"), " ", h("a", { href: PRIVACY_URL, target: "_blank", rel: "noopener" }, t("privacy"))),
      msg, button);
    const langs = h("nav", { class: "langs" }, LANGS.map((l) =>
      h("button", {
        type: "button", "aria-pressed": String(l === lang),
        onclick: () => {
          code = cleanCode(codeIn.value);
          name = nameIn.value;
          lang = l;
          t = translator(l);
          document.documentElement.lang = l;
          joinScreen();
        },
      }, l.toUpperCase())));
    show("join", h("header", {}, bulbIcon(), h("div", {}, h("h1", {}, "Amazing Maze Live"), h("p", {}, t("motto")))), form, langs, brand());
  }

  async function enter() {
    try {
      if (!store) {
        store = await connect();
        store.watchRoom(onRoom);
        store.onProblem((id) => {
          stopTimers();
          game = null;
          joinScreen(t(id));
        });
      }
      const problem = await store.join(code, name);
      if (problem) return problem;
    } catch (_err) {
      return "offline";
    }
    memory.save?.({ code, name });
    if (room) onRoom(room);
    return "";
  }

  function onRoom(next) {
    const before = room;
    room = next;
    if (!room) {
      stopTimers();
      game = null;
      memory.clear?.();
      if (before) info("over", t("ended"));
      return;
    }
    if (!store.joined()) return;
    if (room.phase === "round") {
      if (game?.r === room.r) return;
      const old = store.progress(room.r);
      // Wer erst im Dunkeln dazukommt, hat den Weg nicht gesehen.
      if (old.done || (!old.run && room.inMs < 0)) info("wait", t("waitNext"));
      else startRound(room, old.run);
      return;
    }
    if (game && !game.sent) finish(false);
    stopTimers();
    game = null;
    if (room.phase === "lobby") info("wait", t("inGame", { name }), t("waitStart"), t("howto"));
    else if (room.phase === "tip") info("wait", t("lookUp"), t("tipTitle"));
    else rankScreen(room.phase === "final");
  }

  function info(cls, big, ...rest) {
    screen = cls;
    show(`info ${cls}`, bulbIcon(), h("h1", {}, big), rest.filter(Boolean).map((line) => h("p", {}, line)), brand());
  }

  function roundLabel(r) {
    return ROUNDS[r].factor > 1 ? t("finale") : t("round", { n: r + 1, m: ROUNDS.length });
  }

  // inMs: Zeit, bis es dunkel wird. Negativ, wenn das Handy mitten in der Runde neu lädt.
  function startRound({ r, path, inMs }, old) {
    stopTimers();
    const { n, show: showS, limit } = ROUNDS[r];
    screen = "game";
    const run = createRun(n, path);
    if (old) Object.assign(run, old);
    const board = createBoard(n, { onStep: step, label: t("howto") });
    const head = h("h1", { "aria-live": "polite" }, t("ready"));
    const bar = h("i", {});
    const foot = h("p", { class: "foot" }, roundLabel(r));
    game = { r, run, path, board, head, foot, started: 0, live: false, sent: false };
    show("game", head, h("div", { class: "timer" }, bar), h("div", { class: "field" }, board.el), foot);

    const drain = (seconds) => {
      bar.style.transition = "none";
      bar.style.transform = "scaleX(1)";
      void bar.offsetWidth;
      bar.style.transition = `transform ${seconds}s linear`;
      bar.style.transform = "scaleX(0)";
    };
    const dark = inMs / 1000;
    const light = dark - showS;
    if (light > 0) drain(light);
    if (dark > 0) {
      later(() => {
        head.textContent = t("memorise");
        board.showPath(path);
        drain(Math.min(showS, dark));
      }, Math.max(0, light));
    }
    later(() => {
      head.textContent = t("go");
      root.classList.add("dark");
      board.showTrail(path, run.p);
      game.live = true;
      game.started = performance.now() + Math.min(0, inMs);
      drain(limit + Math.min(0, dark));
    }, Math.max(0, dark));
    later(() => finish(false), dark + limit);
  }

  function step(cell) {
    if (!game?.live) return;
    const outcome = game.run.step(cell);
    if (outcome) store.step(game.r, cell, (performance.now() - game.started) / 1000);
    if (outcome === "ok") {
      game.board.showTrail(game.path, game.run.p);
      if (game.run.done()) finish(true);
    } else if (outcome === "wrong") {
      game.board.flashWrong(cell);
      game.foot.textContent = t("errors", { n: game.run.e });
      navigator.vibrate?.(60);
    }
  }

  function onKey(event) {
    if (!game?.live || event.target instanceof HTMLInputElement) return;
    const { n } = ROUNDS[game.r];
    const at = game.path[game.run.p];
    const x = at % n;
    const target = {
      ArrowUp: at - n, ArrowDown: at + n,
      ArrowLeft: x > 0 ? at - 1 : -1, ArrowRight: x < n - 1 ? at + 1 : -1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (target >= 0 && target < n * n) step(target);
  }

  function finish(done) {
    if (!game || game.sent) return;
    stopTimers();
    const { r, run, path, board, head, foot } = game;
    const { limit, steps } = ROUNDS[r];
    const seconds = game.live ? (performance.now() - game.started) / 1000 : limit;
    const result = { p: run.p, t: Math.round(Math.min(limit, seconds) * 100) / 100, e: run.e };
    game.sent = true;
    game.live = false;
    store.submit(r, result);
    root.classList.remove("dark");
    root.classList.add(done ? "won" : "lost");
    root.querySelector(".timer").classList.add("off");
    board.showPath(path, false);
    if (done) requestAnimationFrame(() => board.light(path[path.length - 1], 1));
    head.textContent = done ? t("goal") : t("timeUp");
    const detail = done
      ? `${t("sec", { n: formatNumber(result.t, lang, 1) })}, ${t("errors", { n: result.e })}`
      : t("partial", { p: result.p, s: steps });
    foot.replaceChildren(h("strong", {}, t("pts", { n: formatNumber(points(r, result), lang) })), h("span", {}, detail), h("span", {}, t("lookUp")));
  }

  function rankScreen(final) {
    const mine = room.mine;
    if (!mine) {
      info("wait", t("lookUp"), final ? t("ended") : "");
      return;
    }
    screen = "rank";
    show("info rank",
      h("p", {}, final ? t("playedAs") : roundLabel(room.r)),
      h("h1", {}, t("rank", { n: mine[0] })),
      h("p", {}, t("of", { n: mine[2] })),
      h("strong", {}, t("pts", { n: formatNumber(mine[1], lang) })),
      final ? [h("p", {}, t("keep")), h("p", {}, t("ended"))] : h("p", {}, t("lookUp")), brand());
  }

  document.addEventListener("keydown", onKey);
  document.documentElement.lang = lang;
  joinScreen();
  if (memory.auto || (code && name)) {
    const button = root.querySelector("button.main");
    button.disabled = true;
    button.textContent = t("joining");
    enter().then((problem) => { if (problem) joinScreen(problem === "badCode" ? "" : t(problem)); });
  }
}
