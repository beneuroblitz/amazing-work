import { mountHost } from "./host.js";
import { hostStore } from "./store.js";
import { keep } from "./local.js";

const access = keep(() => localStorage, "amazing_host_access");
const settings = keep(() => localStorage, "amazing_host_settings");
mountHost(document.getElementById("app"), {
  connect: async () => hostStore(access),
  lang: settings.load()?.lang || "de",
  joinUrl: (code) => `${location.origin}/live?r=${code}`,
  memory: { save: settings.save },
});
navigator.wakeLock?.request("screen").catch(() => {});
