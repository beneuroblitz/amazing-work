# Amazing Maze Live

Gedächtnisspiel für Auftritte. Das Publikum scannt einen QR-Code, merkt sich den Weg zu einer Glühbirne und fährt ihn im Dunkeln auf dem Handy nach. Wer ankommt, macht Licht: Auf der Leinwand wird das Feld mit jedem Zieleinlauf heller. Sie zeigt außerdem Uhr, Zieleinläufe und Rangliste.

| Seite | Wofür |
| --- | --- |
| `live/host.html` | Leinwand und Steuerung, am Laptop öffnen |
| `live/` | Handy-Ansicht, hierhin führt der QR-Code |
| `live/demo.html` | Beides nebeneinander mit erfundenen Mitspielern, ohne Firebase |
| `live/daily.html` | Das tägliche Rätsel für die Website |
| `live/daily-demo.html` | Tagesrätsel mit wählbarem Wochentag, speichert nichts |

## Tägliches Rätsel

Jeden Tag um Mitternacht (Ortszeit) gibt es einen neuen Weg, für alle denselben: montags 8 Schritte, sonntags 20. Nr. 1 ist der 28.12.2026. Es braucht weder Login noch Firebase. Serie und Ergebnis liegen nur im Browser des Spielers. Schwierigkeit je Wochentag steht in `daily-core.js`, Texte und Merktipps in `daily-i18n.js`.

Einbetten, mit fester Sprache über `lang=de`, `fr` oder `en`:

```html
<iframe src="https://beneuroblitz.github.io/amazing-work/live/daily.html?lang=de"
  title="Amazing Maze" allow="web-share; clipboard-write" width="100%" height="820" style="border:0"></iframe>
```

Manche Browser löschen gespeicherte Daten eingebetteter Seiten früher. Für eine verlässliche Serie ist ein direkter Link besser.

## Ablauf des Live-Spiels

1. Lobby mit QR-Code. Ein Klick auf einen Namen entfernt ihn.
2. Runde 1: 9 Schritte.
3. Merktrick auf der Leinwand, Zeit für die Moderation.
4. Runde 2: genauso schwer. Danach der Vergleich „ohne Trick / mit Trick“.
5. Runde 3 mit 13 Schritten, danach das Finale mit 17 Schritten und doppelten Punkten.

Weiter geht es mit dem Knopf unten rechts, der Leertaste, der Pfeiltaste rechts oder einem Presenter. Eine Runde endet von selbst, wenn alle fertig sind oder die Zeit um ist. Wird die Leinwand neu geladen, läuft das Spiel weiter.

Rundenplan und Punkte stehen in `core.js`, alle Texte (DE, FR, EN) in `i18n.js`.

## Einmalig in Firebase einrichten (Projekt amazing-81108)

1. Authentication, Sign-in method: „Anonym“ aktivieren.
2. Firestore, Regeln: bisherige Regeln sichern, dann den Inhalt von `firestore.rules` einfügen und veröffentlichen. Die Datei enthält auch Regeln für die Bestenliste des bisherigen Spiels.

## Vor jedem Auftritt

- Firebase erlaubt [100 neue Konten pro Stunde und IP-Adresse](https://firebase.google.com/docs/auth/limits). Im Saal-WLAN teilen sich alle Handys meist eine Adresse. Ab etwa 100 Personen vorher in den Einstellungen von Firebase Authentication eine vorübergehende Erhöhung planen.
- Mit dem WLAN und zwei Handys vor Ort einmal durchspielen.

## Daten

Gespeichert werden nur Spielname und Ergebnisse. „Spiel beenden und Daten löschen“ entfernt beides sofort. Wird der Knopf nicht gedrückt, bleiben die Daten liegen, außer in Firestore ist eine TTL-Regel für das Feld `expiresAt` der Sammlung `liveRooms` eingerichtet (sie löscht den Raum, nicht die Spielerliste).

## Testen

```bash
cd live && npm test
```

Mit lokalen Firebase-Emulatoren: `firebase emulators:start --project amazing-81108 --only auth,firestore`, dann `http://localhost:8080/live/host.html?emulator=1` öffnen.
