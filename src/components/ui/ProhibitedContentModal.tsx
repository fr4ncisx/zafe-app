"use client";

import { useEffect, useId, useRef } from "react";
import { Ban } from "lucide-react";

type ProhibitedContentModalProps = {
  open: boolean;
  onClose: () => void;
  strikes?: number;
  maxStrikes?: number;
  blocked?: boolean;
  message?: string | null;
};

export function ProhibitedContentModal({
  open,
  onClose,
  strikes = 1,
  maxStrikes = 3,
  blocked = false,
  message = null,
}: ProhibitedContentModalProps) {
  const titleId = useId();
  const descId = useId();
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    buttonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const strikesLeft = Math.max(0, maxStrikes - strikes);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-perdido/20 bg-white p-6 shadow-float transition-all animate-step-enter">
        <div className="flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-perdido/10 text-perdido ring-8 ring-perdido/5">
            <Ban className="size-7" strokeWidth={2.2} />
          </div>

          <h3
            id={titleId}
            className="mt-4 text-lg font-bold tracking-tight text-perdido"
          >
            {blocked ? "Acceso temporalmente suspendido" : "Imagen rechazada"}
          </h3>

          <div id={descId} className="mt-2.5 flex flex-col gap-3 text-xs leading-relaxed text-texto/80 sm:text-sm">
            <p>
              {message
                ? message
                : blocked
                ? "Se alcanzó el límite de 3 intentos permitidos con material no admitido. Las publicaciones son públicas y deben ser aptas para toda la comunidad."
                : "La imagen no cumple con las normas de publicación. No se permite contenido explícito, íntimo ni violento."}
            </p>

            {!blocked && (
              <div className="flex flex-col items-center gap-2 pt-1 text-center">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {Array.from({ length: maxStrikes }).map((_, index) => (
                    <span
                      key={index}
                      className={`h-1.5 w-6 rounded-full transition-all duration-200 ${
                        index < strikes
                          ? "bg-perdido"
                          : "bg-borde"
                      }`}
                    />
                  ))}
                </div>

                <p className="text-xs font-semibold text-perdido">
                  {strikesLeft === 1
                    ? "Último intento disponible. Una nueva infracción suspenderá tu acceso por 6 horas."
                    : `Registro de seguridad: intento ${strikes} de ${maxStrikes}. Al tercer intento se suspenderá el acceso por 6 horas.`}
                </p>
              </div>
            )}

            {blocked && (
              <p className="font-semibold text-perdido">
                Tu conexión quedó inhabilitada para operar por 6 horas.
              </p>
            )}
          </div>

          <div className="mt-6 w-full">
            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-perdido px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-perdido/90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perdido"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
