"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import {
  DEFAULT_AREA_RADIUS_M,
  DEFAULT_LOCATION,
  LOCATION_KINDS,
  LOCATION_KIND_LABELS,
  withLocationKind,
  type LocationKind,
  type LocationValue,
  type PhotoUpload,
} from "@/components/publish/types";
import { PREDEFINED_ROUTES } from "@/data/lines";
import { useAccount } from "@/components/account/AccountProvider";
import {
  CONTACT_KINDS,
  CONTACT_LABEL,
  CONTACT_PLACEHOLDER,
} from "@/lib/contact";
import { MAX_PHOTO_BYTES, isAllowedImageType } from "@/lib/image";

const MapPicker = dynamic(() => import("@/components/map/MapPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-card border border-borde text-sm text-texto/60">
      Cargando el mapa…
    </div>
  ),
});

type ProblemResponse = {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
};

async function readProblem(response: Response): Promise<ProblemResponse> {
  try {
    return (await response.json()) as ProblemResponse;
  } catch {
    return {};
  }
}

export function PublishForm() {
  const router = useRouter();
  const formId = useId();
  const { openAccount } = useAccount();

  const [type, setType] = useState<"LOST" | "FOUND">("LOST");
    const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [contact, setContact] = useState("");
  const [contactKind, setContactKind] = useState<"WHATSAPP" | "INSTAGRAM" | "EMAIL">("WHATSAPP");
  const [location, setLocation] = useState<LocationValue>(DEFAULT_LOCATION);
  const [photo, setPhoto] = useState<PhotoUpload | null>(null);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<
    { label: string; lat: number; lng: number }[]
  >([]);

  function clearFeedback() {
    setError(null);
    setFieldErrors({});
  }

  async function uploadPhoto(file: File) {
    clearFeedback();

    if (!isAllowedImageType(file.type)) {
      setError("La foto tiene que ser JPG, PNG, WebP o AVIF.");
      setPhoto(null);

      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setError("La foto supera el máximo de 5 MB.");
      setPhoto(null);

      return;
    }

    setUploading(true);
    setStatus("Subiendo la foto…");

    try {
      const presignResponse = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
      });

      if (!presignResponse.ok) {
        const problem = await readProblem(presignResponse);
        setError(problem.detail ?? "No pudimos preparar la subida de la foto.");

        return;
      }

      const { key, url } = (await presignResponse.json()) as {
        key: string;
        url: string;
      };

      const uploadResponse = await fetch(url, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });

      if (!uploadResponse.ok) {
        setError("No pudimos subir la foto. Probá de nuevo.");

        return;
      }

      setPhoto({ key, contentType: file.type });
      setStatus("Foto lista.");
    } catch {
      setError("Falló la subida de la foto. Revisá tu conexión.");
    } finally {
      setUploading(false);
    }
  }

  async function searchAddress() {
    clearFeedback();
    setSearching(true);

    try {
      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(query.trim())}`,
      );

      if (!response.ok) {
        setError(
          "La búsqueda de direcciones no está disponible. Cargá el punto en el mapa.",
        );
        setSuggestions([]);

        return;
      }

      const { results } = (await response.json()) as {
        results: { label: string; lat: number; lng: number }[];
      };

      setSuggestions(results);

      if (results.length === 0) {
        setError("No encontramos esa dirección. Cargá el punto en el mapa.");
      }
    } catch {
      setError("Falló la búsqueda. Cargá el punto en el mapa.");
    } finally {
      setSearching(false);
    }
  }

  function applySuggestion(suggestion: { label: string; lat: number; lng: number }) {
    setLocation((current) => ({
      ...current,
      lat: suggestion.lat,
      lng: suggestion.lng,
    }));
    setLocationLabel(suggestion.label);
    setSuggestions([]);
  }

  function applyPredefinedRoute(id: string) {
    const route = PREDEFINED_ROUTES.find((item) => item.id === id);

    if (!route) {
      return;
    }

    const [first] = route.path;

    setLocation({
      kind: "ROUTE",
      lng: first[0],
      lat: first[1],
      line: route.path,
      routeId: route.id,
    });
    setLocationLabel(route.name);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();

    /*
      No photograph is a notice, not a mistake.

      This block used to send the visitor away with "Subí una foto antes de
      publicar", and it was wrong. A licence plate with nothing to photograph, a
      document, a set of keys on a ring: the text and the zone already identify
      them, and the search folds accents so "patente AB123CD" is findable. Refusing
      the notice bought nothing and cost the exact case the site exists for.
    */

    if (location.kind === "AREA" && !location.radiusM) {
      setFieldErrors({ radiusM: "Indicá el radio de la zona" });

      return;
    }

    if (location.kind === "ROUTE" && (location.line?.length ?? 0) < 2) {
      setFieldErrors({ line: "Trazá la línea con al menos dos puntos" });

      return;
    }

    setSubmitting(true);
    setStatus("Publicando…");

    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type,
          title,
          description,
          locationLabel,
          locationKind: location.kind,
          lat: location.lat,
          lng: location.lng,
          radiusM: location.kind === "AREA" ? location.radiusM : undefined,
          line: location.kind === "ROUTE" ? location.line : undefined,
          routeId: location.routeId,
          contact,
          contactKind,
          // Both halves travel together or not at all: a key without a type is a
          // file the server cannot re-encode, and the api refuses it.
          photoKey: photo?.key,
          photoContentType: photo?.contentType,
        }),
      });

      if (!response.ok) {
        const problem = await readProblem(response);

        /*
          A 401 here is not a failure to explain, it is the account dialog asking
          to be opened. Nothing in the form is lost: the visitor signs in on top of
          what they wrote and presses send again. Telling them "Necesitás entrar a
          tu cuenta" in a line of red text and leaving them to find the account
          screen would throw away a paragraph they already wrote.
        */
        if (response.status === 401) {
          setSubmitting(false);

          openAccount(
            "Para publicar un aviso necesitamos que entres a tu cuenta. Escribimos lo que ya cargaste, no hace falta que lo vuelvas a completar.",
          );

          return;
        }

        setError(problem.detail ?? problem.title ?? "No pudimos publicar el aviso.");

        const flattened: Record<string, string> = {};

        for (const [field, messages] of Object.entries(problem.errors ?? {})) {
          if (messages[0]) {
            flattened[field] = messages[0];
          }
        }

        setFieldErrors(flattened);

        return;
      }

      // The private token travels in an HttpOnly cookie set by the route. This
      // page never sees it.
      router.push("/published?created=1");
    } catch {
      setError("Falló la publicación. Probá de nuevo.");
      setStatus(null);
    } finally {
      setSubmitting(false);
    }
  }

  const radiusM = location.radiusM ?? DEFAULT_AREA_RADIUS_M;

  return (
    <form onSubmit={submit} className="flex flex-col gap-8" noValidate>
      <div aria-live="polite" className="sr-only">
        {status}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-primary"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-6">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-texto">
            ¿Qué pasó?
          </legend>
          {(["LOST", "FOUND"] as const).map((value) => (
            <label key={value} className="flex items-center gap-2 text-texto">
              <input
                type="radio"
                name={`${formId}-type`}
                value={value}
                checked={type === value}
                onChange={() => setType(value)}
                className="size-4 accent-primary"
              />
              {value === "LOST" ? "Lo perdí" : "Lo encontré"}
            </label>
          ))}
        </fieldset>

        {/*
          No "qué es" control any more. The category and the tags are read out
          of the title and the description when the notice is saved, so asking
          the person to classify it by hand only added a question they could get
          wrong and vocabulary nobody would keep up to date.
        */}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${formId}-title`} className="text-sm font-semibold text-texto">
          Título
        </label>
        <input
          id={`${formId}-title`}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={120}
          placeholder="Gato naranja con collar verde"
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? `${formId}-title-error` : undefined}
          className="rounded-md border border-borde bg-white px-4 py-2 text-texto"
        />
        {fieldErrors.title ? (
          <p id={`${formId}-title-error`} className="text-sm text-primary">
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={`${formId}-description`}
          className="text-sm font-semibold text-texto"
        >
          Descripción
        </label>
        <textarea
          id={`${formId}-description`}
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
          rows={4}
          maxLength={2000}
          placeholder="Cuándo lo perdiste, cómo era, si tenía algo que lo identifique."
          className="rounded-md border border-borde bg-white px-4 py-2 text-texto"
        />
        {fieldErrors.description ? (
          <p className="text-sm text-primary">{fieldErrors.description}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-texto">
            ¿Dónde pasó o lo encontraste?
          </legend>
          <div className="flex flex-wrap gap-2">
            {LOCATION_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() =>
                  setLocation((current) => withLocationKind(current, kind as LocationKind))
                }
                aria-pressed={location.kind === kind}
                className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                  location.kind === kind
                    ? "border-primary bg-primary text-white"
                    : "border-borde bg-white text-texto hover:bg-durazno/10"
                }`}
              >
                {LOCATION_KIND_LABELS[kind]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <label
            htmlFor={`${formId}-address`}
            className="text-sm font-semibold text-texto"
          >
            Buscar una dirección o referencia
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={`${formId}-address`}
              name="address"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="San Martín 1450"
              className="min-w-48 flex-1 rounded-md border border-borde bg-white px-4 py-2 text-texto"
            />
            <button
              type="button"
              onClick={searchAddress}
              disabled={searching || query.trim().length < 3}
              className="rounded-md border border-borde bg-white px-4 py-2 font-medium text-texto disabled:opacity-60"
            >
              {searching ? "Buscando…" : "Buscar"}
            </button>
          </div>

          {suggestions.length > 0 ? (
            <ul className="flex flex-col gap-1 rounded-md border border-borde bg-white p-2">
              {suggestions.map((suggestion) => (
                <li key={`${suggestion.lat}-${suggestion.lng}-${suggestion.label}`}>
                  <button
                    type="button"
                    onClick={() => applySuggestion(suggestion)}
                    className="w-full rounded-md px-3 py-2 text-left text-sm text-texto hover:bg-durazno/10"
                  >
                    {suggestion.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <MapPicker value={location} onChange={setLocation} />

        <p className="text-sm text-texto/70">
          {location.kind === "ROUTE"
            ? "Hacé clic en el mapa para ir sumando puntos de la línea, o escribí una dirección y la buscamos por vos. Podés deshacer el último."
            : "Hacé clic en el mapa para mover el punto, o escribí una dirección y la buscamos por vos."}
        </p>

        {location.kind === "AREA" ? (
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${formId}-radius`}
              className="text-sm font-semibold text-texto"
            >
              Radio de la zona: {radiusM} m
            </label>
            <input
              id={`${formId}-radius`}
              type="range"
              min={50}
              max={5000}
              step={50}
              value={radiusM}
              onChange={(event) =>
                setLocation({ ...location, radiusM: Number(event.target.value) })
              }
              aria-invalid={Boolean(fieldErrors.radiusM)}
              className="accent-primary"
            />
            {fieldErrors.radiusM ? (
              <p className="text-sm text-primary">{fieldErrors.radiusM}</p>
            ) : null}
          </div>
        ) : null}

        {location.kind === "ROUTE" ? (
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${formId}-route`}
              className="text-sm font-semibold text-texto"
            >
              Líneas conocidas
            </label>
            <select
              id={`${formId}-route`}
              value={location.routeId ?? ""}
              onChange={(event) => {
                if (event.target.value) {
                  applyPredefinedRoute(event.target.value);
                }
              }}
              className="rounded-md border border-borde bg-white px-4 py-2 text-texto"
            >
              <option value="">Dibujar a mano</option>
              {PREDEFINED_ROUTES.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                  {route.approximate ? " (aproximada)" : ""}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setLocation({
                    ...location,
                    line: (location.line ?? []).slice(0, -1),
                    routeId: undefined,
                  })
                }
                disabled={(location.line?.length ?? 0) === 0}
                className="rounded-md border border-borde bg-white px-3 py-1.5 text-sm text-texto disabled:opacity-60"
              >
                Deshacer punto
              </button>
              <button
                type="button"
                onClick={() =>
                  setLocation({ ...location, line: [], routeId: undefined })
                }
                disabled={(location.line?.length ?? 0) === 0}
                className="rounded-md border border-borde bg-white px-3 py-1.5 text-sm text-texto disabled:opacity-60"
              >
                Limpiar línea
              </button>
            </div>
            {fieldErrors.line ? (
              <p className="text-sm text-primary">{fieldErrors.line}</p>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4">
          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${formId}-location`}
              className="text-sm font-semibold text-texto"
            >
              ¿Cómo se llama el lugar?
            </label>
            <input
              id={`${formId}-location`}
              name="locationLabel"
              aria-label="Ubicación (texto)"
              value={locationLabel}
              onChange={(event) => setLocationLabel(event.target.value)}
              required
              maxLength={160}
              placeholder="Centro, Av. San Martín 1450"
              className="w-full rounded-md border border-borde bg-white px-4 py-2 text-texto"
            />
            <p className="text-xs text-texto/70">
              Escribí una dirección y la buscamos por vos, o hacé clic en el mapa para mover el punto. El punto es lo que se ve en el mapa de todos los avisos.
            </p>
            {fieldErrors.locationLabel ? (
              <p className="text-sm text-primary">{fieldErrors.locationLabel}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={`${formId}-photo`}
          className="text-sm font-semibold text-texto"
        >
          Foto (opcional)
        </label>
        <input
          id={`${formId}-photo`}
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file) {
              void uploadPhoto(file);
            }
          }}
          aria-describedby={`${formId}-photo-hint`}
          className="text-sm text-texto file:mr-3 file:rounded-xl file:border file:border-dashed file:border-primary file:bg-white file:px-4 file:py-2.5 file:font-semibold file:text-primary hover:file:bg-durazno/10"
        />
        <p id={`${formId}-photo-hint`} className="text-sm text-texto/75">
          {uploading
            ? "Subiendo…"
            : photo
              ? "Foto lista."
              : "Sin foto también se publica. Le sacamos los datos de dónde la sacaste."}
        </p>
        <div className="rounded-lg border-l-2 border-primary bg-durazno/10 p-3 text-xs text-texto/80">
          <p className="font-semibold text-texto">No subas fotos de documentos ni de personas.</p>
          <p className="mt-0.5">Si la foto pasa por el filtro y queda en revisión, te avisamos y la aprobamos en el día.</p>
        </div>
        {fieldErrors.photoKey ? (
          <p className="text-sm text-primary">{fieldErrors.photoKey}</p>
        ) : null}
      </div>

      {/*
        The kind first, then the value.

        One free text field meant typing "WhatsApp 341 555 1234" and the reader got
        that sentence back and typed the number into another application by hand.
        Choosing how to be reached first means the field can ask for the shape the
        application needs, and the reader gets a button that opens it.
      */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-semibold text-texto">
          Cómo te contactan
        </legend>

        <div className="grid grid-cols-3 gap-2">
          {CONTACT_KINDS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setContactKind(option);
                setContact("");
              }}
              aria-pressed={contactKind === option}
              className={`rounded-full border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                contactKind === option
                  ? "border-primary bg-primary text-white"
                  : "border-borde bg-white text-texto hover:bg-durazno/10"
              }`}
            >
              {CONTACT_LABEL[option]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <label
            htmlFor={`${formId}-contact`}
            className="text-sm font-semibold text-texto"
          >
            {CONTACT_LABEL[contactKind]}
          </label>
          <input
            id={`${formId}-contact`}
            name="contact"
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            required
            maxLength={120}
            placeholder={CONTACT_PLACEHOLDER[contactKind]}
            aria-describedby={`${formId}-contact-hint`}
            className="rounded-md border border-borde bg-white px-4 py-2 text-texto"
          />
        </div>
      </fieldset>

      <p id={`${formId}-contact-hint`} className="text-sm text-texto/70">
        Queda cifrado y nadie lo ve hasta que el visitante lo pida. Después abre
        {contactKind === "WHATSAPP"
          ? " WhatsApp"
          : contactKind === "INSTAGRAM"
            ? " Instagram"
            : " tu correo"}{" "}
        con un botón, no con el número escrito en la pantalla.
      </p>

      {fieldErrors.contact ? (
        <p className="text-sm text-primary">{fieldErrors.contact}</p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || uploading}
        aria-busy={submitting || uploading}
        className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-70"
      >
        {submitting ? "Publicando…" : "Publicar aviso"}
      </button>
      <p className="mt-2 text-center text-xs text-texto/70">
        Tu aviso queda visible 60 días y se borra a los 60 días de publicado.
      </p>
    </form>
  );
}
