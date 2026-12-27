// Öffentliche Web-Konfiguration des Firebase-Projekts. Kein Geheimnis: Den Zugriff regelt firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDPvISTnTBqb0--rE70NcoqW6QUPBQR4tA",
  authDomain: "amazing-81108.firebaseapp.com",
  projectId: "amazing-81108",
  storageBucket: "amazing-81108.firebasestorage.app",
  messagingSenderId: "491775955921",
  appId: "1:491775955921:web:f47c19b3a8287c9db746f0",
};

// Für Tests gegen die lokalen Firebase-Emulatoren: ?emulator=1 auf localhost.
export const USE_EMULATOR =
  location.hostname === "localhost" && new URLSearchParams(location.search).has("emulator");
