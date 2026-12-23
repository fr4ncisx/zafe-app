"use client";

import { CheckCircle2, KeyRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { CopyPrivateLinkButton } from "@/app/published/CopyPrivateLinkButton";

type PrivateLinkModalProps = {
  link: string;
  listingId: string;
};

export function PrivateLinkModal({ link, listingId }: Readonly<PrivateLinkModalProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <>
      <div className="flex w-full flex-col items-center gap-4 rounded-card border border-leaf-dark/25 bg-leaf-dark/5 p-5 text-center sm:p-6">
        <div className="flex size-12 items-center justify-center rounded-full bg-found-soft text-primary">
          <KeyRound className="size-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <h2 className="text-base font-bold text-foreground sm:text-lg">
            Enlace privado disponible
          </h2>
          <p className="max-w-sm text-xs leading-relaxed text-foreground/80 sm:text-sm">
            Guardá este enlace para resolver o borrar el aviso sin iniciar sesión. Está disponible durante diez minutos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <KeyRound className="size-4 shrink-0" aria-hidden="true" />
          Ver enlace privado
        </button>
      </div>

      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClose={() => setOpen(false)}
        className="m-auto max-h-dvh w-11/12 max-w-md rounded-card border border-border bg-white p-6 text-foreground shadow-float backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-found-soft text-primary">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-1.5 text-left">
          <h2 id={titleId} className="text-lg font-bold text-foreground">
            Enlace privado de tu aviso
          </h2>
          <p id={descriptionId} className="text-sm leading-relaxed text-foreground/80">
            Podés resolverlo o borrarlo desde «Mis avisos». Este enlace se muestra durante diez minutos y permite resolver o borrar el aviso sin iniciar sesión.
          </p>
        </div>

        <div className="mt-4">
          <CopyPrivateLinkButton link={link} />
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link
            href={`/post/${listingId}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border-control bg-white px-4 text-sm font-semibold text-foreground transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Ver mi aviso
          </Link>
          <Link
            href="/my-listings"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Ir a Mis avisos
          </Link>
        </div>
      </dialog>
    </>
  );
}
