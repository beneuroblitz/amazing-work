import { api } from "./store.js";
import { dayKey } from "./daily-core.js";
import { h } from "./dom.js";

// Namen aus der Tagesrangliste entfernen, geschützt durch die PIN der Spielleitung.
const root = document.getElementById("app");
const pin = h("input", { id: "pin", type: "password", autocomplete: "current-password" });
const day = h("input", { id: "day", type: "date", value: dayKey() });
const msg = h("p", { class: "msg", role: "alert" });
const list = h("ol", {});

async function load(remove) {
  msg.textContent = "";
  try {
    const board = await api("daily/admin", { pin: pin.value, key: day.value, ...(remove === undefined ? {} : { remove }) });
    list.replaceChildren(...board.top.map((x) => h("li", {},
      h("b", {}, String(x.rank)), h("span", {}, x.name), h("abbr", {}, x.country || ""),
      h("button", { type: "button", class: "quiet", onclick: () => load(x.no) }, "Entfernen"))));
    msg.textContent = board.top.length ? "" : "An diesem Tag steht niemand in der Rangliste.";
  } catch (err) {
    msg.textContent = { pin: "Diese PIN stimmt nicht.", wait: "Zu viele Versuche. Bitte warte eine Stunde.", day: "Ranglisten gibt es nur für die letzten 30 Tage." }[err.message]
      || "Das hat nicht geklappt. Bitte versuche es noch einmal.";
  }
}

root.append(h("h1", {}, "Rangliste verwalten"),
  h("form", { onsubmit: (event) => { event.preventDefault(); load(); } },
    h("label", { for: "pin" }, "PIN der Spielleitung"), pin,
    h("label", { for: "day" }, "Tag"), day, msg,
    h("button", { type: "submit", class: "main" }, "Rangliste laden")),
  h("section", { class: "world" }, list));
