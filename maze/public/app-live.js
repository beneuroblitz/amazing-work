import { mountPlayer } from "./player.js";
import { playerStore } from "./store.js";
import { cleanCode } from "./core.js";
import { keep } from "./local.js";

// Nach einem Neuladen spielt dasselbe Handy unter demselben Namen weiter.
const form = keep(() => sessionStorage, "amazing_live_form");
const access = keep(() => sessionStorage, "amazing_live_access");
const saved = form.load() || {};
const code = cleanCode(new URLSearchParams(location.search).get("r")) || saved.code || "";
mountPlayer(document.getElementById("app"), {
  connect: async () => playerStore(access),
  code,
  name: saved.code === code ? saved.name : "",
  memory: { save: form.save, clear: () => { form.clear(); access.clear(); } },
});

const awake = () => navigator.wakeLock?.request("screen").catch(() => {});
document.addEventListener("pointerdown", awake, { once: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) awake(); });
