export const DESKS = { israel: "ישראל", world: "שווקים בעולם", crypto: "קריפטו", commodities: "סחורות" } as const;
export type Desk = keyof typeof DESKS;

export function isDesk(value: string): value is Desk {
  return Object.hasOwn(DESKS, value);
}

export const israelNewsTime = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "Asia/Jerusalem",
});
