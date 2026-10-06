"use client";

import { useState } from "react";

import { useAccount } from "@/components/account/AccountProvider";

type State = "idle" | "loading" | "error" | "done";

/**
 * Reveals the contact of a listing on demand.
 *
 * The value is fetched from the server after an explicit click, so it never
 * travels with the page and never reaches a shared cache.
 */
export function ContactReveal({ listingId }: { listingId: string }) {
  const [state, setState] = useState<State>("idle");
  const [contact, setContact] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { openAccount } = useAccount();

  async function reveal() {
    setState("loading");
    setMessage(null);

    try {
      const response = await fetch(`/api/contact/${listingId}`, {
        method: "POST",
      });

      if (response.status === 429) {
        setState("error");
        setMessage("Pediste demasiados contactos en poco tiempo. Probá en un rato.");

        return;
      }

      /*
        The gate, answered with the dialog rather than with a sentence. Nothing is
        lost by opening it: the button is right there when the dialog closes, and
        the caller presses it again signed in.
      */
      if (response.status === 401) {
        setState("idle");

        openAccount(
          "Para ver el contacto necesitamos que entres a tu cuenta. Después volvés a apretar el botón y te lo mostramos.",
        );

        return;
      }

      if (!response.ok) {
        setState("error");
        setMessage("No pudimos mostrar el contacto ahora.");

        return;
      }

      const payload = (await response.json()) as { contact: string };

      setContact(payload.contact);
      setState("done");
    } catch {
      setState("error");
      setMessage("Falló la petición. Revisá tu conexión.");
    }
  }

  async function copy() {
    if (!contact) {
      return;
    }

    try {
      await navigator.clipboard.writeText(contact);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (state === "done" && contact) {
    return (
      <div className="flex flex-col gap-3 rounded-card border border-hoja-dark/40 bg-hoja-dark/5 p-4">
        <p className="text-sm font-medium text-texto">Contacto del aviso</p>
        <p className="break-all text-lg font-semibold text-texto">{contact}</p>
        <div>
          <button
            type="button"
            onClick={copy}
            className="rounded-full border border-borde bg-white px-4 py-1.5 text-sm font-medium text-texto hover:bg-durazno/10"
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={reveal}
        disabled={state === "loading"}
        aria-busy={state === "loading"}
        className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-70"
      >
        {state === "loading" ? "Mostrando…" : "Ver contacto"}
      </button>
      <p aria-live="polite" className="text-sm text-texto/70">
        {message ??
          "El contacto está cifrado. Solo se muestra cuando vos lo pedís."}
      </p>
    </div>
  );
}
