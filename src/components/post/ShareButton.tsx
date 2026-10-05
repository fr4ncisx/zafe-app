"use client";

import { useState } from "react";

/**
 * Share control: the native sheet on phones, the clipboard everywhere else.
 */
export function ShareButton({ title, url }: { title: string; url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        setState("idle");

        return;
      } catch {
        // The user dismissed the sheet, or the platform refused it.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={share}
        className="rounded-full border border-borde bg-white px-5 py-2 text-sm font-medium text-texto hover:bg-durazno/10"
      >
        Compartir
      </button>
      <span aria-live="polite" className="text-sm text-texto/70">
        {state === "copied"
          ? "Link copiado."
          : state === "error"
            ? "No pudimos compartir. Copiá la dirección del navegador."
            : ""}
      </span>
    </div>
  );
}
