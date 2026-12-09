/**
 * Forex Factory weekly economic calendar via the public faireconomy JSON feed.
 * Drives the macro "event risk" rail — high-impact events move every market.
 */

import { translateFields } from "@/lib/ai/translate";
import { calendarNames } from "@/lib/i18n/market-text";
import { z } from "zod";
import { fetchJson } from "@/lib/cache";
import type { CalendarEvent } from "@/lib/types";

const schema = z.array(
  z.object({
    title: z.string(),
    country: z.string(),
    date: z.string(),
    impact: z.string(),
    forecast: z.string().optional().default(""),
    previous: z.string().optional().default(""),
  }),
);

function normImpact(s: string): CalendarEvent["impact"] {
  const v = s.toLowerCase();
  if (v.includes("high")) return "High";
  if (v.includes("medium")) return "Medium";
  if (v.includes("holiday")) return "Holiday";
  return "Low";
}

export async function getEconomicCalendar(): Promise<CalendarEvent[]> {
  const raw = await fetchJson<unknown>(
    "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
  );
  const parsed = schema.parse(raw).filter(e => ["High", "Medium"].includes(normImpact(e.impact)) || /^(?:crude oil inventories|natural gas storage)$/i.test(e.title));
  const translations = await translateFields(parsed.filter(e => !calendarNames[e.title]).map(e => e.title));
  const currencies = new Intl.DisplayNames(["he"], { type: "currency", fallback: "code" });
  return parsed
    .map((e) => ({
      title: calendarNames[e.title] ?? translations.get(e.title) ?? e.title,
      originalTitle:e.title,
      currencyCode:e.country,
      country: /^[A-Z]{3}$/.test(e.country) ? currencies.of(e.country) ?? e.country : e.country,
      impact: normImpact(e.impact),
      date: e.date,
      forecast: e.forecast,
      previous: e.previous,
    }));
}
