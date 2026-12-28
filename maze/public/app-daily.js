import { embedCard, mountDaily } from "./daily.js";
import { api } from "./store.js";
import { keep } from "./local.js";

const saved = keep(() => localStorage, "amazing_daily_v2");
const root = document.getElementById("app");
const params = new URLSearchParams(location.search);
const lang = params.get("lang");

document.documentElement.classList.add("full");
if (window.top !== window) {
  // In einem fremden Rahmen vergisst Safari alles: nur eine Karte, gespielt wird im eigenen Fenster.
  const link = new URLSearchParams({ ...(lang ? { lang } : {}), site: lang === "en" ? "en" : "de" });
  embedCard(root, { lang, href: `/?${link}` });
} else mountDaily(root, {
  lang,
  // Nur bekannte Seiten, nie eine Adresse aus dem Link.
  site: ["de", "en"].find((x) => x === params.get("site")),
  remindUrl: (l) => `/api/daily/reminder.ics?lang=${l}`,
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
