import { mountDaily } from "./daily.js";
import { api } from "./store.js";
import { keep } from "./local.js";

const saved = keep(() => localStorage, "amazing_daily_v2");
mountDaily(document.getElementById("app"), {
  lang: new URLSearchParams(location.search).get("lang"),
  shareUrl: `${location.origin}/`,
  store: { load: () => saved.load() || {}, save: saved.save },
  server: {
    start: () => api("daily/start", {}),
    again: (key, id) => api("daily/again", { key, id }),
    finish: (key, id, taps) => api("daily/finish", { key, id, taps }),
    board: (key, id) => api("daily/board", { key, id }),
    sign: (key, id, name, country) => api("daily/sign", { key, id, name, country }),
    unsign: (key, id) => api("daily/unsign", { key, id }),
    country: async () => (await api("daily/country")).country,
  },
});
