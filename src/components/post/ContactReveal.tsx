"use client";

import { useCallback, useEffect, useState } from "react";

import { useAccount } from "@/components/account/AccountProvider";
import {
  CONTACT_LABEL,
  instagramUrl,
  mailtoUrl,
  whatsappUrl,
} from "@/lib/contact";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type State = "idle" | "loading" | "error" | "done";

export function ContactReveal({
  listingId,
  className = "",
  autoReveal = false,
}: {
  listingId: string;
  className?: string;
  autoReveal?: boolean;
}) {
  const [state, setState] = useState<State>("idle");
  const [contact, setContact] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [kind, setKind] = useState<"WHATSAPP" | "INSTAGRAM" | "EMAIL" | null>(null);
  const { openAccount } = useAccount();

  const reveal = useCallback(async () => {
    setState("loading");
    setMessage(null);

    const supabase = createSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setState("idle");
      openAccount(
        "Para ver el contacto necesitamos que entres a tu cuenta. Después volvés a apretar el botón y te lo mostramos.",
      );
      return;
    }

    try {
      const response = await fetch(`/api/contact/${listingId}`, {
        method: "POST",
      });

      if (response.status === 429) {
        setState("error");
        setMessage("Pediste demasiados contactos en poco tiempo. Probá en un rato.");

        return;
      }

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

      const payload = (await response.json()) as {
        contact: string;
        contactKind: "WHATSAPP" | "INSTAGRAM" | "EMAIL" | null;
      };

      setContact(payload.contact);
      setKind(payload.contactKind);
      setState("done");
    } catch {
      setState("error");
      setMessage("Falló la petición. Revisá tu conexión.");
    }
  }, [listingId, openAccount]);

  useEffect(() => {
    let ignore = false;

    if (autoReveal && state === "idle") {
      void (async () => {
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getSession();
        if (ignore) return;
        if (!data?.session) {
          openAccount(
            "Para ver el contacto necesitamos que entres a tu cuenta. Después volvés a apretar el botón y te lo mostramos.",
          );
          return;
        }

        try {
          const res = await fetch(`/api/contact/${listingId}`, { method: "POST" });
          if (ignore) return;
          if (res.status === 429) {
            setState("error");
            setMessage("Pediste demasiados contactos en poco tiempo. Probá en un rato.");
            return;
          }
          if (res.status === 401) {
            openAccount(
              "Para ver el contacto necesitamos que entres a tu cuenta. Después volvés a apretar el botón y te lo mostramos.",
            );
            return;
          }
          if (!res.ok) {
            setState("error");
            setMessage("No pudimos mostrar el contacto ahora.");
            return;
          }
          const payload = (await res.json()) as {
            contact: string;
            contactKind: "WHATSAPP" | "INSTAGRAM" | "EMAIL" | null;
          };
          if (ignore) return;
          setContact(payload.contact);
          setKind(payload.contactKind);
          setState("done");
        } catch {
          if (!ignore) {
            setState("error");
            setMessage("Falló la petición. Revisá tu conexión.");
          }
        }
      })();
    }

    return () => {
      ignore = true;
    };
  }, [autoReveal, listingId, openAccount, state]);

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
    const href =
      kind === "WHATSAPP"
        ? whatsappUrl(contact)
        : kind === "INSTAGRAM"
          ? instagramUrl(contact)
          : kind === "EMAIL"
            ? mailtoUrl(contact)
            : null;

    const action =
      kind === "WHATSAPP"
        ? "Escribir por WhatsApp"
        : kind === "INSTAGRAM"
          ? "Abrir en Instagram"
          : kind === "EMAIL"
            ? "Escribir un correo"
            : null;

    return (
      <div className="flex flex-col gap-3 rounded-card border border-hoja-dark/40 bg-hoja-dark/5 p-4">
        <p className="text-sm font-medium text-texto">
          Contacto del aviso{kind ? ` por ${CONTACT_LABEL[kind]}` : ""}
        </p>

        <p className="break-all text-lg font-semibold text-texto">{contact}</p>

        <div className="flex flex-wrap gap-2">
          {href && action ? (
            <a
              href={href}
              {...(kind === "EMAIL" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              className="rounded-full bg-hoja-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-hoja focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hoja-dark"
            >
              {action}
            </a>
          ) : null}

          <button
            type="button"
            onClick={copy}
            className="rounded-full border border-borde bg-white px-4 py-2 text-sm font-medium text-texto transition-colors hover:bg-durazno/10"
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>

        {!kind ? (
          <p className="text-sm text-texto/70">
            Esta persona no dijo por dónde prefiere que le escriban.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <button
        type="button"
        onClick={reveal}
        disabled={state === "loading"}
        aria-busy={state === "loading"}
        className="min-h-14 w-full rounded-card bg-primary px-6 py-4 text-lg font-semibold text-white shadow-float transition-colors hover:bg-primary-dark disabled:opacity-70"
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
