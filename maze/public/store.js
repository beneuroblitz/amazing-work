import { cleanCode } from "./core.js";

// Verbindung zum Spielserver. Leinwand und Handy bekommen je einen Speicher;
// demo/hub.js bietet dieselben Funktionen ohne Server.

export async function api(path, data) {
  const response = await fetch(`/api/${path}`, data === undefined ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({ error: "server" }));
  if (!response.ok) throw new Error(result.error || "server");
  return result;
}

// WebSocket, der sich nach einem Abbruch selbst neu verbindet und dann wieder anmeldet.
function link(code, hello, onMessage, onTrouble = () => {}) {
  let ws = null;
  let closed = false;
  let ready = false;
  let wait = 500;
  let queue = [];
  const open = () => {
    ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/rooms/${code}/ws`);
    ws.onopen = () => ws.send(JSON.stringify(hello()));
    ws.onmessage = (event) => {
      const m = JSON.parse(event.data);
      if (m.type === "joined" || m.type === "host") {
        ready = true;
        wait = 500;
      }
      onMessage(m);
      if (ready && queue.length) {
        queue.forEach((x) => ws.send(x));
        queue = [];
      }
    };
    ws.onclose = () => {
      ready = false;
      if (closed) return;
      onTrouble();
      setTimeout(() => { if (!closed) open(); }, wait + Math.random() * 400);
      wait = Math.min(8000, wait * 2);
    };
  };
  open();
  return {
    send(message) {
      const text = JSON.stringify(message);
      if (ready && ws.readyState === 1) ws.send(text);
      else queue.push(text);
    },
    close() {
      closed = true;
      ws.close();
    },
  };
}

const roomOpen = async (code) => (await api(`rooms/${cleanCode(code)}`)).open;

export function hostStore({ load, save, clear }) {
  let conn = null;
  let room = null;
  let players = new Map();
  let on = {};

  const connect = ({ code, key }) => new Promise((resolve, reject) => {
    conn?.close();
    conn = link(code, () => ({ type: "host", key }), (m) => {
      if (m.type === "host") {
        room = m.room;
        players = new Map(m.players.map((p) => [p.id, p]));
        resolve();
        on.onPlayers?.([...players.values()]);
        on.onRoom?.(room);
      } else if (m.type === "room") {
        room = m.room;
        on.onRoom?.(room);
      } else if (m.type === "player") {
        players.set(m.player.id, m.player);
        on.onPlayers?.([...players.values()]);
      } else if (m.type === "gonePlayer") {
        players.delete(m.id);
        on.onPlayers?.([...players.values()]);
      } else if (m.type === "denied" || m.type === "gone") {
        conn.close();
        clear();
        reject(new Error("gone"));
      }
    }, () => on.onTrouble?.());
  });

  return {
    needsPin: true,
    watchHost: (handlers) => { on = handlers; },
    current: () => room,
    async open(lang, pin) {
      const access = await api("rooms", { lang, pin });
      save(access);
      await connect(access);
      return access.code;
    },
    async resume() {
      const access = load();
      if (!access?.code || !access.key) return "";
      if (!(await roomOpen(access.code))) { clear(); return ""; }
      try {
        await connect(access);
        return access.code;
      } catch (_err) {
        return "";
      }
    },
    advance: ({ phase, r }) => conn.send({ type: "next", phase, r }),
    setLang: (lang) => conn.send({ type: "lang", lang }),
    remove: (id) => conn.send({ type: "remove", id }),
    async finish() {
      conn.send({ type: "finish" });
      await new Promise((resolve) => setTimeout(resolve, 400));
      conn.close();
      clear();
      room = null;
    },
  };
}

export function playerStore({ load, save }) {
  let conn = null;
  let me = null;
  let onRoom = () => {};
  let onProblem = () => {};

  return {
    joined: () => Boolean(me?.in),
    progress: (r) => ({ done: Boolean(me?.played.includes(r)), run: me?.run || null }),
    watchRoom: (cb) => { onRoom = cb; },
    onProblem: (cb) => { onProblem = cb; },
    async join(code, name) {
      if (!(await roomOpen(code))) return "badCode";
      const known = load();
      me = { in: false, played: [], run: null, ...(known?.code === code ? { id: known.id, key: known.key } : {}) };
      conn?.close();
      return new Promise((resolve) => {
        conn = link(code, () => ({ type: "join", id: me.id, key: me.key, name }), (m) => {
          if (m.type === "joined") {
            Object.assign(me, { in: true, id: m.id, key: m.key, played: m.played, run: m.run });
            save({ code, id: m.id, key: m.key });
            resolve("");
          } else if (m.type === "result") me.played.push(m.r);
          else if (m.type === "room") {
            if (m.room.phase !== "round") me.run = null;
            onRoom(m.room);
          } else if (m.type === "problem") {
            me.in = false;
            conn.close();
            resolve(m.id);
            onProblem(m.id);
          } else if (m.type === "gone") {
            conn.close();
            onRoom(null);
          }
        });
      });
    },
    step: (r, cell, t) => conn.send({ type: "step", r, cell, t }),
    // Das Ergebnis bildet der Server aus den Schritten.
    submit: () => {},
  };
}
