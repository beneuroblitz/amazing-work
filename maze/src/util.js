export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

export const fail = (error, status = 400) => json({ error }, status);

export const token = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_");
};

// Zufall aus der Kryptobibliothek, nicht vorhersagbar.
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export async function sha(text) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

// Vergleich über Hashes: Die Dauer verrät nichts über den richtigen Wert.
export async function same(a, b) {
  const [x, y] = await Promise.all([sha(String(a)), sha(String(b))]);
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

const BLOCKED = /(hitler|nazi|n[i1]gg|f[o0]tze|hurens|arschl|wichs|fuck|cunt|bitch|putain|salope|encul|p[e3]d[o0]|kkk|1488)/i;

// Anzeigename: ohne Steuerzeichen, Links und grobe Beleidigungen. null, wenn unbrauchbar.
export function safeName(text, max = 16) {
  const name = String(text ?? "").normalize("NFKC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  if (!name || !/[\p{L}\p{N}]/u.test(name)) return null;
  if (/https?:|www\.|\.(com|de|net|org|ru)\b/i.test(name) || BLOCKED.test(name.replace(/[\s._-]/g, ""))) return null;
  return name;
}
