import {
  COUNTDOWN_S, GRACE_S, ROUNDS, cleanResult, compareTrick, makePath, nextStep, ranking, roundStats,
} from "./core.js";
import { LANGS, formatNumber, translator } from "./i18n.js";
import { brand, bulbIcon, createBoard } from "./board.js";
import { h } from "./dom.js";
import qrcode from "./vendor/qrcode.js";

const TOP = 8;

// Leinwand-Ansicht. joinUrl(code) ist die Adresse hinter dem QR-Code.
export function mountHost(root, { connect, joinUrl, lang = "de", memory = {}, keys = true }) {
  let t = translator(lang);
  let store = null;
  let code = "";
  let room = null;
  let players = [];
  let timers = [];
  let live = null; // Elemente, die sich während einer Ansicht ändern
  let rankTimer = null;
  let sentRanks = "";
  let busy = false;
  let ended = false;

  const later = (fn, s) => timers.push(setTimeout(fn, s * 1000));
  const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const active = () => players.filter((p) => !room.removed.includes(`${p.id}|${p.name}`));
  const trouble = () => { root.querySelector(".lost")?.removeAttribute("hidden"); };

  function show(cls, body, actions = []) {
    root.className = `stage ${cls}`;
    const langs = h("span", { class: "langs" }, LANGS.map((l) =>
      h("button", { type: "button", "aria-pressed": String(l === lang), onclick: () => setLang(l) }, l.toUpperCase())));
    const full = document.fullscreenEnabled &&
      h("button", { type: "button", class: "quiet", onclick: toggleFull }, t("full"));
    root.replaceChildren(
      h("main", {}, body),
      h("footer", {}, brand(), langs, full, h("span", { class: "lost", role: "status", hidden: true }, t("lost")),
        h("span", { class: "actions" }, actions)));
  }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  function setLang(l) {
    lang = l;
    t = translator(l);
    document.documentElement.lang = l;
    memory.save?.({ code, lang });
    if (room) {
      store.update({ lang }).catch(trouble);
      // Eine laufende Runde wird nicht neu gezeichnet, sonst liefe die Uhr neu an.
      if (room.phase !== "round") render();
    } else if (ended) goodbye();
  }

  const mainButton = (label, onclick) => h("button", { type: "button", class: "main", onclick }, label);

  async function boot(fresh = false) {
    ended = false;
    show("message", h("h1", {}, t("creating")));
    try {
      store ||= await connect(trouble);
      room = !fresh && memory.code ? await store.resume(memory.code) : null;
      if (room) code = memory.code;
      else {
        code = await store.open(lang);
        room = { phase: "lobby", r: 0, path: [], removed: [], ranks: {} };
      }
      memory.save?.({ code, lang });
      players = [];
      sentRanks = "";
      root.stopWatch?.();
      root.stopWatch = store.watchPlayers((list) => {
        players = list;
        if (room) onPlayers();
      });
      render();
    } catch (err) {
      console.error(err);
      show("message", [h("h1", {}, t("hostError"))], [mainButton(t("retry"), () => boot(fresh))]);
    }
  }

  function onPlayers() {
    root.querySelector(".lost")?.setAttribute("hidden", "");
    if (room.phase === "lobby") live?.update();
    if (room.phase === "round") {
      live?.update();
      const list = active();
      const finished = list.filter((p) => p.results?.[room.r]).length;
      if (list.length && finished === list.length && !live.closing) {
        live.closing = true;
        later(() => go(), GRACE_S);
      }
    }
    if (room.phase === "results" || room.phase === "final") {
      live?.update();
      publishRanks();
    }
  }

  // Letzte Ergebnisse treffen kurz nach dem Rundenende ein: gesammelt verschicken.
  function publishRanks() {
    clearTimeout(rankTimer);
    rankTimer = setTimeout(() => {
      if (!room || (room.phase !== "results" && room.phase !== "final")) return;
      const ranks = Object.fromEntries(ranking(active(), room.r).map((x) => [x.id, [x.rank, x.total]]));
      const key = JSON.stringify(ranks);
      if (key === sentRanks) return;
      sentRanks = key;
      room.ranks = ranks;
      store.update({ ranks }).catch(trouble);
    }, 700);
  }

  async function go() {
    if (!room || busy) return;
    const step = nextStep(room.phase, room.r);
    if (!step) return;
    if (step.phase === "round" && !active().length) return;
    stopTimers();
    if (step.phase === "round") {
      const { n, steps } = ROUNDS[step.r];
      step.path = makePath(n, steps);
    }
    busy = true;
    const patch = { ...step };
    try {
      // Auf der Leinwand erst weiter, wenn die Handys die Nachricht bekommen können.
      await store.update(patch);
      Object.assign(room, patch);
      render();
    } catch (_err) {
      trouble();
    } finally {
      busy = false;
    }
  }

  function render() {
    stopTimers();
    live = null;
    ({ lobby, round, results, tip, final: results })[room.phase]();
  }

  function lobby() {
    const url = joinUrl(code);
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const image = h("div", { class: "qr" });
    image.innerHTML = qr.createSvgTag({ scalable: true, margin: 2 });
    const count = h("h2", {});
    const list = h("ul", { class: "names" });
    const button = mainButton(t("start"), go);
    live = {
      update() {
        const all = active();
        count.textContent = !all.length ? t("noPlayers") : all.length === 1 ? t("player1") : t("players", { n: all.length });
        button.disabled = !all.length;
        list.replaceChildren(...all.slice(-60).map((p) =>
          h("li", {}, h("button", { type: "button", title: t("removeHint"), onclick: () => remove(p) }, String(p.name)))));
      },
    };
    show("lobby", [
      h("section", { class: "invite" }, image,
        h("p", {}, t("orOpen", { url: url.replace(/^https?:\/\//, "").replace(/\?.*$/, "") })),
        h("p", { class: "code" }, code)),
      h("section", { class: "crowd" }, h("header", {}, bulbIcon(), h("p", {}, t("motto"))), h("h1", {}, t("scan")), count, list),
    ], [button]);
    live.update();
  }

  function remove(p) {
    room.removed = [...room.removed, `${p.id}|${p.name}`];
    store.update({ removed: room.removed }).catch(trouble);
    live?.update();
  }

  function roundTitle(r) {
    return ROUNDS[r].factor > 1 ? t("finale") : t("round", { n: r + 1, m: ROUNDS.length });
  }

  function round() {
    const { r, path } = room;
    const { n, show: showS, limit } = ROUNDS[r];
    const board = createBoard(n);
    const head = h("h1", {}, t("ready"));
    const clock = h("p", { class: "clock" });
    const goal = h("h2", {});
    const list = h("ul", { class: "names arrivals" });
    let until = 0;
    let playing = false;
    const setClock = (s) => { until = performance.now() + s * 1000; tick(); };
    const tick = () => { clock.textContent = String(Math.max(0, Math.ceil((until - performance.now()) / 1000))); };
    const loop = () => { tick(); later(loop, 0.2); };
    live = {
      closing: false,
      update() {
        const all = active();
        const inGoal = all
          .map((p) => ({ name: p.name, ...cleanResult(r, p.results?.[r]) }))
          .filter((x) => x.done)
          .sort((a, b) => a.t - b.t);
        if (playing) board.light(path[path.length - 1], all.length ? inGoal.length / all.length : 0);
        goal.textContent = playing || inGoal.length ? t("inGoal", { a: inGoal.length, b: all.length }) : "";
        list.replaceChildren(...inGoal.slice(0, 12).map((x) =>
          h("li", {}, h("span", {}, String(x.name)), " ", h("b", {}, t("sec", { n: formatNumber(x.t, lang, 1) })))));
      },
    };
    show("round", [
      h("section", { class: "field" }, board.el),
      h("section", { class: "side" }, h("p", { class: "label" }, roundTitle(r)), head, clock, goal, list),
    ], [h("button", { type: "button", class: "quiet", onclick: go }, t("endRound"))]);
    setClock(COUNTDOWN_S);
    loop();
    later(() => { head.textContent = t("memorise"); board.showPath(path); setClock(showS); }, COUNTDOWN_S);
    later(() => {
      head.textContent = t("go");
      root.classList.add("dark");
      board.showTrail(path, 0);
      playing = true;
      setClock(limit);
      live.update();
    }, COUNTDOWN_S + showS);
    later(() => { live.closing = true; go(); }, COUNTDOWN_S + showS + limit + GRACE_S);
    onPlayers();
  }

  function results() {
    const { r, path } = room;
    const final = room.phase === "final";
    const board = createBoard(ROUNDS[r].n);
    if (path.length) board.showPath(path, false);
    const table = h("ol", { class: "ranking" });
    const facts = h("div", { class: "facts" });
    live = {
      update() {
        const all = active();
        const rows = ranking(all, r).slice(0, TOP);
        const best = Math.max(1, rows[0]?.total || 1);
        table.replaceChildren(...rows.map((x) => h("li", {},
          h("i", { style: `width:${Math.max(2, (100 * x.total) / best)}%` }),
          h("b", {}, String(x.rank)), h("span", {}, String(x.name)), h("strong", {}, formatNumber(x.total, lang)))));
        const s = roundStats(all, r);
        const cmp = r === 1 ? compareTrick(all) : null;
        facts.replaceChildren(...(cmp?.n
          ? [h("p", {}, t("compare")), bar(t("before"), cmp.before, ""), bar(t("after"), cmp.after, "hot")]
          : [h("p", {}, t("solved", { n: s.donePct })), h("p", {}, t("flawless", { n: s.flawlessPct }))]));
      },
    };
    const bar = (label, pct, cls) => h("div", { class: `bar ${cls}` },
      h("span", {}, label), h("div", {}, h("i", { style: `width:${pct}%` })), h("b", {}, `${pct} %`));
    let action;
    if (final) {
      let sure = false;
      action = h("button", {
        type: "button", class: "quiet",
        onclick: () => {
          if (sure) { finish(); return; }
          sure = true;
          action.textContent = t("confirmFinish");
          setTimeout(() => { sure = false; action.textContent = t("finish"); }, 4000);
        },
      }, t("finish"));
    } else action = mainButton(r === 0 ? t("next") : t("startRound", { n: r + 2 }), go);
    show(`results${final ? " final" : ""}`, [
      h("section", { class: "field" }, board.el, facts),
      h("section", { class: "side" }, h("h1", {}, final ? t("final") : t("results", { n: r + 1 })), table),
    ], [action]);
    live.update();
    publishRanks();
  }

  function tip() {
    const board = createBoard(ROUNDS[0].n);
    if (room.path.length) board.showPieces(room.path);
    show("tip", [
      h("section", { class: "field" }, board.el),
      h("section", { class: "side" }, h("h1", {}, t("tipTitle")),
        h("ol", {}, h("li", {}, t("tip1")), h("li", {}, t("tip2")), h("li", {}, t("tip3"))),
        h("p", {}, t("tipNext"))),
    ], [mainButton(t("startRound", { n: 2 }), go)]);
  }

  async function finish() {
    if (busy) return;
    busy = true;
    try {
      clearTimeout(rankTimer);
      await store.finish();
      root.stopWatch?.();
      room = null;
      ended = true;
      memory.clear?.();
      goodbye();
    } catch (_err) {
      trouble();
    } finally {
      busy = false;
    }
  }

  function goodbye() {
    show("message", h("h1", {}, t("finished")), [mainButton(t("again"), () => boot(true))]);
  }

  if (keys) {
    document.addEventListener("keydown", (event) => {
      if (event.repeat || event.target.closest?.("button, input")) return;
      const forward = event.key === " " || event.key === "ArrowRight" || event.key === "PageDown";
      // Presenter-Tasten schalten weiter, aber beenden nie versehentlich eine Runde.
      if (forward && room && room.phase !== "round" && room.phase !== "final") {
        event.preventDefault();
        go();
      }
    });
  }
  document.documentElement.lang = lang;
  boot();
}
