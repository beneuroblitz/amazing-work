import { COUNTDOWN_S, ROUNDS } from "../public/core.js";

const NAMES = ["Lea", "Tom", "Marie", "Jonas", "Amélie", "Noah", "Sophie", "Luc", "Emma", "Felix", "Chloé", "Paul", "Nina", "Hugo", "Clara", "Max", "Inès", "Ben K.", "Julie", "Oskar", "Mia", "Théo", "Anna"];

// Erfundene Mitspieler für die Demo. Ihre Werte sind Zufall, keine Messung.
export function startBots(hub) {
  const watcher = hub.phone("watcher");
  const bots = NAMES.map((name, i) => ({ name, store: hub.phone(`bot${i}`), skill: Math.random() }));
  let seen = "";
  let open = [];
  watcher.watchRoom((room) => {
    const key = room ? `${room.phase}${room.r}` : "";
    if (key === seen) return;
    seen = key;
    // Wird eine Runde vorzeitig beendet, melden die übrigen ihren Zwischenstand.
    open.forEach((send) => send());
    open = [];
    if (room?.phase === "lobby") {
      bots.forEach((b, i) => setTimeout(() => b.store.join("DEMO", b.name), 400 + i * 260));
    }
    if (room?.phase === "round") {
      const { r } = room;
      const { steps, show, limit } = ROUNDS[r];
      bots.forEach((b) => {
        const ease = b.skill * 0.6 + Math.random() * 0.4;
        const e = Math.floor((1 - ease) * 5 * Math.random());
        const t = steps * (0.45 + (1 - ease) * 0.9) + e * 1.1;
        const done = Math.random() < 0.72 + ease * 0.27;
        const result = done
          ? { p: steps, t: Math.min(limit, t), e }
          : { p: Math.floor(steps * Math.random()), t: limit, e: e + 2 };
        const wait = COUNTDOWN_S + show + (done ? result.t : limit - 0.5);
        let sent = false;
        const send = (final) => {
          if (sent) return;
          sent = true;
          b.store.submit(r, final ? result : { p: Math.floor(steps * Math.random()), t: limit, e });
        };
        open.push(() => send(false));
        setTimeout(() => send(true), wait * 1000);
      });
    }
  });
}
