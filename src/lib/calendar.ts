export type CalendarEvent = {
  uid: string;
  title: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  location: string | null;
  description: string | null;
  url: string | null;
};

export function buildICalendar(calendarName: string, events: CalendarEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AthleteVault//Schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeICalendarText(calendarName)}`,
    ...events.flatMap((event) => buildEventLines(event)),
    "END:VCALENDAR"
  ];

  return `${lines.flatMap(foldICalendarLine).join("\r\n")}\r\n`;
}

function buildEventLines(event: CalendarEvent) {
  return [
    "BEGIN:VEVENT",
    `UID:${escapeICalendarText(event.uid)}`,
    `DTSTAMP:${formatICalendarDate(event.createdAt)}`,
    `DTSTART:${formatICalendarDate(event.startsAt)}`,
    `DTEND:${formatICalendarDate(event.endsAt)}`,
    `SUMMARY:${escapeICalendarText(event.title)}`,
    event.location ? `LOCATION:${escapeICalendarText(event.location)}` : null,
    event.description ? `DESCRIPTION:${escapeICalendarText(event.description)}` : null,
    event.url ? `URL:${event.url}` : null,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE",
    "END:VEVENT"
  ].filter((line): line is string => Boolean(line));
}

function formatICalendarDate(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeICalendarText(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}

function foldICalendarLine(line: string) {
  const segments: string[] = [];
  let segment = "";

  for (const character of line) {
    if (segment && byteLength(`${segment}${character}`) > 75) {
      segments.push(segment);
      segment = ` ${character}`;
      continue;
    }

    segment += character;
  }

  segments.push(segment);
  return segments;
}

function byteLength(value: string) {
  return new TextEncoder().encode(value).length;
}
