"use client";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="es-AR">
      <body className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-foreground antialiased">
        <main className="flex max-w-md flex-col items-center gap-4 text-center">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">
            Error inesperado
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Zafé no pudo cargar en este momento
          </h1>
          <p className="text-sm text-foreground/80">
            Reintentá recargar la página. Si el problema persiste, volvé en unos minutos.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
