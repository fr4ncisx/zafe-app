"use client";

import Image from "next/image";
import { redactionBoxBetween } from "@/lib/photo-box";
import { ScanSearch, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { MAX_PHOTO_BYTES, isAllowedImageType } from "@/lib/image";
import type { PhotoUpload } from "./types";
import type { AnalyzedPhoto, RedactionBox } from "@/validations/photo-review";
import { useAccount } from "@/components/account/AccountProvider";

const reviewStorageKey = "zafe_pending_photo_review";

type Props = { pilot?: boolean; value: PhotoUpload | null; onChange: (photo: PhotoUpload | null) => void; onBusy: (busy: boolean) => void };

export function PhotoReviewUpload({ pilot = false, value, onChange, onBusy }: Props) {
  const { openAccount } = useAccount();
  const [documentHint, setDocumentHint] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzedPhoto | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const [previousPhoto, setPreviousPhoto] = useState<{ photo: PhotoUpload; preview: string | null } | null>(null);
  const [draftBox, setDraftBox] = useState<RedactionBox | null>(null);
  const controller = useRef<AbortController | null>(null);
  const originalUrl = useRef<string | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const preciseRef = useRef<HTMLDetailsElement>(null);
  const [retryFile, setRetryFile] = useState<File | null>(null);

  useEffect(() => { onBusy(busy || analysis !== null); }, [busy, analysis, onBusy]);
  useEffect(() => () => { controller.current?.abort(); if (originalUrl.current) URL.revokeObjectURL(originalUrl.current); }, []);

  useEffect(() => {
    if (!pilot) return;
    const frame = requestAnimationFrame(() => {
      try { setReviewId(sessionStorage.getItem(reviewStorageKey)); } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, [pilot]);

  function rememberReview(id: string | null) {
    setReviewId(id);
    setReviewMessage("");
    try {
      if (id) sessionStorage.setItem(reviewStorageKey, id);
      else sessionStorage.removeItem(reviewStorageKey);
    } catch {}
  }

  function clear() {
    controller.current?.abort();
    controller.current = null;
    if (originalUrl.current) URL.revokeObjectURL(originalUrl.current);
    originalUrl.current = null;
    setRetryFile(null);
    rememberReview(null);
    setBusy(false); setAnalysis(null); setPreview(null); setBoxes([]); setError(""); setDrawing(false); setDraftBox(null); setSelectedBox(null); setPreviousPhoto(null);
    onChange(null);
    if (input.current) input.current.value = "";
  }

  async function analyze(selected: File) {
    if (!isAllowedImageType(selected.type) || selected.size > MAX_PHOTO_BYTES) { setError("Elegí una foto JPG, PNG, WebP o AVIF de hasta 5 MB."); return; }
    const previous = value ? { photo: value, preview } : previousPhoto;
    clear();
    setPreviousPhoto(previous);
    setRetryFile(selected);
    const request = new AbortController();
    controller.current = request;
    originalUrl.current = URL.createObjectURL(selected);
    setPreview(originalUrl.current); setBusy(true);
    try {
      const response = await fetch("/api/uploads/analyze", { method: "POST", headers: { "content-type": selected.type, ...(pilot && documentHint ? { "x-zafe-document-photo": "1" } : {}) }, body: selected, signal: request.signal });
      const data = await response.json();
      if (response.status === 401 && request === controller.current && !request.signal.aborted) openAccount("Entrá a tu cuenta para revisar la foto antes de publicarla. Después, volvé a seleccionarla.");
      if (!response.ok) throw new Error(data.detail ?? "No pudimos revisar esta foto. Probá de nuevo o elegí otra.");
      if (request !== controller.current || request.signal.aborted) return;
      if (response.status === 202 && typeof data.reviewId === "string") {
        rememberReview(data.reviewId);
        if (originalUrl.current) URL.revokeObjectURL(originalUrl.current);
        originalUrl.current = null;
        setPreview(null);
        setRetryFile(null);
        return;
      }
      const result = data as AnalyzedPhoto;
      setAnalysis(result); setPreview(`data:image/webp;base64,${result.image}`);
      if (originalUrl.current) URL.revokeObjectURL(originalUrl.current);
      originalUrl.current = null;
      setRetryFile(null);
    } catch (cause) {
      if (request === controller.current && !request.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "No pudimos revisar esta foto.");
        setPreview(previous?.preview ?? null);
        if (previous) { onChange(previous.photo); setPreviousPhoto(null); }
      }
    } finally { if (request === controller.current) setBusy(false); }
  }

  async function checkReview() {
    if (!reviewId || busy) return;
    setReviewMessage("");
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/uploads/reviews/${reviewId}`, { cache: "no-store", signal: request.signal });
      if (!response.ok) throw new Error("No pudimos consultar la revisión. Probá de nuevo.");
      const data = await response.json();
      if (request !== controller.current || request.signal.aborted) return;
      if (data.status === "PENDING") {
        setReviewMessage("La foto sigue en revisión.");
        return;
      }
      rememberReview(null);
      if (data.status === "APPROVED" && data.analysis) {
        setAnalysis(data.analysis as AnalyzedPhoto);
        setPreview(`data:image/webp;base64,${data.analysis.image}`);
      } else {
        setError(data.status === "EXPIRED" ? "La revisión venció. Podés elegir otra foto." : "Necesitamos otra foto. Podés elegirla o publicar sin foto.");
      }
    } catch (cause) {
      if (request === controller.current && !request.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "No pudimos consultar la revisión.");
      }
    } finally {
      if (request === controller.current) setBusy(false);
    }
  }

  async function finalize() {
    if (!analysis) return;
    const request = new AbortController(); controller.current = request;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/uploads/finalize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: analysis.image, receipt: analysis.receipt, boxes }), signal: request.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "No pudimos preparar la foto. Probá de nuevo.");
      if (request !== controller.current || request.signal.aborted) return;
      onChange({ key: data.key, contentType: data.contentType, receipt: data.receipt, expiresAt: data.expiresAt });
      setPreview(`data:image/webp;base64,${data.image}`); setAnalysis(null); setPreviousPhoto(null);
      requestAnimationFrame(() => { if (request === controller.current) statusRef.current?.focus(); });
    } catch (cause) {
      if (request === controller.current && !request.signal.aborted) setError(cause instanceof Error ? cause.message : "No pudimos preparar la foto.");
    } finally { if (request === controller.current) setBusy(false); }
  }

  function point(event: PointerEvent<SVGSVGElement>) {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM()?.inverse();
    const location = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: Math.max(0, Math.min((analysis?.width ?? 1) - 1, Math.round(location.x))), y: Math.max(0, Math.min((analysis?.height ?? 1) - 1, Math.round(location.y))) };
  }

  function updateBox(index: number, property: keyof RedactionBox, value: number) {
    if (!analysis || !Number.isFinite(value)) return;
    setBoxes((previous) => previous.map((box, i) => {
      if (i !== index) return box;
      const next = { ...box, [property]: Math.round(value) };
      next.x = Math.max(0, Math.min(analysis.width - 1, next.x));
      next.y = Math.max(0, Math.min(analysis.height - 1, next.y));
      next.width = Math.max(1, Math.min(analysis.width - next.x, next.width));
      next.height = Math.max(1, Math.min(analysis.height - next.y, next.height));
      return next;
    }));
  }

  function selectBox(index: number) {
    setSelectedBox(index);
    if (preciseRef.current) preciseRef.current.open = true;
  }

  const button = "min-h-11 rounded-xl border border-border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
  return (
    <section aria-label="Revisión de la foto" className="space-y-3 rounded-xl border border-border p-3">
      {pilot && !analysis && !value && !reviewId && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={documentHint} onChange={(event) => setDocumentHint(event.target.checked)} />
          La foto muestra un documento o una tarjeta
        </label>
      )}
      {reviewId && (
        <div className="space-y-2">
          <p>La foto está en revisión. Si publicás ahora, el aviso saldrá sin foto. Si se aprueba más adelante, no se agregará automáticamente.</p>
          <button type="button" aria-disabled={busy} className={button} onClick={() => void checkReview()}>Consultar revisión</button>
        </div>
      )}
      <label className={`${button} inline-flex cursor-pointer items-center text-primary focus-within:outline-2 focus-within:outline-primary`}>
        {preview || value ? "Cambiar foto" : "+ Subir una foto"}
        <input ref={input} aria-label="Foto" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" onChange={(event) => { const selected = event.target.files?.[0]; if (selected) void analyze(selected); }} />
      </label>
      <p className="text-sm text-foreground/80">JPG, PNG, WebP o AVIF de hasta 5 MB. Revisamos posibles datos sensibles antes de guardar la foto.</p>
      <div ref={statusRef} tabIndex={-1} role="status" aria-live="polite" className="rounded text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {reviewId ? (busy ? "Consultando la revisión…" : reviewMessage) : busy ? <div className="flex items-center gap-2 text-primary"><ScanSearch aria-hidden="true" className="size-5 shrink-0" /><div><p className="font-semibold">{analysis ? "Preparando tu foto…" : "Revisando datos sensibles…"}</p><p className="text-xs">{analysis ? "Guardando la versión que revisaste." : "Buscando datos que conviene ocultar."}</p></div></div> : analysis ? <p>{analysis.redactionCount ? "Revisá la foto antes de continuar. Podés tapar cualquier dato que haya quedado visible." : "No detectamos datos sensibles. Revisá la foto antes de continuar."}</p> : value ? <p className="font-medium text-primary">Foto revisada y lista para publicar.</p> : null}
      </div>
      {preview ? (
        <div className={`relative overflow-auto rounded-xl bg-neutral-100 ${zoomed ? "max-h-96" : ""}`} aria-busy={busy}>
          {analysis ? (
            <svg aria-label="Vista previa de la foto censurada" role="group" viewBox={`0 0 ${analysis.width} ${analysis.height}`} className={`zafe-photo-canvas ${zoomed ? "zafe-photo-canvas--zoomed" : "w-full"} ${drawing ? "touch-none cursor-crosshair" : ""}`}
              onPointerDown={(event) => { if (!drawing || busy) return; event.currentTarget.setPointerCapture(event.pointerId); start.current = point(event); }}
              onPointerMove={(event) => { if (!start.current) return; const end = point(event); setDraftBox(redactionBoxBetween(start.current, end)); }}
              onPointerUp={() => { if (draftBox) { setBoxes((previous) => previous.length ? [...previous.slice(0, -1), draftBox] : [draftBox]); setDrawing(false); } start.current = null; setDraftBox(null); }}
              onPointerCancel={() => { start.current = null; setDraftBox(null); }}>
              <image href={preview} width={analysis.width} height={analysis.height} />
              {analysis.automaticBoxes?.map((box, index) => <rect key={`automatic-${index}`} {...box} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" aria-hidden="true" />)}
              {[...boxes, ...(draftBox ? [draftBox] : [])].map((box, index) => <rect key={index} {...box} fill="white" stroke="var(--color-primary)" strokeWidth={selectedBox === index ? 3 : 2} vectorEffect="non-scaling-stroke" role="button" tabIndex={0} aria-label={`Ajustar bloque adicional ${index + 1}`} onClick={() => selectBox(index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectBox(index); } }} />)}
            </svg>
          ) : <Image src={preview} alt={value ? "Foto revisada y lista para publicar" : "Foto seleccionada, todavía en revisión"} width={640} height={400} unoptimized className="h-56 w-full object-contain" />}
          {busy && !analysis && <div aria-hidden="true" className="photo-review-sweep pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/65 to-transparent" />}
        </div>
      ) : null}
      {analysis && !busy && <>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={boxes.length >= 100} onClick={() => { setDrawing(true); setBoxes((previous) => [...previous, { x: Math.floor(analysis.width / 4), y: Math.floor(analysis.height / 4), width: Math.max(1, Math.floor(analysis.width / 3)), height: Math.max(1, Math.floor(analysis.height / 10)) }]); }}>Tapar otro dato</button>
          <button type="button" className={button} disabled={!boxes.length} onClick={() => { setBoxes((previous) => previous.slice(0, -1)); setSelectedBox(null); }}>Deshacer último bloque</button>
          <button type="button" className={button} aria-pressed={zoomed} onClick={() => setZoomed((value) => !value)}><ZoomIn className="mr-1 inline size-4" aria-hidden="true" />{zoomed ? "Reducir imagen" : "Ampliar imagen"}</button>
        </div>
        <p className="text-sm text-foreground/80">Los bordes verdes ayudan a revisar las zonas tapadas; no aparecen en la foto final. Los bloques automáticos no se pueden quitar.</p>
        {drawing && <p className="text-xs">Arrastrá sobre la foto para ubicar el bloque o abrí los ajustes precisos.</p>}
        {boxes.length > 0 && <details ref={preciseRef} className="rounded-lg border border-border p-3"><summary className="min-h-6 cursor-pointer text-sm font-semibold">Ajustes precisos de los bloques</summary><p className="my-2 text-sm text-foreground/80">Medidas en píxeles de la foto. También podés seleccionar un bloque sobre la imagen.</p>{boxes.map((box, index) => <fieldset key={index} className={`my-2 grid grid-cols-2 gap-2 rounded-lg border p-2 sm:grid-cols-4 ${selectedBox === index ? "border-primary" : "border-border"}`}><legend className="text-xs">Bloque adicional {index + 1}</legend>{([['x', 'Desde la izquierda'], ['y', 'Desde arriba'], ['width', 'Ancho'], ['height', 'Alto']] as const).map(([property, label]) => <label key={property} className="text-xs">{label}<input type="number" min={property === 'x' || property === 'y' ? 0 : 1} max={property === 'x' || property === 'width' ? analysis.width : analysis.height} value={box[property]} onFocus={() => setSelectedBox(index)} onChange={(event) => updateBox(index, property, event.currentTarget.valueAsNumber)} className="mt-1 min-h-11 w-full rounded border border-border px-2" /></label>)}</fieldset>)}</details>}
        <button type="button" className={`${button} bg-primary text-white`} onClick={() => void finalize()}>Usar esta foto</button>
      </>}
      {error && <p role="alert" className="text-sm text-lost-dark">{error}</p>}
      {error && retryFile && <button type="button" className={button} onClick={() => { if (retryFile) void analyze(retryFile); }}>Reintentar revisión</button>}
      {previousPhoto && <button type="button" className={button} onClick={() => { const previous = previousPhoto; clear(); onChange(previous.photo); setPreview(previous.preview); }}>Conservar foto anterior</button>}
      {(preview || value || busy || error || reviewId) && <button type="button" className={`${button} ml-2`} onClick={clear}>Quitar foto</button>}
    </section>
  );
}
