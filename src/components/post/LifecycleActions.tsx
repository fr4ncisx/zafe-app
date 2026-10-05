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
 */
export function LifecycleActions({
  listingId,
  token,
  action,
}: {
  listingId: string;
  token: string;
  action: Action;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setState("busy");

    const endpoint =
      action === "delete"
        ? `/api/posts/${listingId}`
        : `/api/posts/${listingId}/resolved`;

    try {
      const response = await fetch(endpoint, {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: { "x-delete-token": token },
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

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={run}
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
      <p aria-live="polite" className="text-sm text-texto/70">
        {message}
      </p>
    </div>
  );
}
