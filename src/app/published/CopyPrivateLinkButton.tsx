"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyPrivateLinkButton({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  }

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-2xl border border-borde bg-white p-2 shadow-2xs">
        <code className="flex-1 overflow-x-auto px-2 py-1 text-xs font-mono text-texto break-all select-all">
          {link}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar enlace privado"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary-dark active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {copied ? (
            <>
              <Check className="size-4" aria-hidden="true" />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="size-4" aria-hidden="true" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
      {copied ? (
        <p className="text-xs font-semibold text-primary-dark animate-fade-in text-center">
          Enlace copiado al portapapeles.
        </p>
      ) : null}
    </div>
  );
}
