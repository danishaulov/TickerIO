import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { WatchCalendar } from "@/components/calendar/WatchCalendar";
import "./calendar.css";

export const metadata: Metadata = {title:"יומן שוק | MyTicker",description:"תאריכי דוחות, החלטות ריבית ודוחות מלאי לפי שעון ישראל."};

export default function CalendarPage() {
  return <><SiteHeader showTape={false} /><WatchCalendar /></>;
}
