"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function AppError({ reset }: ErrorPageProps) {
  return (
    <section className="flex flex-col gap-6 py-8">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-wide text-primary">
          Servicio interrumpido
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Tuvimos un problema momentáneo
        </h1>
        <p className="max-w-2xl text-base text-foreground/80 sm:text-lg">
          No pudimos cargar esta pantalla ahora. Probá de nuevo en unos segundos o volvé al inicio.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          <span>Reintentar</span>
        </button>

        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full border border-border-control bg-white px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Volver al inicio
        </Link>
      </div>
    </section>
  );
}
