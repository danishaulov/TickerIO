"use client";

import { useSyncExternalStore } from "react";

// Matches Tailwind's sm breakpoint used by the header tape and quote sparkline.
const desktopQuery = "(min-width: 40rem)";
const isDesktop = () => window.matchMedia(desktopQuery).matches;
const serverSnapshot = () => false;

function subscribeToWidth(notify: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function useDesktopLayout() {
  return useSyncExternalStore(subscribeToWidth, isDesktop, serverSnapshot);
}
