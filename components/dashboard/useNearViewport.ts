"use client";

import { useEffect, useState } from "react";

/** Start a section's query shortly before it enters view, including hash navigation. */
export function useNearViewport() {
  const [section, setSection] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!section || ready) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "320px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, [section, ready]);

  return [setSection, ready] as const;
}
