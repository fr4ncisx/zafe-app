"use client";

import Image from "next/image";
import { redactionBoxBetween } from "@/lib/photo-box";
import { useRouter } from "next/navigation";
import { useState, useRef, type FormEvent, type PointerEvent } from "react";
import type { RedactionBox } from "@/validations/photo-review";

type Review = { id: string; createdAt: string };
type Preview = { image: string; width: number; height: number };

export function PhotoModerationPanel({ reviews }: { reviews: Review[] }) {
  const router = useRouter();
  const [active, setActive] = useState<string>();
  const [preview, setPreview] = useState<Preview>();
  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [message, setMessage] = useState("");
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  const [drawing, setDrawing] = useState(false);
  const [draftBox, setDraftBox] = useState<RedactionBox>();
  const [busy, setBusy] = useState(false);

  async function open(id: string) {
    setBusy(true);
    setMessage("");
    setActive(undefined);
    setPreview(undefined);
    setBoxes([]);
    setDrawing(false);
    setDraftBox(undefined);
    start.current = undefined;
    try {
      const response = await fetch(`/api/moderation/photos/${id}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setPreview(await response.json() as Preview);
      setActive(id);
    } catch {
      setMessage("No pudimos abrir la foto. Actualizá la cola e intentá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  function addBox(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const box = { x: Number(form.get("x")), y: Number(form.get("y")), width: Number(form.get("width")), height: Number(form.get("height")) };
    if (!preview || box.x + box.width > preview.width || box.y + box.height > preview.height) {
      setMessage("El bloque quedó fuera de la foto. Revisá las medidas.");
      return;
    }
    setMessage("");
    setBoxes((current) => [...current, box]);
  }

  function point(event: PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM()?.inverse();
    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return {
      x: Math.max(0, Math.min((preview?.width ?? 1) - 1, Math.round(position.x))),
      y: Math.max(0, Math.min((preview?.height ?? 1) - 1, Math.round(position.y))),
    };
  }

  async function resolve(action: "approve" | "reject") {
    if (!active) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/moderation/photos/${active}`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, boxes }),
      });
      if (!response.ok) throw new Error();
      setActive(undefined);
      setPreview(undefined);
      setBoxes([]);
      setMessage(action === "approve" ? "Foto aprobada." : "Se pidió otra foto.");
      router.refresh();
    } catch {
      setMessage("No pudimos guardar la decisión. Volvé a cargar la cola.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 text-base text-foreground">
      <button type="button" className="min-h-11 rounded-full px-3 text-sm font-semibold text-primary-dark underline" onClick={() => router.refresh()}>Actualizar cola</button>
      {reviews.length > 0 ? (
        <ul className="space-y-2">
          {reviews.map(({ id, createdAt }) => (
            <li key={id}>
              <button type="button" aria-pressed={active === id} className="min-h-11 w-full rounded-xl border border-border bg-white px-4 py-3 text-left text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary/5" disabled={busy} onClick={() => void open(id)}>
                Revisar foto recibida el <time dateTime={createdAt}>{new Date(createdAt).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}</time>
              </button>
            </li>
          ))}
        </ul>
      ) : <p>Por ahora no hay fotos pendientes.</p>}
      {preview && (
        <section className="space-y-3" aria-label="Foto pendiente">
          <div className="relative max-w-xl overflow-hidden rounded-card border border-border bg-border/30">
            <Image unoptimized src={`data:image/webp;base64,${preview.image}`} width={preview.width} height={preview.height} alt="Foto pendiente de moderación" className="h-auto w-full" />
            <svg role="group" aria-label="Bloques que se taparán en la foto" viewBox={`0 0 ${preview.width} ${preview.height}`} className={drawing ? "absolute inset-0 size-full touch-none cursor-crosshair" : "pointer-events-none absolute inset-0 size-full"}
              onPointerDown={(event) => {
                if (!drawing || busy) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                start.current = point(event);
              }}
              onPointerMove={(event) => {
                if (!start.current) return;
                const end = point(event);
                setDraftBox(redactionBoxBetween(start.current, end));
              }}
              onPointerUp={(event) => {
                if (start.current && boxes.length < 100) {
                  const box = redactionBoxBetween(start.current, point(event));
                  setBoxes((current) => [...current, box]);
                }
                start.current = undefined;
                setDraftBox(undefined);
                setDrawing(false);
              }}
              onPointerCancel={() => {
                start.current = undefined;
                setDraftBox(undefined);
                setDrawing(false);
              }}
            >
              {[...boxes, ...(draftBox ? [draftBox] : [])].map((box, index) => <rect key={index} {...box} fill="white" stroke="#166534" strokeWidth="2" />)}
            </svg>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || boxes.length >= 100} aria-pressed={drawing} onClick={() => setDrawing((current) => !current)} className="min-h-11 rounded-full border border-border bg-white px-4 text-sm font-semibold">
              {drawing ? "Cancelar dibujo" : "Dibujar bloque"}
            </button>
          </div>
          <p className="text-sm text-foreground">{drawing ? "Arrastrá sobre la foto para tapar un dato. También podés ingresar las medidas debajo." : "Revisá que todos los datos sensibles estén tapados antes de aprobar."}</p>
          <form onSubmit={addBox} className="flex flex-wrap gap-3">
            {([
              ["x", "Desde la izquierda", preview.width - 1],
              ["y", "Desde arriba", preview.height - 1],
              ["width", "Ancho", preview.width],
              ["height", "Alto", preview.height],
            ] as const).map(([name, label, max]) => (
              <label key={name} className="grid gap-1 text-sm">
                {label}
                <input name={name} type="number" min={name === "x" || name === "y" ? 0 : 1} max={max} required className="min-h-11 w-24 rounded-xl border border-border bg-white px-3" />
              </label>
            ))}
            <button className="min-h-11 rounded-full border border-border bg-white px-4 text-sm font-semibold" disabled={busy || boxes.length >= 100}>Agregar bloque</button>
            {boxes.length > 0 && <button type="button" className="min-h-11 rounded-full px-3 text-sm font-semibold text-primary-dark underline" onClick={() => setBoxes((current) => current.slice(0, -1))}>Deshacer último bloque</button>}
          </form>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="min-h-11 rounded-full bg-primary-dark px-5 text-sm font-semibold text-white" disabled={busy} onClick={() => void resolve("approve")}>Aprobar foto</button>
            <button type="button" className="min-h-11 rounded-full border border-border bg-white px-5 text-sm font-semibold" disabled={busy} onClick={() => void resolve("reject")}>Pedir otra foto</button>
          </div>
        </section>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
