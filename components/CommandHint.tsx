"use client";

import { Command, Search } from "lucide-react";

export function CommandHint({ mobile = false }: { mobile?: boolean }) {
  function openSearch() {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
  }

  return mobile ? (
    <button type="button" onClick={openSearch} className="mobile-icon-button sm:hidden" aria-label="חיפוש מהיר" aria-haspopup="dialog">
      <Search size={20} aria-hidden="true" />
    </button>
  ) : (
    <button type="button" onClick={openSearch} aria-label="חיפוש מהיר" aria-haspopup="dialog"
      className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--fg)] sm:flex"
      title="חיפוש מהיר (Ctrl/⌘ K)">
      <Command size={13} aria-hidden="true" /><span aria-hidden="true">K</span>
    </button>
  );
}
