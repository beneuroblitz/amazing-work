import { FIREBASE_CONFIG, USE_EMULATOR } from "./config.js";
import { makeCode } from "./core.js";

// Beide Speicher bieten dieselben Funktionen:
// Leinwand: open(lang), resume(code), update(patch), watchPlayers(cb), finish()
// Handy:    id(), join(code, name), watchRoom(cb), submit(r, result)

const ROOM_HOURS = 12;

export async function firebaseStore(onTrouble = () => {}) {
  const fb = window.firebase;
  if (!fb?.initializeApp) throw new Error("sdk");
  // Eigener App-Name: Die Anmeldung vermischt sich nicht mit dem bisherigen Spiel.
  const app = fb.initializeApp(FIREBASE_CONFIG, "amazing-live");
  const auth = app.auth();
  const db = app.firestore();
  if (USE_EMULATOR) {
    auth.useEmulator("http://localhost:9099", { disableWarnings: true });
    db.useEmulator("localhost", 8085);
  }
  await new Promise((resolve) => {
    const stop = auth.onAuthStateChanged(() => { stop(); resolve(); });
  });
  const user = auth.currentUser || (await auth.signInAnonymously()).user;
  const { FieldValue, Timestamp } = fb.firestore;
  let room = null;

  const players = () => room.collection("players");

  return {
    id: () => user.uid,

    async open(lang) {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const code = makeCode();
        const ref = db.collection("liveRooms").doc(code);
        try {
          await ref.set({
            hostUid: user.uid, lang, phase: "lobby", r: 0, path: [], ranks: {}, removed: [],
            createdAt: FieldValue.serverTimestamp(),
            expiresAt: Timestamp.fromMillis(Date.now() + ROOM_HOURS * 3600e3),
          });
          room = ref;
          return code;
        } catch (err) {
          // Ein belegter Code wird von den Regeln abgelehnt: neuen Code versuchen.
          if (err.code !== "permission-denied" || attempt === 5) throw err;
        }
      }
      throw new Error("code");
    },
    async resume(code) {
      const ref = db.collection("liveRooms").doc(code);
      const snap = await ref.get();
      if (!snap.exists || snap.data().hostUid !== user.uid) return null;
      room = ref;
      return snap.data();
    },
    update: (patch) => room.update(patch),
    watchPlayers: (cb) =>
      players().onSnapshot(
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        onTrouble
      ),
    async finish() {
      const snap = await players().get();
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = db.batch();
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await room.delete();
      room = null;
    },

    async join(code, name) {
      const ref = db.collection("liveRooms").doc(code);
      const snap = await ref.get();
      if (!snap.exists) return false;
      room = ref;
      const mine = players().doc(user.uid);
      if ((await mine.get()).exists) await mine.update({ name });
      else await mine.set({ name, results: {}, joinedAt: FieldValue.serverTimestamp() });
      return true;
    },
    watchRoom: (cb) => room.onSnapshot((snap) => cb(snap.exists ? snap.data() : null), onTrouble),
    submit: (r, result) => players().doc(user.uid).update({ [`results.${r}`]: result }),
  };
}

// Alles in einer Seite, ohne Internet: für die Demo.
export function memoryHub() {
  let room = null;
  const players = new Map();
  const roomCbs = new Set();
  const playerCbs = new Set();
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const tellRoom = () => roomCbs.forEach((cb) => cb(room && copy(room)));
  const tellPlayers = () => playerCbs.forEach((cb) => cb([...players].map(([id, p]) => ({ id, ...copy(p) }))));
  const watch = (set, cb, tell) => {
    set.add(cb);
    tell();
    return () => set.delete(cb);
  };

  return (id) => ({
    id: () => id,
    async open(lang) {
      room = { hostUid: id, lang, phase: "lobby", r: 0, path: [], ranks: {}, removed: [] };
      tellRoom();
      return "DEMO";
    },
    resume: async () => room && copy(room),
    async update(patch) {
      Object.assign(room, copy(patch));
      tellRoom();
    },
    watchPlayers: (cb) => watch(playerCbs, cb, tellPlayers),
    async finish() {
      players.clear();
      room = null;
      tellPlayers();
      tellRoom();
    },
    async join(_code, name) {
      if (!room) return false;
      players.set(id, { name, results: players.get(id)?.results || {} });
      tellPlayers();
      return true;
    },
    watchRoom: (cb) => watch(roomCbs, cb, tellRoom),
    async submit(r, result) {
      const p = players.get(id);
      if (!p) return;
      p.results[r] = result;
      tellPlayers();
    },
  });
}
