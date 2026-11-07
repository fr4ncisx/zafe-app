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
    } catch { setCopied(false); setError(true); }
  }

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-borde bg-white p-2 shadow-2xs sm:flex-row sm:items-center">
        <code tabIndex={0} onFocus={(event) => { const selection = window.getSelection(); const range = document.createRange(); range.selectNodeContents(event.currentTarget); selection?.removeAllRanges(); selection?.addRange(range); }} className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-2 py-2 text-xs font-mono text-texto select-all focus-visible:outline-2 focus-visible:outline-primary">
          {link}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copiar enlace privado"
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-primary-dark active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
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
      {error && <p role="alert" className="text-sm text-red-700">No pudimos copiar el enlace. Podés seleccionarlo y copiarlo manualmente.</p>}
      {copied ? (
        <p className="text-xs font-semibold text-primary-dark animate-fade-in text-center">
          Enlace copiado al portapapeles.
        </p>
      ) : null}
    </div>
  );
}
