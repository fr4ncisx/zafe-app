"use client";

import { useEffect, useId, useRef } from "react";
import { FileEdit, Sparkles, Trash2 } from "lucide-react";
import { keepDialogFocus } from "./dialog-focus";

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
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const resumeButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    resumeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = originalOverflow;
      dialog?.close();
      returnFocusRef.current?.focus();
    };
  }, [open]);

  if (!open || !draft) {
    return null;
  }

  const draftTitle = draft.title?.trim() || "";
  const isLost = draft.type !== "FOUND";
  const typeLabel = isLost ? "perdido" : "encontrado";

  return (
    <dialog
      ref={dialogRef}
      onKeyDown={keepDialogFocus}
      onCancel={(event) => { event.preventDefault(); onResume(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onResume(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-hidden border-0 bg-transparent p-0 backdrop:bg-neutral-900/40 backdrop:backdrop-blur-xs"
    >
      <div className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-borde/80 bg-white shadow-float animate-step-enter">
        <div tabIndex={0} role="region" aria-label="Información del borrador" className="flex min-h-0 flex-col items-center overflow-y-auto p-4 text-center sm:p-6">
          <div className="hidden size-14 shrink-0 items-center justify-center sm:flex rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
            <FileEdit className="size-7" strokeWidth={2.2} />
          </div>

          <h3
            id={titleId}
            className="text-lg font-bold tracking-tight text-texto sm:mt-4"
          >
            ¿Querés continuar tu aviso?
          </h3>

          <div
            id={descId}
            className="mt-2.5 flex flex-col gap-3 text-xs leading-relaxed text-texto/80 sm:text-sm"
          >
            <p>
              Tenés un aviso sin terminar. Podés retomarlo donde lo dejaste. Si empezás de cero, se descarta ese borrador.
            </p>

            {draftTitle ? (
              <div className="flex flex-col items-start rounded-xl border border-borde/70 bg-neutral-50/80 p-3 text-left w-full">
                <span className="text-2xs font-semibold uppercase tracking-wider text-texto/70">
                  Aviso {typeLabel}
                </span>
                <span className="mt-0.5 line-clamp-2 text-xs font-semibold text-texto">
                  {draftTitle}
                </span>
              </div>
            ) : null}
          </div>

          </div>
          <div className="flex shrink-0 flex-col gap-2.5 border-t border-borde p-4 sm:gap-3 sm:px-6">
            <button
              ref={resumeButtonRef}
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-98"
            >
              <Sparkles className="size-4 shrink-0" />
              <span>Continuar mi aviso</span>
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
    </dialog>
  );
}
