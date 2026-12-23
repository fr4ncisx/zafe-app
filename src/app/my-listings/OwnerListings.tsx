"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";

import { useAccount } from "@/components/account/AccountProvider";
import { ListingCard } from "@/components/listings/ListingCard";
import type { PublicListing } from "@/types/listing";

export function OwnerListings({ listings }: { listings: PublicListing[] }) {
  const router = useRouter();
  const { openAccount } = useAccount();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const actions = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterDelete = useRef<string | null>(null);
  const [selected, setSelected] = useState<PublicListing>();
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const titleId = useId();
  const descriptionId = useId();
  const visible = listings.filter(({ id }) => !removed.includes(id));

  useLayoutEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    cancel.current?.focus();
  }, [selected]);

  useLayoutEffect(() => {
    const id = focusAfterDelete.current;
    if (id === null) return;
    (actions.current.get(id) ?? heading.current)?.focus();
    focusAfterDelete.current = null;
  }, [removed]);

  async function deleteNotice() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/posts/${selected.id}`, { method: "DELETE" });
      if (response.status === 401) {
        dialog.current?.close();
        openAccount("Tu sesión venció. Volvé a entrar y confirmá el borrado.");
        return;
      }
      if (!response.ok && response.status !== 404) throw new Error();

      const index = visible.findIndex(({ id }) => id === selected.id);
      focusAfterDelete.current = visible[index + 1]?.id ?? "";
      dialog.current?.close();
      setRemoved((current) => [...current, selected.id]);
      setStatus(response.status === 404 ? "Este aviso ya no está disponible." : "Aviso borrado.");
      router.refresh();
    } catch {
      setError("No pudimos borrar el aviso. Revisá tu conexión y probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight text-foreground">
          Mis avisos
        </h1>
        <p className="text-foreground/80">
          {visible.length === 0
            ? "Todavía no publicaste nada con esta cuenta."
            : `${visible.length} ${visible.length === 1 ? "aviso publicado" : "avisos publicados"} con esta cuenta.`}
        </p>
        <p role="status" className={status ? "text-sm text-foreground" : "sr-only"}>{status}</p>
      </div>
      {visible.length === 0 ? (
        <Link href="/publish" className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary-dark px-5 font-medium text-white">
          Publicar un aviso
        </Link>
      ) : (
        <ul aria-label="Mis avisos publicados" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {visible.map((listing) => (
            <li key={listing.id} className="flex min-w-0 flex-col gap-1">
              <ListingCard listing={listing} imageSizes="(max-width: 640px) 50vw, 224px" />
              <button
                ref={(node) => { if (node) actions.current.set(listing.id, node); else actions.current.delete(listing.id); }}
                type="button"
                aria-label={`Borrar aviso: ${listing.title}`}
                className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-sm font-semibold text-lost-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lost"
                onClick={() => { setError(""); setStatus(""); setSelected(listing); }}
              >
                <Trash2 className="size-4 shrink-0" aria-hidden="true" />
                Borrar aviso
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog
        ref={dialog}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        onClose={() => setSelected(undefined)}
        className="m-auto max-h-dvh w-11/12 max-w-sm rounded-card border border-border bg-white p-6 text-foreground shadow-float backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-lost-soft text-lost-dark">
          <Trash2 className="size-5" aria-hidden="true" />
        </div>
        <h2 id={titleId} className="text-lg font-bold">¿Querés borrar este aviso?</h2>
        <p id={descriptionId} className="mt-2 wrap-anywhere">
          «{selected?.title}» se borrará definitivamente. No vas a poder recuperarlo.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-lost-dark">{error}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button ref={cancel} type="button" disabled={busy} onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border border-border px-4 font-semibold text-foreground">
            Cancelar
          </button>
          <button type="button" aria-disabled={busy} onClick={() => void deleteNotice()} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-lost-dark px-4 font-semibold text-white transition-colors hover:bg-lost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lost">
            <Trash2 className="size-4 shrink-0" aria-hidden="true" />
            {busy ? "Borrando…" : "Sí, borrar el aviso"}
          </button>
        </div>
      </dialog>
    </>
  );
}
