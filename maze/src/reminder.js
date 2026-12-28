import { dayKey } from "../public/daily-core.js";

const TEXT = {
  de: ["Amazing Maze: Bring Licht ins Dunkel", "Das neue Rätsel wartet"],
  fr: ["Amazing Maze : apporte la lumière", "Le nouveau défi t’attend"],
  en: ["Amazing Maze: bring light into the dark", "The new puzzle is waiting"],
};

// Kalendereintrag, täglich um 9 Uhr Ortszeit. Es wird nichts über die Person gespeichert.
export function reminder(lang, origin) {
  const known = Object.hasOwn(TEXT, lang) ? lang : "de";
  const [title, note] = TEXT[known];
  const day = dayKey().replaceAll("-", "");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Neuroblitz//Amazing Maze//DE", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:amazing-maze-daily@neuroblitz.de", `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T090000`, "DURATION:PT5M", "RRULE:FREQ=DAILY", "TRANSP:TRANSPARENT",
    `SUMMARY:${title}`, `DESCRIPTION:${note}`, `URL:${origin}/?lang=${known}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ];
  return new Response(lines.join("\r\n"), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": "inline; filename=amazing-maze.ics", "cache-control": "no-store" },
  });
}
