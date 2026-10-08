"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Action = "delete" | "resolve";

const COPY: Record<Action, { idle: string; busy: string; done: string }> = {
  delete: {
    idle: "Sí, borrar el aviso",
    busy: "Borrando…",
    done: "Aviso borrado.",
  },
  resolve: {
    idle: "Marcar como resuelto",
    busy: "Marcando…",
    done: "Marcado como resuelto.",
  },
};

/**
 * Sends the private token in a header, never in the URL, so it does not end
 * up in access logs.
 *
 * Resolving asks one extra question, and only for a lost notice. The button that
 * closes a notice used to mean both "someone found it" and "I gave up looking",
 * and the site wants to be able to say how many people got their thing back. One
 * question is the difference between a number worth reading and a number that
 * flatters. A found notice is not asked: it was handed over, which is not a
 * recovery and is not counted.
 */
export function LifecycleActions({
  listingId,
  token,
  action,
  type,
}: {
  listingId: string;
  token: string;
  action: Action;
  /** Missing for the delete action, which has nothing to count. */
  type?: "LOST" | "FOUND";
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [askWhy, setAskWhy] = useState(false);
  const [reason, setReason] = useState<"RECOVERED" | "GAVE_UP" | null>(null);

  async function run(why?: "RECOVERED" | "GAVE_UP") {
    setState("busy");

    const endpoint =
      action === "delete"
        ? `/api/posts/${listingId}`
        : `/api/posts/${listingId}/resolved`;

    try {
      const response = await fetch(endpoint, {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: {
          "x-delete-token": token,
          ...(why ? { "content-type": "application/json" } : {}),
        },
        ...(why ? { body: JSON.stringify({ reason: why }) } : {}),
      });

      if (response.status === 401) {
        setState("error");
        setMessage("El enlace no corresponde a este aviso.");

        return;
      }

      if (!response.ok) {
        setState("error");
        setMessage("No pudimos completar la operación. Probá de nuevo.");

        return;
      }

      setState("done");
      setMessage(COPY[action].done);

      if (action === "delete") {
        router.push("/");

        return;
      }

      router.refresh();
    } catch {
      setState("error");
      setMessage("Falló la operación. Revisá tu conexión.");
    }
  }

  const asksWhy = action === "resolve" && type === "LOST" && askWhy && state === "idle";

  return (
    <div className="flex flex-col gap-2">
      {/*
        The question replaces the button rather than appearing under it. Two
        controls that both lead to the same request, one of which asks something
        first, is how people end up pressing the wrong one.
      */}
      {asksWhy ? (
        <fieldset className="flex flex-col gap-3 rounded-card border border-borde bg-white p-4">
          <legend className="px-1 text-sm font-semibold text-texto">
            ¿Cómo terminó esto?
          </legend>

          <label className="flex items-start gap-3 text-sm text-texto/90">
            <input
              type="radio"
              name="resolve-reason"
              className="mt-1"
              checked={reason === "RECOVERED"}
              onChange={() => setReason("RECOVERED")}
            />
            <span>
              <span className="font-medium">Lo recuperé.</span> Alguien lo tenía y ya lo
              tengo yo.
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm text-texto/90">
            <input
              type="radio"
              name="resolve-reason"
              className="mt-1"
              checked={reason === "GAVE_UP"}
              onChange={() => setReason("GAVE_UP")}
            />
            <span>
              <span className="font-medium">Dejé de buscar.</span> Ya no lo necesito o
              me rendí.
            </span>
          </label>

          <p className="mt-1 text-xs text-texto/70">
            Deja de aparecer en las búsquedas y en el mapa, y hoy no se puede deshacer. Tu enlace privado sigue funcionando.
          </p>

          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={reason === null}
              onClick={() => reason && run(reason)}
              className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
            >
              Marcar como resuelto
            </button>
            <button
              type="button"
              onClick={() => setAskWhy(false)}
              className="rounded-full border border-borde px-4 py-2.5 text-sm font-semibold text-texto transition-colors hover:bg-durazno/10"
            >
              Cancelar
            </button>
          </div>
        </fieldset>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (action === "resolve" && type === "LOST") {
              setAskWhy(true);

              return;
            }

            void run();
          }}
          disabled={state === "busy"}
          aria-busy={state === "busy"}
          className={`w-full rounded-full px-6 py-3 font-semibold transition-colors disabled:opacity-70 ${
            action === "delete"
              ? "bg-primary text-white hover:bg-primary-dark"
              : "border border-borde bg-white text-texto hover:bg-durazno/10"
          }`}
        >
          {state === "busy" ? COPY[action].busy : COPY[action].idle}
        </button>
      )}

      <p aria-live="polite" className="text-sm text-texto/70">
        {message}
      </p>
    </div>
  );
}
