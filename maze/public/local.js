// Kleiner Speicher im Browser, der auch bei gesperrtem Speicher nicht abbricht.
export function keep(area, key) {
  return {
    load() { try { return JSON.parse(area().getItem(key)) || null; } catch (_err) { return null; } },
    save(data) { try { area().setItem(key, JSON.stringify(data)); } catch (_err) { /* privates Fenster */ } },
    clear() { try { area().removeItem(key); } catch (_err) { /* privates Fenster */ } },
  };
}
