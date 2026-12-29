export const PRIVACY_URL = "https://www.neuroblitz.de/de/dsvgo";
export const LANGS = ["de", "fr", "en"];

const T = {
  de: {
    join: "Mitspielen", code: "Code", name: "Dein Name", nameHint: "So stehst du auf der Leinwand.", privacy: "Datenschutz",
    joining: "Verbinde …", badCode: "Diesen Code gibt es gerade nicht.", needName: "Bitte gib einen Namen ein.",
    needCode: "Der Code hat vier Buchstaben.", offline: "Keine Verbindung. Bitte versuche es noch einmal.",
    removed: "Bitte wähle einen anderen Namen.", inGame: "Du bist dabei, {name}!",
    waitStart: "Gleich geht es los. Schau auf die Leinwand.", waitNext: "Du spielst ab der nächsten Runde mit.",
    howto: "Merke dir den Weg zur Glühbirne. Dann fahre ihn im Dunkeln mit dem Finger nach.",
    motto: "Bring Licht ins Dunkel", keep: "Merktrick für zu Hause: in Dreierstücke teilen, Bilder daraus machen, zu einer Geschichte verbinden.",
    ready: "Gleich leuchtet der Weg auf", memorise: "Merke dir den Weg", go: "Bring Licht ins Dunkel",
    wrong: "Falsches Feld", errors: "{n} Fehler", goal: "Licht an!", timeUp: "Zeit um",
    partial: "{p} von {s} Schritten", pts: "{n} Punkte", rank: "Platz {n}", of: "von {n}",
    lookUp: "Schau auf die Leinwand.", ended: "Das Spiel ist beendet. Danke fürs Mitspielen!",
    playedAs: "Dein Endstand", round: "Runde {n} von {m}", finale: "Finale, doppelte Punkte",
    // Leinwand
    title: "Amazing Maze Live", scan: "Scanne den Code und spiel mit", orOpen: "Oder öffne {url} und gib ein:",
    players: "{n} dabei", player1: "1 dabei", start: "Runde 1 starten", next: "Weiter", endRound: "Runde beenden",
    startRound: "Runde {n} starten", removeHint: "Klick auf einen Namen entfernt ihn.",
    inGoal: "{a} von {b} haben Licht gemacht", sec: "{n} s", results: "So lief Runde {n}",
    solved: "{n} % im Ziel", flawless: "{n} % ohne Fehler",
    tipTitle: "Der Merktrick", tip1: "Zerlege den Weg in Stücke aus drei Schritten.",
    tip2: "Mach aus jedem Stück ein Bild: eine Treppe, ein Haken, ein Blitz.",
    tip3: "Verbinde die Bilder zu einer kleinen Geschichte.", tipNext: "Runde 2 ist genauso schwer. Mal sehen, was der Trick bringt.",
    before: "Ohne Trick", after: "Mit Trick", compare: "Ohne Fehler ins Ziel", final: "Die Besten heute",
    finish: "Spiel beenden und Daten löschen", finished: "Alle Namen und Ergebnisse sind gelöscht.", again: "Neues Spiel",
    creating: "Spielraum wird geöffnet …", fullscreen: "Vollbild", noPlayers: "Noch niemand dabei",
    hostError: "Der Spielraum lässt sich nicht öffnen. Prüfe die Internetverbindung.",
    full: "Der Spielraum ist voll.", openRoom: "Spielraum öffnen", pin: "PIN der Spielleitung",
    pinError: "Diese PIN stimmt nicht.", waitError: "Zu viele Versuche. Bitte warte eine Stunde.", noPinError: "In Cloudflare ist noch keine PIN (HOST_PIN) hinterlegt.",
    retry: "Noch einmal versuchen", lost: "Verbindung unterbrochen. Ich versuche es weiter.",
    confirmFinish: "Wirklich löschen?",
  },
  fr: {
    join: "Participer", code: "Code", name: "Ton nom", nameHint: "Il s’affichera sur le grand écran.", privacy: "Confidentialité",
    joining: "Connexion …", badCode: "Ce code n’existe pas en ce moment.", needName: "Indique un nom, s’il te plaît.",
    needCode: "Le code a quatre lettres.", offline: "Pas de connexion. Essaie encore une fois.",
    removed: "Choisis un autre nom, s’il te plaît.", inGame: "Tu participes, {name} !",
    waitStart: "Ça commence bientôt. Regarde le grand écran.", waitNext: "Tu joues dès la prochaine manche.",
    howto: "Mémorise le chemin vers l’ampoule. Puis retrace-le dans le noir avec le doigt.",
    motto: "Apporte la lumière dans le noir", keep: "L’astuce à emporter : découper en morceaux de trois, en faire des images, les relier en une histoire.",
    ready: "Le chemin va s’allumer", memorise: "Mémorise le chemin", go: "Apporte la lumière",
    wrong: "Mauvaise case", errors: "Erreurs : {n}", goal: "Lumière !", timeUp: "Temps écoulé",
    partial: "{p} pas sur {s}", pts: "{n} points", rank: "Place {n}", of: "sur {n}",
    lookUp: "Regarde le grand écran.", ended: "Le jeu est terminé. Merci d’avoir joué !",
    playedAs: "Ton résultat final", round: "Manche {n} sur {m}", finale: "Finale, points doublés",
    title: "Amazing Maze Live", scan: "Scanne le code et joue avec nous", orOpen: "Ou ouvre {url} et saisis :",
    players: "{n} dans la partie", player1: "1 dans la partie", start: "Lancer la manche 1", next: "Continuer", endRound: "Terminer la manche",
    startRound: "Lancer la manche {n}", removeHint: "Un clic sur un nom le retire.",
    inGoal: "{a} sur {b} ont allumé la lumière", sec: "{n} s", results: "Résultats de la manche {n}",
    solved: "{n} % à l’arrivée", flawless: "{n} % sans erreur",
    tipTitle: "L’astuce de mémoire", tip1: "Découpe le chemin en morceaux de trois pas.",
    tip2: "Fais de chaque morceau une image : un escalier, un crochet, un éclair.",
    tip3: "Relie les images en une petite histoire.", tipNext: "La manche 2 est tout aussi difficile. Voyons ce que l’astuce apporte.",
    before: "Sans astuce", after: "Avec astuce", compare: "Arrivée sans erreur", final: "Le palmarès du jour",
    finish: "Terminer et effacer les données", finished: "Tous les noms et résultats sont effacés.", again: "Nouvelle partie",
    creating: "Ouverture de la salle …", fullscreen: "Plein écran", noPlayers: "Personne pour l’instant",
    hostError: "Impossible d’ouvrir la salle. Vérifie la connexion internet.",
    full: "La salle est complète.", openRoom: "Ouvrir la salle", pin: "Code PIN de l’animation",
    pinError: "Ce code PIN est incorrect.", waitError: "Trop d’essais. Attends une heure.", noPinError: "Aucun code PIN (HOST_PIN) n’est encore défini dans Cloudflare.",
    retry: "Réessayer", lost: "Connexion interrompue. Nouvelle tentative en cours.",
    confirmFinish: "Vraiment effacer ?",
  },
  en: {
    join: "Join", code: "Code", name: "Your name", nameHint: "This is how you appear on the big screen.", privacy: "Privacy",
    joining: "Connecting …", badCode: "This code doesn’t exist right now.", needName: "Please enter a name.",
    needCode: "The code has four letters.", offline: "No connection. Please try again.",
    removed: "Please choose a different name.", inGame: "You’re in, {name}!",
    waitStart: "Starting soon. Watch the big screen.", waitNext: "You’ll join from the next round.",
    howto: "Memorise the path to the light bulb. Then trace it in the dark with your finger.",
    motto: "Bring light into the dark", keep: "Take the trick home: split into threes, turn them into pictures, link them into a story.",
    ready: "The path is about to light up", memorise: "Memorise the path", go: "Bring light into the dark",
    wrong: "Wrong square", errors: "Mistakes: {n}", goal: "Lights on!", timeUp: "Time’s up",
    partial: "{p} of {s} steps", pts: "{n} points", rank: "Place {n}", of: "of {n}",
    lookUp: "Look at the big screen.", ended: "The game is over. Thanks for playing!",
    playedAs: "Your final result", round: "Round {n} of {m}", finale: "Final, double points",
    title: "Amazing Maze Live", scan: "Scan the code and join in", orOpen: "Or open {url} and enter:",
    players: "{n} playing", player1: "1 playing", start: "Start round 1", next: "Continue", endRound: "End round",
    startRound: "Start round {n}", removeHint: "Click a name to remove it.",
    inGoal: "{a} of {b} switched the light on", sec: "{n} s", results: "How round {n} went",
    solved: "{n}% finished", flawless: "{n}% without mistakes",
    tipTitle: "The memory trick", tip1: "Split the path into pieces of three steps.",
    tip2: "Turn each piece into a picture: a staircase, a hook, a lightning bolt.",
    tip3: "Link the pictures into a little story.", tipNext: "Round 2 is just as hard. Let’s see what the trick does.",
    before: "Without the trick", after: "With the trick", compare: "Finished without mistakes", final: "Today’s best",
    finish: "End game and delete data", finished: "All names and results are deleted.", again: "New game",
    creating: "Opening the room …", fullscreen: "Full screen", noPlayers: "Nobody here yet",
    hostError: "The room can’t be opened. Check the internet connection.",
    full: "The room is full.", openRoom: "Open the room", pin: "Host PIN",
    pinError: "That PIN is wrong.", waitError: "Too many attempts. Please wait an hour.", noPinError: "No PIN (HOST_PIN) has been set in Cloudflare yet.",
    retry: "Try again", lost: "Connection interrupted. Still trying.",
    confirmFinish: "Really delete?",
  },
};

export function translator(lang) {
  const dict = T[lang] || T.de;
  return (key, vars = {}) => (dict[key] ?? key).replace(/\{(\w+)\}/g, (_m, k) => vars[k] ?? "");
}

export function browserLang(list = navigator.languages || [navigator.language]) {
  return list.map((l) => String(l).slice(0, 2).toLowerCase()).find((l) => LANGS.includes(l)) || "en";
}

export function formatNumber(value, lang, digits = 0) {
  return value.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const dictionaries = T;
