"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

/**
 * Share control: the native sheet on phones, the clipboard everywhere else.
 */
export function ShareButton({
  title,
  url,
  compact = false,
  onShare,
}: {
  title: string;
  url: string;
  compact?: boolean;
  onShare?: () => void;
}) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        setState("idle");
        onShare?.();
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      onShare?.();
    } catch {
      setState("error");
    }
  }

  return (
    <div className={compact ? "contents" : "flex items-center gap-3"}>
      <button
        type="button"
        onClick={share}
        className={
          compact
            ? "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-full border border-white/30 bg-black/30 px-2 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-white"
            : "inline-flex min-h-12 items-center justify-center gap-2 rounded-card border border-border bg-white px-5 py-3 text-base font-semibold text-foreground hover:bg-clover-accent/10"
        }
      >
        <Share2 aria-hidden="true" size={18} />
        <span>{compact ? "Compartir" : "Compartir"}</span>
      </button>
      <span aria-live="polite" className={compact ? "sr-only" : "text-sm text-foreground/80"}>
        {state === "copied"
          ? "Link copiado."
          : state === "error"
            ? "No pudimos compartir. Copiá la dirección del navegador."
            : ""}
      </span>
    </div>
  );
}
