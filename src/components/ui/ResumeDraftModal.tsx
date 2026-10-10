"use client";

import { useEffect, useId, useRef } from "react";
import { FileEdit, Sparkles, Trash2 } from "lucide-react";

export type StoredDraftData = {
  type?: "LOST" | "FOUND";
  title?: string;
  description?: string;
  locationLabel?: string;
  location?: unknown;
  contact?: string;
  contactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL";
  step?: 1 | 2 | 3;
  photo?: unknown;
  photoFileName?: string;
  updatedAt?: number;
};

type ResumeDraftModalProps = {
  open: boolean;
  draft: StoredDraftData | null;
  onResume: () => void;
  onDiscard: () => void;
};

export function ResumeDraftModal({
  open,
  draft,
  onResume,
  onDiscard,
}: ResumeDraftModalProps) {
  const titleId = useId();
  const descId = useId();
  const resumeButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    resumeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onDiscard();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [open, onDiscard]);

  if (!open || !draft) {
    return null;
  }

  const draftTitle = draft.title?.trim() || "";
  const isLost = draft.type === "LOST";
  const typeLabel = isLost ? "perdido" : "encontrado";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onDiscard}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-borde/80 bg-white p-6 shadow-float transition-all animate-step-enter">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
            <FileEdit className="size-7" strokeWidth={2.2} />
          </div>

          <h3
            id={titleId}
            className="mt-4 text-lg font-bold tracking-tight text-texto"
          >
            ¿Querés continuar tu aviso?
          </h3>

          <div
            id={descId}
            className="mt-2.5 flex flex-col gap-3 text-xs leading-relaxed text-texto/80 sm:text-sm"
          >
            <p>
              Tenés una carga guardada que no terminaste de publicar. Podés retomar exactamente donde estabas o arrancar de cero.
            </p>

            {draftTitle ? (
              <div className="flex flex-col items-start rounded-xl border border-borde/70 bg-neutral-50/80 p-3 text-left w-full">
                <span className="text-2xs font-semibold uppercase tracking-wider text-texto/60">
                  Aviso {typeLabel}
                </span>
                <span className="mt-0.5 line-clamp-2 text-xs font-semibold text-texto">
                  {draftTitle}
                </span>
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex w-full flex-col gap-2.5 sm:gap-3">
            <button
              ref={resumeButtonRef}
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-98"
            >
              <Sparkles className="size-4 shrink-0" />
              <span>Continuar cargando</span>
            </button>

            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-borde/80 bg-white px-5 text-sm font-semibold text-texto/80 transition hover:bg-neutral-50 hover:text-perdido focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400 active:scale-98"
            >
              <Trash2 className="size-4 shrink-0" />
              <span>Empezar de cero</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
