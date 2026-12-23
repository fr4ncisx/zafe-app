"use client";

import { useCallback, useEffect, useState } from "react";

import { useAccount } from "@/components/account/AccountProvider";
import {
  CONTACT_LABEL,
  instagramUrl,
  mailtoUrl,
  whatsappUrl,
} from "@/lib/contact";

type State = "idle" | "loading" | "error" | "done";

export function ContactReveal({
  listingId,
  className = "",
  autoReveal = false,
  isOwner = false,
  initialContact = null,
  initialContactKind = null,
}: {
  listingId: string;
  className?: string;
  autoReveal?: boolean;
  isOwner?: boolean;
  initialContact?: string | null;
  initialContactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL" | null;
}) {
  const [state, setState] = useState<State>(initialContact ? "done" : "idle");
  const [contact, setContact] = useState<string | null>(initialContact);
  const [message, setMessage] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"copied" | "error">();
  const [kind, setKind] = useState<"WHATSAPP" | "INSTAGRAM" | "EMAIL" | null>(
    initialContactKind,
  );
  const { openAccount } = useAccount();

  const reveal = useCallback(async () => {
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

      if (response.status === 401) {
        setState("idle");
        openAccount(
          "Para ver el contacto necesitamos que entres a tu cuenta. Después volvés a apretar el botón y te lo mostramos.",
        );
        return;
      }

      if (!response.ok) {
        setState("error");
        setMessage(response.status === 404
          ? "El contacto de este aviso ya no está disponible."
          : "No pudimos mostrar el contacto ahora.");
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
        try {
          const res = await fetch(`/api/contact/${listingId}`, { method: "POST" });
          if (ignore) return;
          if (res.status === 429) {
            setState("error");
            setMessage("Pediste demasiados contactos en poco tiempo. Probá en un rato.");
            return;
          }
          if (res.status === 401) {
            return;
          }
          if (!res.ok) {
            setState("error");
            setMessage(res.status === 404
              ? "El contacto de este aviso ya no está disponible."
              : "No pudimos mostrar el contacto ahora.");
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
  }, [autoReveal, listingId, state]);

  async function copy() {
    if (!contact) {
      return;
    }

    try {
      await navigator.clipboard.writeText(contact);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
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
      <div className="flex flex-col gap-3 rounded-card border border-leaf-dark/40 bg-leaf-dark/5 p-4">
        <p className="text-sm font-medium text-foreground">
          {isOwner
            ? `Tu medio de contacto${kind ? ` por ${CONTACT_LABEL[kind]}` : ""}`
            : `Contacto del aviso${kind ? ` por ${CONTACT_LABEL[kind]}` : ""}`}
        </p>

        <p className="select-text break-all text-lg font-semibold text-foreground">{contact}</p>

        <div className="flex flex-wrap gap-2">
          {href && action ? (
            <a
              href={href}
              {...(kind === "EMAIL" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              className="inline-flex min-h-11 items-center rounded-full bg-primary-dark px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf-dark"
            >
              {action}
            </a>
          ) : null}

          <button
            type="button"
            onClick={copy}
            className="min-h-11 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-clover-accent/10"
          >
            Copiar contacto
          </button>
        </div>

        <p role="status" className="text-sm text-foreground">
          {copyStatus === "copied" && "Contacto copiado."}
          {copyStatus === "error" && "No pudimos copiar el contacto. Seleccionalo y copialo manualmente."}
        </p>

        {!kind ? (
          <p className="text-sm text-foreground/80">
            {isOwner
              ? "No especificaste una vía preferida de contacto."
              : "Esta persona no dijo por dónde prefiere que le escriban."}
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
        className="min-h-14 w-full rounded-card bg-primary-dark px-6 py-4 text-lg font-semibold text-white shadow-float transition-colors hover:bg-primary-dark disabled:opacity-70"
      >
        {state === "loading"
          ? "Mostrando…"
          : isOwner
            ? "Ver mis datos"
            : "Ver contacto"}
      </button>
      <p aria-live="polite" className="text-sm text-foreground/80">
        {message ??
          (isOwner
            ? "Tus datos están protegidos y solo se revelan ante solicitudes directas."
            : "Solo las personas con cuenta pueden ver el contacto mientras el aviso está activo.")}
      </p>
    </div>
  );
}
