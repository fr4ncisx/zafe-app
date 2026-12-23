"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyPrivateLinkButton({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);

  async function handleCopy() {
    setError(false);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setError(true);
    }
  }

  return (
    <div className="relative flex flex-col gap-2 text-left">
      <div className="flex min-w-0 items-center gap-1 rounded-xl border border-border-control bg-white p-1.5">
        <input
          type="text"
          readOnly
          value={link}
          aria-label="Enlace privado"
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-11 min-w-0 flex-1 bg-transparent px-2.5 text-xs font-mono text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        />
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar enlace privado"
          title="Copiar enlace privado"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary-dark active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-lost-dark">
          No pudimos copiar el enlace. Podés seleccionarlo y copiarlo manualmente.
        </p>
      )}
      {copied ? (
        <p role="status" className="text-center text-xs font-semibold text-primary-dark">
          Enlace copiado al portapapeles.
        </p>
      ) : null}
    </div>
  );
}
