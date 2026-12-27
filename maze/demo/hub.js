import { COUNTDOWN_S, GRACE_S, ROUNDS, makePath, nextStep, ranking } from "../public/core.js";

// Spielserver-Ersatz in einer einzigen Seite, nur für die Demo.
export function memoryHub() {
  let room = null;
  let endTimer = null;
  let host = {};
  const players = new Map();
  const phones = new Map();
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const list = () => [...players].map(([id, p]) => ({ id, ...copy(p) }));
  const view = () => ({ ...copy(room), inMs: room.phase === "round" ? room.darkAt - Date.now() : 0 });

  function tellRoom() {
    if (room) host.onRoom?.(view());
    const rows = room && ["results", "final"].includes(room.phase) ? ranking(list(), room.r) : [];
    phones.forEach((phone, id) => {
      const mine = rows.find((x) => x.id === id);
      phone.onRoom?.(room && { ...view(), mine: mine ? [mine.rank, mine.total, rows.length] : null });
    });
  }
  const tellPlayers = () => host.onPlayers?.(list());

  function advance(from) {
    if (!room || (from && (from.phase !== room.phase || from.r !== room.r))) return;
    const step = nextStep(room.phase, room.r);
    if (!step) return;
    clearTimeout(endTimer);
    if (step.phase === "round") {
      const { n, steps, show, limit } = ROUNDS[step.r];
      step.path = makePath(n, steps);
      step.darkAt = Date.now() + (COUNTDOWN_S + show) * 1000;
      endTimer = setTimeout(() => advance(), (COUNTDOWN_S + show + limit + GRACE_S) * 1000);
    }
    Object.assign(room, step);
    tellRoom();
  }

  return {
    host: () => ({
      needsPin: false,
      watchHost: (handlers) => { host = handlers; },
      current: () => room && view(),
      resume: async () => "",
      async open(lang) {
        room = { lang, phase: "lobby", r: 0, path: [], darkAt: 0 };
        setTimeout(tellRoom);
        return "DEMO";
      },
      advance,
      setLang: (lang) => { room.lang = lang; },
      remove(id) {
        players.delete(id);
        tellPlayers();
        phones.get(id)?.onProblem?.("removed");
      },
      async finish() {
        clearTimeout(endTimer);
        players.clear();
        room = null;
        tellRoom();
      },
    }),
    phone(id) {
      const phone = {};
      phones.set(id, phone);
      return {
        joined: () => players.has(id),
        progress: (r) => ({ done: Boolean(players.get(id)?.results[r]), run: null }),
        watchRoom: (cb) => { phone.onRoom = cb; },
        onProblem: (cb) => { phone.onProblem = cb; },
        async join(_code, name) {
          if (!room) return "badCode";
          players.set(id, { name, results: players.get(id)?.results || {} });
          tellPlayers();
          setTimeout(() => phone.onRoom?.(room && { ...view(), mine: null }));
          return "";
        },
        step: () => {},
        submit(r, result) {
          const player = players.get(id);
          if (!player) return;
          player.results[r] = result;
          tellPlayers();
          if (room?.phase === "round" && [...players.values()].every((p) => p.results[r])) {
            clearTimeout(endTimer);
            endTimer = setTimeout(() => advance(), GRACE_S * 1000);
          }
        },
      };
    },
  };
}
