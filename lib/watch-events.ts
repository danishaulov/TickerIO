export interface WatchEvent {
  id: string;
  kind: "earnings" | "macro" | "inventory";
  title: string;
  at: string;
  allDay?: boolean;
  estimate?: boolean;
  source: string;
  href: string;
  symbols: string[];
  forecast?: string;
}
const escapeText = (value: string) => value.replace(/\\/g,"\\\\").replace(/\r?\n|\r/g,"\\n").replace(/([;,])/g,"\\$1");
const utc = (date: number | string) => new Date(date).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");

function fold(line: string) {
  const encoder = new TextEncoder();
  const sections: string[] = [];
  let part = "", bytes = 0;
  for (const character of line) {
    const next = encoder.encode(character).length;
    if (bytes + next > 75) {
      sections.push(part);
      part = " ";
      bytes = 1;
    }
    part += character;
    bytes += next;
  }
  return [...sections,part].join("\r\n");
}

export function calendarFile(event: WatchEvent, reminderMinutes: number, now = Date.now()) {
  const start = event.allDay ? "DTSTART;VALUE=DATE:" + event.at.replaceAll("-","") : "DTSTART:" + utc(event.at);
  return [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//MyTicker//Watchlist Events//HE","CALSCALE:GREGORIAN","BEGIN:VEVENT",
    "UID:"+escapeText(event.id)+"@ticker-io.vercel.app","DTSTAMP:"+utc(now),start,
    "SUMMARY:"+escapeText(event.title + (event.estimate ? " (משוער)" : "")),
    "DESCRIPTION:"+escapeText(event.source + "\n" + event.href),"URL:"+event.href,
    ...(event.estimate ? ["STATUS:TENTATIVE"] : []),
    "BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:-PT"+reminderMinutes+"M","DESCRIPTION:"+escapeText(event.title),
    "END:VALARM","END:VEVENT","END:VCALENDAR","",
  ].map(fold).join("\r\n");
}
