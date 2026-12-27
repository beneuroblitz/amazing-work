import { DurableObject } from "cloudflare:workers";
import { same } from "./util.js";

const HOUR = 3600e3;

// Bremse gegen Missbrauch, je IP-Adresse ein Objekt. Nichts wird gespeichert:
// Die Zähler stehen nur im Arbeitsspeicher und verschwinden von selbst.
export class Guard extends DurableObject {
  hits = [];
  misses = [];

  async allow(limit) {
    const now = Date.now();
    this.hits = this.hits.filter((t) => t > now - HOUR);
    if (this.hits.length >= limit) return false;
    this.hits.push(now);
    return true;
  }

  // "ok", "wrong" oder "wait" nach zu vielen falschen Versuchen.
  async pin(given) {
    const now = Date.now();
    this.misses = this.misses.filter((t) => t > now - HOUR);
    if (this.misses.length >= 8) return "wait";
    if (this.env.HOST_PIN && (await same(given ?? "", this.env.HOST_PIN))) return "ok";
    this.misses.push(now);
    return "wrong";
  }
}
