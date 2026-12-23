"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";

type Action = "delete" | "resolve";

const COPY: Record<Action, { idle: string; busy: string; done: string }> = {
  delete: {
    idle: "Borrar aviso",
    busy: "Borrando…",
    done: "Aviso borrado.",
  },
  resolve: {
    idle: "Cerrar aviso",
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
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const deleteTitleId = useId();
  const deleteDescriptionId = useId();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [askWhy, setAskWhy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [reason, setReason] = useState<"RECOVERED" | "GAVE_UP" | null>(null);

  useLayoutEffect(() => {
    if (!confirmDeleteOpen) return;
    deleteDialogRef.current?.showModal();
    cancelDeleteRef.current?.focus();
  }, [confirmDeleteOpen]);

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
        deleteDialogRef.current?.close();
        router.push("/");

        return;
      }

      router.refresh();
    } catch {
      setState("error");
      setMessage("Falló la operación. Revisá tu conexión.");
    }
  }

  const confirmsClose = action === "resolve" && askWhy && state !== "done";

  return (
    <div className="flex flex-col">
      {/*
        The question replaces the button rather than appearing under it. Two
        controls that both lead to the same request, one of which asks something
        first, is how people end up pressing the wrong one.
      */}
      {confirmsClose ? (
        <fieldset className="flex flex-col gap-3 rounded-card border border-border bg-white p-4">
          <legend className="px-1 text-sm font-semibold text-foreground">
            ¿Querés cerrar este aviso?
          </legend>

          {type === "LOST" && (
            <>
          <label className="flex items-start gap-3 text-sm text-foreground/90">
            <input
              type="radio"
              name="resolve-reason"
              className="mt-1"
              checked={reason === "RECOVERED"}
              onChange={() => setReason("RECOVERED")}
            />
            <span>
              Lo recuperé
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm text-foreground/90">
            <input
              type="radio"
              name="resolve-reason"
              className="mt-1"
              checked={reason === "GAVE_UP"}
              onChange={() => setReason("GAVE_UP")}
            />
            <span>
              Ya no lo busco
            </span>
          </label>

            </>
          )}
          <p className="mt-1 text-xs text-foreground/80">
            El aviso deja de aparecer en la búsqueda y en el mapa, y el contacto deja de mostrarse. No se puede deshacer. Tu enlace privado sigue funcionando.
          </p>

          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={state === "busy" || (type === "LOST" && reason === null)}
              onClick={() => void run(reason ?? "RECOVERED")}
              className="flex-1 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
            >
              {state === "busy" ? COPY.resolve.busy : type === "FOUND" ? "Ya lo devolví" : "Confirmar cierre"}
            </button>
            <button
              type="button"
              disabled={state === "busy"}
              onClick={() => setAskWhy(false)}
              className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-clover-accent/10"
            >
              Cancelar
            </button>
          </div>
        </fieldset>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (action === "resolve") {
              setAskWhy(true);

              return;
            }

            setConfirmDeleteOpen(true);
          }}
          disabled={state === "busy"}
          aria-busy={state === "busy"}
          className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold transition-colors disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 ${
            action === "delete"
              ? "bg-lost-dark text-white hover:bg-lost focus-visible:outline-lost"
              : "border border-border-control bg-white text-foreground hover:bg-clover-accent/10 focus-visible:outline-primary"
          }`}
        >
          {action === "delete" && <Trash2 className="size-4 shrink-0" aria-hidden="true" />}
          {state === "busy" ? COPY[action].busy : COPY[action].idle}
        </button>
      )}

      {action === "delete" && (
        <dialog
          ref={deleteDialogRef}
          role="alertdialog"
          aria-labelledby={deleteTitleId}
          aria-describedby={deleteDescriptionId}
          onCancel={(event) => {
            if (state === "busy") event.preventDefault();
          }}
          onClose={() => setConfirmDeleteOpen(false)}
          className="m-auto max-h-dvh w-11/12 max-w-sm rounded-card border border-border bg-white p-6 text-foreground shadow-float backdrop:bg-black/50 backdrop:backdrop-blur-sm"
        >
          <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-lost-soft text-lost-dark">
            <Trash2 className="size-5" aria-hidden="true" />
          </div>
          <h2 id={deleteTitleId} className="text-lg font-bold text-foreground">
            ¿Querés borrar este aviso?
          </h2>
          <p id={deleteDescriptionId} className="mt-2 text-sm leading-relaxed text-foreground/80">
            El aviso se borrará definitivamente junto con sus datos y no vas a poder recuperarlo.
          </p>
          {state === "error" && message ? (
            <p role="alert" className="mt-3 text-sm text-lost-dark">
              {message}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              ref={cancelDeleteRef}
              type="button"
              disabled={state === "busy"}
              onClick={() => deleteDialogRef.current?.close()}
              className="min-h-11 rounded-full border border-border-control bg-white px-4 font-semibold text-foreground transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={state === "busy"}
              onClick={() => void run()}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-lost-dark px-4 font-semibold text-white transition-colors hover:bg-lost disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lost"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              {state === "busy" ? COPY.delete.busy : "Sí, borrar el aviso"}
            </button>
          </div>
        </dialog>
      )}

      <p aria-live="polite" className={message ? "mt-2 text-sm text-foreground/80" : "sr-only"}>
        {message}
      </p>
    </div>
  );
}
