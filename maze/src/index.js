import { cleanCode, makeCode } from "../public/core.js";
import { addDays, dayKey } from "../public/daily-core.js";
import { reminder } from "./reminder.js";
import { fail, json, random } from "./util.js";

export { Daily } from "./daily.js";
export { Guard } from "./guard.js";
export { Room } from "./room.js";

const KEEP_BOARD_DAYS = 30;

// Alle Objekte liegen in der EU. Der lokale Testserver kennt keine Regionen (LOCAL in .dev.vars).
const euOnly = (ns, env) => (env.LOCAL === "yes" ? ns : ns.jurisdiction("eu"));

async function body(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const text = await request.text();
  if (text.length > 60000) return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === "object" ? data : null;
  } catch (_err) {
    return null;
  }
}

async function api(request, env, url) {
  const pick = (ns, name) => {
    const place = euOnly(ns, env);
    return place.get(place.idFromName(name));
  };
  const parts = url.pathname.split("/").slice(2);
  const socket = request.headers.get("upgrade") === "websocket";
  const origin = request.headers.get("origin");
  // Andere Websites dürfen weder schreiben noch Verbindungen öffnen.
  if ((request.method !== "GET" || socket) && origin !== url.origin) return fail("origin", 403);
  const guard = pick(env.GUARD, `ip:${request.headers.get("cf-connecting-ip") || "local"}`);

  if (parts[0] === "rooms" && parts[2] === "ws" && socket) {
    const code = cleanCode(parts[1]);
    if (code.length !== 4) return fail("code", 404);
    if (!(await guard.allow(3000))) return fail("wait", 429);
    return pick(env.ROOM, code).fetch(request);
  }
  if (parts[0] === "rooms" && parts.length === 2 && request.method === "GET") {
    if (!(await guard.allow(3000))) return fail("wait", 429);
    const code = cleanCode(parts[1]);
    return json({ open: code.length === 4 && (await pick(env.ROOM, code).exists()) });
  }

  if (request.method === "GET" && parts[0] === "daily" && parts[1] === "country") {
    return json({ country: request.cf?.country || null });
  }
  if (request.method === "GET" && parts[0] === "daily" && parts[1] === "reminder.ics") {
    return reminder(url.searchParams.get("lang"), url.origin);
  }
  if (request.method !== "POST") return fail("method", 405);
  const data = await body(request);
  if (!data) return fail("json");

  if (parts[0] === "rooms" && parts.length === 1) {
    if (!env.HOST_PIN) return fail("noPin", 503);
    const pin = await guard.pin(data.pin);
    if (pin !== "ok") return fail(pin === "wait" ? "wait" : "pin", pin === "wait" ? 429 : 403);
    const lang = ["de", "fr", "en"].includes(data.lang) ? data.lang : "de";
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = makeCode(random);
      const key = await pick(env.ROOM, code).open(lang);
      if (key) return json({ code, key });
    }
    return fail("code", 503);
  }

  if (parts[0] === "daily") {
    const today = dayKey();
    const key = data.key || today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key > today || key < addDays(today, -KEEP_BOARD_DAYS)) return fail("day");
    const daily = pick(env.DAILY, `day:${key}`);
    const answer = (result) => (result ? json(result) : fail("unknown", 409));
    if (parts[1] === "start") {
      if (key !== today) return fail("day");
      if (!(await guard.allow(3000))) return fail("wait", 429);
      return json(await daily.start(key));
    }
    // Wer kurz vor Mitternacht anfängt, darf das Rätsel zu Ende spielen.
    if (parts[1] === "again" && key >= addDays(today, -1)) return answer(await daily.again(key, data.id));
    if (parts[1] === "finish" && key >= addDays(today, -1)) return answer(await daily.finish(key, data.id, data.taps));
    if (parts[1] === "sign") {
      const outcome = await daily.sign(data.id, data.name, data.country);
      return outcome === "ok" ? json(await daily.board(data.id)) : fail(outcome, outcome === "name" ? 422 : 409);
    }
    if (parts[1] === "unsign") {
      await daily.unsign(data.id);
      return json(await daily.board(data.id));
    }
    if (parts[1] === "board") return json(await daily.board(data.id));
    if (parts[1] === "admin") {
      const pin = await guard.pin(data.pin);
      if (pin !== "ok") return fail(pin === "wait" ? "wait" : "pin", pin === "wait" ? 429 : 403);
      if (data.remove !== undefined) await daily.clearName(data.remove);
      return json(await daily.board(null, true));
    }
  }
  return fail("path", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await api(request, env, url);
    } catch (err) {
      console.error(err);
      return fail("server", 500);
    }
  },
};
