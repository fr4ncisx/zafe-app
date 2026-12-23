"use client";

import { useEffect, useId, useRef } from "react";
import { Ban, CircleAlert } from "lucide-react";
import { keepDialogFocus } from "./dialog-focus";

type ProhibitedContentModalProps = {
  open: boolean;
  onClose: () => void;
  strikes?: number;
  maxStrikes?: number;
  blocked?: boolean;
  message?: string | null;
  showSecurityNotice?: boolean;
};

export function ProhibitedContentModal({
  open,
  onClose,
  strikes = 1,
  maxStrikes = 3,
  blocked = false,
  message = null,
  showSecurityNotice = true,
}: ProhibitedContentModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    buttonRef.current?.focus();

    return () => {
      document.body.style.overflow = originalOverflow;
      dialog?.close();
      returnFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const strikesLeft = Math.max(0, maxStrikes - strikes);

  return (
    <dialog
      ref={dialogRef}
      onKeyDown={keepDialogFocus}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="zafe-dialog-frame fixed inset-0 m-auto max-w-sm overflow-hidden border-0 bg-transparent p-0 backdrop:bg-black/50"
    >
      <div className="zafe-dialog-frame relative flex w-full max-w-sm flex-col overflow-hidden rounded-card border border-lost/30 bg-white shadow-float animate-step-enter">
        <div tabIndex={0} role="region" aria-label="Detalle de la solicitud" className="flex min-h-0 flex-col items-center overflow-y-auto p-4 text-center sm:p-6">
          <div className="hidden size-14 shrink-0 items-center justify-center sm:flex rounded-full bg-lost/10 text-lost ring-8 ring-lost/5">
            {showSecurityNotice ? <Ban aria-hidden="true" className="size-7" strokeWidth={2.2} /> : <CircleAlert aria-hidden="true" className="size-7" strokeWidth={2.2} />}
          </div>

          <h3
            id={titleId}
            className="text-lg font-bold tracking-tight text-lost sm:mt-4"
          >
            {!showSecurityNotice ? "No pudimos continuar" : blocked ? "Acceso temporalmente suspendido" : "Imagen rechazada"}
          </h3>

          <div id={descId} className="mt-2.5 flex flex-col gap-3 text-xs leading-relaxed text-foreground/80 sm:text-sm">
            <p>
              {message
                ? message
                : blocked
                ? "Se alcanzó el límite de 3 intentos permitidos con material no admitido. Las publicaciones son públicas y deben ser aptas para toda la comunidad."
                : "La imagen no cumple con las normas de publicación. No se permite contenido explícito, íntimo ni violento."}
            </p>

            {showSecurityNotice && !blocked && (
              <div className="flex flex-col items-center gap-2 pt-1 text-center">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {Array.from({ length: maxStrikes }).map((_, index) => (
                    <span
                      key={index}
                      className={`h-1.5 w-6 rounded-full transition-colors duration-200 ${
                        index < strikes
                          ? "bg-lost"
                          : "bg-border"
                      }`}
                    />
                  ))}
                </div>

                <p className="text-xs font-semibold text-lost">
                  {strikesLeft === 1
                    ? "Último intento disponible. Una nueva infracción suspenderá tu acceso por 6 horas."
                    : `Registro de seguridad: intento ${strikes} de ${maxStrikes}. Al tercer intento se suspenderá el acceso por 6 horas.`}
                </p>
              </div>
            )}

            {showSecurityNotice && blocked && (
              <p className="font-semibold text-lost">
                Tu conexión quedó inhabilitada para operar por 6 horas.
              </p>
            )}
          </div>

          </div>
          <div className="w-full shrink-0 border-t border-border p-4 sm:px-6">
            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-lost px-4 text-sm font-semibold text-white transition-colors hover:bg-lost/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lost"
            >
              Entendido
            </button>
          </div>
      </div>
    </dialog>
  );
}
