"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import {
  DEFAULT_AREA_RADIUS_M,
  DEFAULT_LOCATION,
  withLocationKind,
  type LocationValue,
  type PhotoUpload,
} from "@/components/publish/types";
import { useAccount } from "@/components/account/AccountProvider";
import {
  CONTACT_KINDS,
  CONTACT_LABEL,
  CONTACT_PLACEHOLDER,
  instagramSchema,
  sanitizeContact,
  whatsappSchema,
} from "@/lib/contact";
import { z } from "zod";
import { Bus, FileText } from "lucide-react";
import { PinIcon } from "@/components/brand/icons";
import {
  findRouteById,
  getRouteCentroid,
  getRoutesBySector,
  METROPOLITAN_SECTORS,
} from "@/data/lines/metropolitan-routes";
import { isPointInWaterBody } from "@/lib/geo-zones";
import { MAX_PHOTO_BYTES, isAllowedImageType } from "@/lib/image";
import { ProhibitedContentModal } from "@/components/ui/ProhibitedContentModal";
import { Skeleton } from "@/components/ui/Skeleton";
import { LOCATION_KIND_OPTIONS } from "@/types/listing-location";
import {
  ResumeDraftModal,
  type StoredDraftData,
} from "@/components/ui/ResumeDraftModal";

const MapPicker = dynamic(() => import("@/components/map/MapPicker"), {
  ssr: false,
  loading: () => (
    <div
      aria-busy="true"
      aria-label="Cargando el mapa"
      className="relative flex h-56 items-center justify-center overflow-hidden rounded-xl border border-borde sm:h-72"
      role="status"
    >
      <Skeleton className="absolute inset-0 rounded-xl" />
      <span className="relative text-xs text-texto/80">Cargando el mapa…</span>
    </div>
  ),
});

type ProblemResponse = {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
};

const DRAFT_STORAGE_KEY = "zafe_publish_draft";

async function readProblem(response: Response): Promise<ProblemResponse> {
  try {
    return (await response.json()) as ProblemResponse;
  } catch {
    return {};
  }
}

export function PublishForm({
  initialSignedIn = false,
}: Readonly<{ initialSignedIn?: boolean }>) {
  const router = useRouter();
  const formId = useId();
  const { openAccount } = useAccount();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [type, setType] = useState<"LOST" | "FOUND">("LOST");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [contact, setContact] = useState("");
  const [contactKind, setContactKind] = useState<"WHATSAPP" | "INSTAGRAM" | "EMAIL">("WHATSAPP");
  const [location, setLocation] = useState<LocationValue>(DEFAULT_LOCATION);
  const [photo, setPhoto] = useState<PhotoUpload | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const photoPreviewRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [prohibitedModal, setProhibitedModal] = useState<{
    open: boolean;
    strikes: number;
    blocked: boolean;
    message?: string | null;
  }>({
    open: false,
    strikes: 1,
    blocked: false,
    message: null,
  });

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [reverseGeocoding, setReverseGeocoding] = useState(false);
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<
    { label: string; lat: number; lng: number }[]
  >([]);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseRequestIdRef = useRef(0);
  const searchCacheRef = useRef<Map<string, { label: string; lat: number; lng: number }[]>>(new Map());

  const [isHydrated, setIsHydrated] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<StoredDraftData | null>(null);
  const [showResumeModal, setShowResumeModal] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const stored =
          localStorage.getItem(DRAFT_STORAGE_KEY) ||
          sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as StoredDraftData;
          const hasDraftContent = Boolean(
            parsed.title?.trim() ||
              parsed.description?.trim() ||
              parsed.locationLabel?.trim() ||
              parsed.contact?.trim() ||
              parsed.photo ||
              (parsed.step && parsed.step > 1),
          );

          if (hasDraftContent) {
            setPendingDraft(parsed);
            setShowResumeModal(true);
          }
        }
      } catch {}
      setIsHydrated(true);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      try {
        reverseAbortRef.current?.abort();
      } catch {}
      if (photoPreviewRef.current) {
        URL.revokeObjectURL(photoPreviewRef.current);
      }
    };
  }, []);

  function handleResumeDraft() {
    if (!pendingDraft) return;

    if (pendingDraft.type) setType(pendingDraft.type);
    if (pendingDraft.title) setTitle(pendingDraft.title);
    if (pendingDraft.description) setDescription(pendingDraft.description);
    if (pendingDraft.locationLabel) {
      setLocationLabel(pendingDraft.locationLabel);
      setQuery(pendingDraft.locationLabel);
    }
    if (pendingDraft.location) setLocation(pendingDraft.location as LocationValue);
    if (pendingDraft.contact) setContact(pendingDraft.contact);
    if (pendingDraft.contactKind) setContactKind(pendingDraft.contactKind);
    if (pendingDraft.step) setStep(pendingDraft.step);
    if (pendingDraft.photo) setPhoto(pendingDraft.photo as PhotoUpload);
    if (pendingDraft.photoFileName) setPhotoFileName(pendingDraft.photoFileName);

    setPendingDraft(null);
    setShowResumeModal(false);
  }

  function handleDiscardDraft() {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
    setPendingDraft(null);
    setShowResumeModal(false);
  }

  useEffect(() => {
    if (!isHydrated) return;

    const hasContent = Boolean(
      title.trim() ||
        description.trim() ||
        locationLabel.trim() ||
        contact.trim() ||
        photo ||
        step > 1,
    );

    if (hasContent) {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            type,
            title,
            description,
            locationLabel,
            location,
            contact,
            contactKind,
            step,
            photo,
            photoFileName,
            updatedAt: Date.now(),
          }),
        );
      } catch {}
    }
  }, [
    isHydrated,
    type,
    title,
    description,
    locationLabel,
    location,
    contact,
    contactKind,
    step,
    photo,
    photoFileName,
  ]);

  useEffect(() => {
    if (step !== 2 || !isUserTyping) return;
    const trimmed = query.trim();
    if (trimmed.length < 3) return;

    const cacheKey = trimmed.toLowerCase();
    const cached = searchCacheRef.current.get(cacheKey);
    if (cached) {
      setSuggestions(cached);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
        if (!active) return;
        if (response.ok) {
          const data = (await response.json()) as {
            results: { label: string; lat: number; lng: number }[];
          };
          if (active) {
            const list = data.results ?? [];
            searchCacheRef.current.set(cacheKey, list);
            setSuggestions(list);
          }
        } else if (active) {
          setSuggestions([]);
        }
      } catch {
        if (active) {
          setSuggestions([]);
        }
      } finally {
        if (active) {
          setSearching(false);
        }
      }
    }, 280);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, step, isUserTyping]);

  function saveDraft(targetStep = step) {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          type,
          title,
          description,
          locationLabel,
          location,
          contact,
          contactKind,
          step: targetStep,
          photo,
          photoFileName,
          updatedAt: Date.now(),
        }),
      );
    } catch {}
  }

  function clearFeedback() {
    setError(null);
    setFieldErrors({});
  }

  function handleLocationInputChange(value: string) {
    setIsUserTyping(true);
    setQuery(value);
    setLocationLabel(value);
    if (value.trim().length < 3) {
      setSuggestions([]);
    }
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
  }

  function applySuggestion(suggestion: { label: string; lat: number; lng: number }) {
    setIsUserTyping(false);
    setLocation((current) => ({
      ...current,
      lat: suggestion.lat,
      lng: suggestion.lng,
    }));
    setLocationLabel(suggestion.label);
    setQuery(suggestion.label);
    setSuggestions([]);
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
  }

  function handleSelectBusRoute(routeId: string) {
    const route = findRouteById(routeId);
    if (!route) return;

    const centroid = getRouteCentroid(route);
    const label = route.name;

    setIsUserTyping(false);
    setSuggestions([]);
    setLocationLabel(label);
    setQuery(label);
    setLocation({
      kind: "ROUTE",
      routeId: route.id,
      lat: centroid.lat,
      lng: centroid.lng,
    });
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
    if (fieldErrors.routeId) {
      setFieldErrors((prev) => ({ ...prev, routeId: "" }));
    }
  }

  async function handleMapPick(lat: number, lng: number) {
    if (reverseAbortRef.current) {
      try {
        reverseAbortRef.current.abort();
      } catch {}
      reverseAbortRef.current = null;
    }

    const requestId = ++reverseRequestIdRef.current;
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    setIsUserTyping(false);
    setSuggestions([]);
    setLocation((current) => ({
      ...current,
      lat,
      lng,
    }));
    if (isPointInWaterBody(lat, lng)) {
      setReverseGeocoding(false);
      setLocationLabel("");
      setQuery("");
      setFieldErrors((prev) => ({
        ...prev,
        locationLabel:
          "Esa ubicación está en una zona de agua o no habitable (río, laguna o bañado). Marcá el punto sobre tierra firme.",
      }));
      return;
    }
    setReverseGeocoding(true);
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
    try {
      const response = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`, {
        signal: controller.signal,
      });
      if (requestId !== reverseRequestIdRef.current) return;
      if (response.ok) {
        const data = (await response.json()) as { label?: string };
        if (data.label && requestId === reverseRequestIdRef.current) {
          setLocationLabel(data.label);
          setQuery(data.label);
        }
      }
    } catch {
    } finally {
      if (requestId === reverseRequestIdRef.current) {
        setReverseGeocoding(false);
      }
    }
  }

  function removePhoto() {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setPhotoPreview(null);
    setPhotoFileName(null);
    setPhoto(null);
  }

  async function uploadPhoto(file: File) {
    clearFeedback();

    if (!isAllowedImageType(file.type)) {
      setError("La foto tiene que ser JPG, PNG, WebP o AVIF.");
      removePhoto();
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setError("La foto supera el máximo de 5 MB.");
      removePhoto();
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
    }
    photoPreviewRef.current = objectUrl;
    setPhotoPreview(objectUrl);
    setPhotoFileName(file.name);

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
        if (
          presignResponse.status === 403 ||
          presignResponse.status === 429 ||
          problem.detail?.includes("suspendido") ||
          problem.detail?.includes("intentos")
        ) {
          removePhoto();
          setProhibitedModal({
            open: true,
            strikes: 3,
            blocked: true,
            message:
              problem.detail ??
              "Tu acceso quedó suspendido temporalmente por reiterados intentos. Probá de nuevo más tarde.",
          });
          return;
        }

        setError(problem.detail ?? "No pudimos preparar la subida de la foto.");
        removePhoto();
        return;
      }

      const { key, url } = (await presignResponse.json()) as {
        key: string;
        url: string;
      };

      let uploadSucceeded = false;

      try {
        const uploadResponse = await fetch(url, {
          method: "PUT",
          headers: { "content-type": file.type },
          body: file,
        });

        if (uploadResponse.ok) {
          uploadSucceeded = true;
        }
      } catch {}

      if (!uploadSucceeded) {
        try {
          const directResponse = await fetch("/api/uploads/direct", {
            method: "POST",
            headers: {
              "content-type": file.type,
              "x-upload-key": key,
            },
            body: file,
          });

          if (directResponse.ok) {
            uploadSucceeded = true;
          } else {
            const problem = await readProblem(directResponse);
            if (
              directResponse.status === 403 ||
              directResponse.status === 429 ||
              problem.errors?.nsfw ||
              problem.detail?.includes("contenido no permitido") ||
              problem.detail?.includes("contenido explícito") ||
              problem.detail?.includes("suspendido") ||
              problem.detail?.includes("intentos")
            ) {
              const strikeMsg = problem.errors?.nsfw?.[0];
              const match = strikeMsg?.match(/Infracción (\d+) de (\d+)/);
              const currentStrikes = match ? parseInt(match[1], 10) : 1;
              const isBlocked = directResponse.status === 403 || directResponse.status === 429;

              removePhoto();
              setProhibitedModal({
                open: true,
                strikes: currentStrikes,
                blocked: isBlocked,
                message:
                  directResponse.status === 429
                    ? (problem.detail ?? "Demasiados intentos desde esta conexión. Probá de nuevo más tarde.")
                    : null,
              });
              return;
            }
          }
        } catch {}
      }

      if (!uploadSucceeded) {
        setError("No pudimos subir la foto. Probá de nuevo.");
        removePhoto();
        return;
      }

      setPhoto({ key, contentType: file.type });
      setStatus("Foto lista.");
    } catch {
      setError("Falló la subida de la foto. Revisá tu conexión.");
      removePhoto();
    } finally {
      setUploading(false);
    }
  }

  function advanceFromStep1() {
    clearFeedback();
    let hasError = false;
    const errors: Record<string, string> = {};

    if (title.trim().length < 4) {
      errors.title = "Escribí un título de al menos 4 caracteres.";
      hasError = true;
    }

    if (description.trim().length < 4) {
      errors.description = "Escribí una descripción de al menos 4 caracteres.";
      hasError = true;
    }

    if (hasError) {
      setFieldErrors(errors);
      return;
    }

    setStep(2);
    if (!locationLabel.trim()) {
      handleMapPick(location.lat, location.lng);
    }
  }

  function advanceFromStep2() {
    clearFeedback();
    let hasError = false;
    const errors: Record<string, string> = {};

    if (location.kind === "ROUTE") {
      if (!location.routeId) {
        errors.routeId = "Elegí la línea de colectivo donde ocurrió.";
        hasError = true;
      }
    } else {
      if (isPointInWaterBody(location.lat, location.lng)) {
        errors.locationLabel =
          "Esa ubicación está en una zona de agua o no habitable (río, laguna o bañado). Marcá el punto sobre tierra firme.";
        hasError = true;
      }

      let resolvedLabel = locationLabel.trim();
      if (resolvedLabel.length < 3) {
        if (location.lat && location.lng) {
          resolvedLabel = "Ubicación en Santa Fe";
          setLocationLabel(resolvedLabel);
          setQuery(resolvedLabel);
        } else {
          errors.locationLabel = "Escribí una calle o tocá el mapa para ubicar el aviso.";
          hasError = true;
        }
      }

      if (location.kind === "AREA" && !location.radiusM) {
        errors.radiusM = "Indicá el radio de la zona.";
        hasError = true;
      }
    }

    if (hasError) {
      setFieldErrors(errors);
      return;
    }

    setStep(3);
  }

  function goToStep(target: 1 | 2 | 3) {
    if (target === step) return;
    if (target < step) {
      setStep(target);
      return;
    }
    if (target === 2) {
      advanceFromStep1();
      return;
    }
    if (target === 3) {
      if (title.trim().length < 4 || description.trim().length < 4) {
        advanceFromStep1();
        return;
      }
      if (location.kind === "ROUTE") {
        if (!location.routeId) {
          setStep(2);
          advanceFromStep2();
          return;
        }
      } else if (locationLabel.trim().length < 3) {
        setStep(2);
        advanceFromStep2();
        return;
      }
      setStep(3);
    }
  }

  function validateAllSteps(): boolean {
    const errors: Record<string, string> = {};

    if (title.trim().length < 4) {
      errors.title = "Escribí un título de al menos 4 caracteres.";
    }

    if (description.trim().length < 4) {
      errors.description = "Escribí una descripción de al menos 4 caracteres.";
    }

    if (errors.title || errors.description) {
      setStep(1);
      setFieldErrors(errors);
      return false;
    }

    if (location.kind === "AREA" && !location.radiusM) {
      setStep(2);
      setFieldErrors({ radiusM: "Indicá el radio de la zona." });
      return false;
    }

    if (location.kind === "ROUTE") {
      if (!location.routeId) {
        setStep(2);
        setFieldErrors({ routeId: "Elegí la línea de colectivo donde ocurrió." });
        return false;
      }
    } else {
      if (isPointInWaterBody(location.lat, location.lng)) {
        setStep(2);
        setFieldErrors({
          locationLabel:
            "Esa ubicación está en una zona de agua o no habitable (río, laguna o bañado). Marcá el punto sobre tierra firme.",
        });
        return false;
      }
      if (locationLabel.trim().length < 3) {
        setStep(2);
        setFieldErrors({
          locationLabel: "Escribí una calle o tocá el mapa para ubicar el aviso.",
        });
        return false;
      }
    }

    if (!contact.trim()) {
      setStep(3);
      setFieldErrors({
        contact: "Completá el dato de contacto para que puedan comunicarse con vos.",
      });
      return false;
    }

    if (contactKind === "INSTAGRAM") {
      const parsed = instagramSchema.safeParse(contact);
      if (!parsed.success) {
        setStep(3);
        setFieldErrors({
          contact:
            parsed.error.issues[0]?.message ??
            "El usuario de Instagram solo puede tener letras, números, puntos y guiones bajos.",
        });
        return false;
      }
    } else if (contactKind === "WHATSAPP") {
      const parsed = whatsappSchema.safeParse(contact);
      if (!parsed.success) {
        setStep(3);
        setFieldErrors({
          contact:
            parsed.error.issues[0]?.message ??
            "Escribí solo números para el WhatsApp.",
        });
        return false;
      }
    } else if (contactKind === "EMAIL") {
      const parsed = z
        .string()
        .trim()
        .email("Escribí un correo electrónico válido (ej. nombre@ejemplo.com).")
        .safeParse(contact);
      if (!parsed.success) {
        setStep(3);
        setFieldErrors({
          contact: "Escribí un correo electrónico válido (ej. nombre@ejemplo.com).",
        });
        return false;
      }
    }

    return true;
  }

  async function executeSubmit() {
    clearFeedback();

    if (!validateAllSteps()) {
      return;
    }

    const cleanContact = sanitizeContact(contactKind, contact);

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
          routeId: location.kind === "ROUTE" ? location.routeId : undefined,
          contact: cleanContact,
          contactKind,
          photoKey: photo?.key,
          photoContentType: photo?.contentType,
        }),
      });

      if (!response.ok) {
        const problem = await readProblem(response);

        if (response.status === 401) {
          setSubmitting(false);
          saveDraft(3);
          try {
            sessionStorage.setItem("zafe_auto_publish", "true");
          } catch {}
          openAccount(
            "Para publicar un aviso necesitamos que entres a tu cuenta. Al iniciar sesión se publicará automáticamente.",
          );
          return;
        }

        if (
          response.status === 403 ||
          response.status === 429 ||
          problem.errors?.nsfw ||
          problem.errors?.photoKey ||
          problem.detail?.includes("contenido no permitido") ||
          problem.detail?.includes("contenido explícito") ||
          problem.detail?.includes("suspendido") ||
          problem.detail?.includes("intentos")
        ) {
          const strikeMsg = problem.errors?.nsfw?.[0];
          const match = strikeMsg?.match(/Infracción (\d+) de (\d+)/);
          const currentStrikes = match ? parseInt(match[1], 10) : 1;
          const isBlocked = response.status === 403 || response.status === 429;
          const isExplicit =
            Boolean(problem.errors?.nsfw) ||
            Boolean(problem.detail?.includes("contenido no permitido")) ||
            Boolean(problem.detail?.includes("contenido explícito"));

          removePhoto();
          setFieldErrors({});

          if (isExplicit || isBlocked) {
            setProhibitedModal({
              open: true,
              strikes: currentStrikes,
              blocked: isBlocked,
              message:
                response.status === 429
                  ? (problem.detail ?? "Demasiados intentos desde esta conexión. Probá de nuevo más tarde.")
                  : null,
            });
          } else {
            setProhibitedModal({
              open: true,
              strikes: 1,
              blocked: false,
              message:
                problem.errors?.photoKey?.[0] ??
                problem.detail ??
                "La foto no llegó a subirse o no es válida. Volvé a intentarlo o publicá sin foto.",
            });
          }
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

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        sessionStorage.removeItem("zafe_auto_publish");
      } catch {}

      router.push("/published?created=1");
    } catch {
      setError("Falló la publicación. Probá de nuevo.");
      setStatus(null);
    } finally {
      setSubmitting(false);
    }
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void executeSubmit();
  }

  const executeSubmitRef = useRef(executeSubmit);
  useEffect(() => {
    executeSubmitRef.current = executeSubmit;
  });

  useEffect(() => {
    if (!isHydrated) return;

    let shouldAutoPublish = false;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hasParam = searchParams.get("autoPublish") === "1";
      const hasStorage = sessionStorage.getItem("zafe_auto_publish") === "true";
      shouldAutoPublish = hasParam || hasStorage;

      if (shouldAutoPublish && initialSignedIn) {
        sessionStorage.removeItem("zafe_auto_publish");
        if (hasParam) {
          window.history.replaceState({}, "", window.location.pathname);
        }
      }
    } catch {}

    if (shouldAutoPublish && initialSignedIn) {
      const timer = setTimeout(() => {
        void executeSubmitRef.current();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isHydrated, initialSignedIn]);

  const radiusM = location.radiusM ?? DEFAULT_AREA_RADIUS_M;

  return (
    <form onSubmit={submit} className="flex h-full flex-col justify-start gap-2.5 max-w-xl mx-auto w-full" noValidate>
      <div aria-live="polite" className="sr-only">
        {status}
      </div>

      <nav aria-label="Progreso de publicación" className="shrink-0">
        <ol className="flex items-center justify-between gap-2 max-w-sm mx-auto px-1">
          <li className="flex-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="group flex items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 1
                    ? "bg-primary text-white shadow-xs font-bold scale-105"
                    : step > 1
                    ? "bg-primary/20 text-primary font-semibold"
                    : "border border-borde bg-white text-texto/60"
                }`}
              >
                1
              </span>
              <span className={`transition-colors duration-200 ${step === 1 ? "text-primary font-bold" : "text-texto/70 group-hover:text-texto"}`}>
                Aviso
              </span>
            </button>
            <span className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${step > 1 ? "bg-primary" : "bg-borde"}`} aria-hidden="true" />
          </li>

          <li className="flex-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="group flex items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 2
                    ? "bg-primary text-white shadow-xs font-bold scale-105"
                    : step > 2
                    ? "bg-primary/20 text-primary font-semibold"
                    : "border border-borde bg-white text-texto/60"
                }`}
              >
                2
              </span>
              <span className={`transition-colors duration-200 ${step === 2 ? "text-primary font-bold" : "text-texto/70 group-hover:text-texto"}`}>
                Ubicación
              </span>
            </button>
            <span className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${step > 2 ? "bg-primary" : "bg-borde"}`} aria-hidden="true" />
          </li>

          <li className="flex items-center">
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="group flex items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 3
                    ? "bg-primary text-white shadow-xs font-bold scale-105"
                    : "border border-borde bg-white text-texto/60"
                }`}
              >
                3
              </span>
              <span className={`transition-colors duration-200 ${step === 3 ? "text-primary font-bold" : "text-texto/70 group-hover:text-texto"}`}>
                Contacto
              </span>
            </button>
          </li>
        </ol>
      </nav>

      {error && !fieldErrors.photoKey ? (
        <p
          role="alert"
          className="shrink-0 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs text-red-700 font-medium"
        >
          {error}
        </p>
      ) : null}

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {step === 1 && (
          <div className="rounded-2xl border border-borde bg-white p-4 sm:p-6 shadow-xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden animate-step-enter">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-texto">
                ¿Qué querés publicar?
              </h2>
              <p className="text-xs sm:text-sm text-texto/70">
                Elegí si lo perdiste o lo encontraste y contanos los detalles para identificarlo.
              </p>
            </div>

            <div className="flex-1 min-h-0 flex flex-col gap-4 sm:gap-5 overflow-y-auto pr-0.5 py-2">
              <fieldset className="flex flex-col gap-2 shrink-0">
                <legend className="sr-only">Tipo de aviso</legend>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <label
                    className={`flex min-h-[68px] sm:min-h-[76px] cursor-pointer items-start gap-3 rounded-2xl border p-3.5 sm:p-4 transition-all focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
                      type === "LOST"
                        ? "border-perdido bg-perdido/10 text-perdido shadow-xs ring-2 ring-perdido/20"
                        : "border-borde bg-white text-texto/80 hover:bg-neutral-50 hover:border-neutral-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${formId}-type`}
                      value="LOST"
                      checked={type === "LOST"}
                      onChange={() => setType("LOST")}
                      className="sr-only"
                    />
                    <span className="mt-1 size-2.5 shrink-0 rounded-full bg-perdido" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm sm:text-base font-bold text-texto">Lo perdí</span>
                      <span className="text-xs leading-normal text-texto/65">
                        Mascota, llaves, mochila o billetera
                      </span>
                    </div>
                  </label>
                  <label
                    className={`flex min-h-[68px] sm:min-h-[76px] cursor-pointer items-start gap-3 rounded-2xl border p-3.5 sm:p-4 transition-all focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
                      type === "FOUND"
                        ? "border-encontrado bg-encontrado/10 text-encontrado shadow-xs ring-2 ring-encontrado/20"
                        : "border-borde bg-white text-texto/80 hover:bg-neutral-50 hover:border-neutral-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${formId}-type`}
                      value="FOUND"
                      checked={type === "FOUND"}
                      onChange={() => setType("FOUND")}
                      className="sr-only"
                    />
                    <span className="mt-1 size-2.5 shrink-0 rounded-full bg-encontrado" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm sm:text-base font-bold text-texto">Lo encontré</span>
                      <span className="text-xs leading-normal text-texto/65">
                        En la vía pública o transporte
                      </span>
                    </div>
                  </label>
                </div>
              </fieldset>

              <div className="flex flex-col gap-1.5 shrink-0">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${formId}-title`} className="text-xs sm:text-sm font-semibold text-texto">
                    Título del aviso <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <span className="text-xs text-texto/50">{title.length}/120</span>
                </div>
                <input
                  id={`${formId}-title`}
                  name="title"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: "" }));
                    }
                  }}
                  required
                  maxLength={120}
                  placeholder="Ej. Billetera de cuero marrón, Perro caniche blanco"
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? `${formId}-title-error` : undefined}
                  className="rounded-xl border border-borde bg-white px-3.5 py-2.5 text-sm text-texto transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                />
                {fieldErrors.title ? (
                  <p id={`${formId}-title-error`} className="text-xs text-red-600 font-medium">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-1 min-h-0 flex-col gap-1.5">
                <div className="flex items-center justify-between shrink-0">
                  <label htmlFor={`${formId}-description`} className="text-xs sm:text-sm font-semibold text-texto">
                    Descripción y detalles <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <span className="text-xs text-texto/50">{description.length}/2000</span>
                </div>
                <textarea
                  id={`${formId}-description`}
                  name="description"
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    if (fieldErrors.description) {
                      setFieldErrors((prev) => ({ ...prev, description: "" }));
                    }
                  }}
                  required
                  rows={6}
                  maxLength={2000}
                  placeholder="Detalles para reconocerlo: marcas, color, señas o qué tenía adentro."
                  aria-invalid={Boolean(fieldErrors.description)}
                  aria-describedby={fieldErrors.description ? `${formId}-description-error` : undefined}
                  className="flex-1 min-h-[140px] sm:min-h-[180px] resize-none rounded-xl border border-borde bg-white p-3.5 text-sm text-texto transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200 leading-relaxed"
                />
                {fieldErrors.description ? (
                  <p id={`${formId}-description-error`} className="text-xs text-red-600 font-medium shrink-0">
                    {fieldErrors.description}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-borde/70 mt-auto">
              <div />
              <button
                type="button"
                onClick={advanceFromStep1}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark active:scale-95"
              >
                Continuar a Ubicación →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="rounded-2xl border border-borde bg-white p-4 sm:p-6 shadow-xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden animate-step-enter">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-texto">
                ¿Dónde ocurrió? <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
              </h2>
              <p className="text-xs sm:text-sm text-texto/70">
                {location.kind === "ROUTE"
                  ? "Elegí la línea urbana o interurbana donde perdiste o encontraste el objeto."
                  : "Buscá la calle o tocá directamente en el mapa para ubicar el lugar."}
              </p>
            </div>

            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden py-1">

            <div className="flex flex-col gap-2 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {LOCATION_KIND_OPTIONS.map(({ value, label }) => {
                  const active = location.kind === value;

                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        if (value === "ROUTE") {
                          if (location.kind !== "ROUTE") {
                            setLocation((current) => withLocationKind(current, value));
                          }
                          return;
                        }

                        setLocation((current) => withLocationKind(current, value));
                        if (!locationLabel.trim() || location.kind === "ROUTE") {
                          handleMapPick(location.lat, location.lng);
                        }
                      }}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all ${
                        value === "ROUTE" ? "flex items-center justify-center gap-1" : ""
                      } ${
                        active
                          ? "border-primary bg-primary text-white shadow-xs font-bold"
                          : "border-borde bg-white text-texto/80 hover:bg-neutral-50"
                      }`}
                    >
                      {value === "ROUTE" ? (
                        <>
                          <Bus className="size-3.5 shrink-0" />
                          <span>{label}</span>
                        </>
                      ) : (
                        label
                      )}
                    </button>
                  );
                })}
              </div>

              {location.kind === "AREA" ? (
                <div className="flex flex-col gap-1.5 rounded-xl border border-borde bg-neutral-50/70 p-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-texto">Rango de búsqueda</span>
                    <span className="font-bold text-primary">
                      {radiusM >= 1000 ? `${radiusM / 1000} km` : `${radiusM} m`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { value: 100, label: "100 m", hint: "1 cuadra" },
                      { value: 300, label: "300 m", hint: "3 cuadras" },
                      { value: 500, label: "500 m", hint: "5 cuadras" },
                      { value: 1000, label: "1 km", hint: "Barrio" },
                    ].map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setLocation((cur) => ({ ...cur, radiusM: preset.value }))}
                        aria-pressed={radiusM === preset.value}
                        className={`flex flex-col items-center justify-center min-h-[42px] py-1 px-1 rounded-lg border text-xs transition-all ${
                          radiusM === preset.value
                            ? "border-primary bg-primary text-white shadow-xs font-bold"
                            : "border-borde bg-white text-texto/80 hover:bg-neutral-50"
                        }`}
                      >
                        <span className="font-semibold">{preset.label}</span>
                        <span
                          className={`text-[10px] ${
                            radiusM === preset.value ? "text-white/80" : "text-texto/50"
                          }`}
                        >
                          {preset.hint}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {location.kind === "ROUTE" ? (
              <div className="flex flex-col gap-1 shrink-0">
                <label
                  htmlFor={`${formId}-bus-route`}
                  className="text-xs font-semibold text-texto flex items-center justify-between"
                >
                  <span>Línea de colectivo</span>
                  <span className="text-[11px] font-normal text-texto/60">
                    Santa Fe y área metropolitana
                  </span>
                </label>
                <div className="relative flex items-center">
                  <select
                    id={`${formId}-bus-route`}
                    name="busRoute"
                    value={location.routeId ?? ""}
                    onChange={(event) => handleSelectBusRoute(event.target.value)}
                    aria-invalid={Boolean(fieldErrors.routeId)}
                    aria-describedby={fieldErrors.routeId ? `${formId}-route-error` : undefined}
                    className="w-full rounded-xl border border-borde bg-white px-3.5 py-2.5 text-sm text-texto transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                  >
                    <option value="" disabled>
                      Seleccioná una línea de colectivo...
                    </option>
                    {METROPOLITAN_SECTORS.filter((s) => s.id !== "ALL").map((sector) => {
                      const routes = getRoutesBySector(sector.id);
                      return (
                        <optgroup key={sector.id} label={sector.label}>
                          {routes.map((route) => (
                            <option key={route.id} value={route.id}>
                              {route.name}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
                {fieldErrors.routeId ? (
                  <p id={`${formId}-route-error`} className="text-xs text-red-600 font-medium">
                    {fieldErrors.routeId}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="relative flex flex-col gap-1 shrink-0">
                <div className="relative flex items-center">
                  <input
                    id={`${formId}-location`}
                    name="locationLabel"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-label="Ubicación (texto)"
                    value={locationLabel}
                    onChange={(event) => handleLocationInputChange(event.target.value)}
                    required
                    maxLength={160}
                    placeholder="Buscá calle o altura (ej. San Martín 1800, Bv. Gálvez)"
                    aria-invalid={Boolean(fieldErrors.locationLabel)}
                    aria-controls={suggestions.length > 0 ? "location-suggestions" : undefined}
                    aria-expanded={suggestions.length > 0}
                    className="w-full rounded-xl border border-borde bg-white px-3.5 py-2.5 text-sm text-texto transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 pr-9 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                  />
                  {searching || reverseGeocoding ? (
                    <span
                      className="absolute right-3 size-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
                      aria-label="Buscando"
                    />
                  ) : locationLabel ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserTyping(false);
                        setLocationLabel("");
                        setQuery("");
                        setSuggestions([]);
                      }}
                      aria-label="Borrar texto de ubicación"
                      className="absolute right-2.5 flex size-5 items-center justify-center rounded-full text-texto/40 hover:text-texto hover:bg-neutral-100"
                    >
                      ✕
                    </button>
                  ) : null}
                </div>

                {fieldErrors.locationLabel ? (
                  <p className="text-xs text-red-600 font-medium">{fieldErrors.locationLabel}</p>
                ) : null}

                {suggestions.length > 0 ? (
                  <ul
                    id="location-suggestions"
                    className="absolute top-full left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-borde bg-white p-1.5 shadow-float"
                  >
                    {suggestions.map((suggestion) => (
                      <li key={`${suggestion.lat}-${suggestion.lng}-${suggestion.label}`}>
                        <button
                          type="button"
                          onClick={() => applySuggestion(suggestion)}
                          className="group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-texto hover:bg-primary/10 transition"
                        >
                          <PinIcon size={14} className="shrink-0 text-muted group-hover:text-primary transition-colors" />
                          <span className="line-clamp-1">{suggestion.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}

            <div className="flex-1 min-h-[200px] sm:min-h-[250px] w-full overflow-hidden rounded-2xl border border-borde shadow-2xs">
              <MapPicker
                value={location}
                onChange={setLocation}
                onPickPoint={handleMapPick}
                className="h-full w-full"
              />
            </div>

            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-borde/70 mt-auto">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-borde bg-white px-5 text-sm font-semibold text-texto transition hover:bg-neutral-50 active:scale-95"
              >
                ← Volver
              </button>

              <button
                type="button"
                onClick={advanceFromStep2}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark active:scale-95"
              >
                Continuar a Contacto →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="rounded-2xl border border-borde bg-white p-4 sm:p-6 shadow-xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden animate-step-enter">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-texto">
                Foto y cómo contactarte
              </h2>
              <p className="text-xs sm:text-sm text-texto/70">
                Dejá un medio de contacto para que puedan comunicarse con vos. Tu aviso permanecerá activo hasta que confirmes que fue recuperado o resuelto.
              </p>
            </div>

            <div className="flex-1 min-h-0 flex flex-col gap-4 sm:gap-5 overflow-y-auto pr-0.5 py-2">
              <div className="flex flex-col gap-1.5 shrink-0">
                <span className="text-xs sm:text-sm font-semibold text-texto">Foto (opcional)</span>
                {photo ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-borde bg-white p-3 shadow-2xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative size-14 sm:size-16 shrink-0 overflow-hidden rounded-xl border border-borde bg-neutral-100 flex items-center justify-center">
                        {photoPreview ? (
                          <Image
                            src={photoPreview}
                            alt="Vista previa de la foto"
                            fill
                            unoptimized
                            sizes="(max-width: 640px) 56px, 64px"
                            className="object-cover"
                          />
                        ) : (
                          <FileText className="size-6 text-primary" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-texto truncate">
                          {photoFileName ?? "Foto adjunta"}
                        </p>
                        <p className="text-xs text-primary font-medium">
                          Foto lista para publicar
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removePhoto}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-borde bg-white px-3.5 py-2 text-xs font-semibold text-texto/80 transition hover:bg-neutral-50 hover:text-red-600 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Quitar foto
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-borde bg-white p-4 text-center transition hover:border-primary/50 hover:bg-neutral-50/50 min-h-[80px]">
                    <input
                      ref={fileInputRef}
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
                      className="sr-only"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-primary">
                      {uploading ? "Subiendo foto…" : "+ Subir una foto"}
                    </span>
                    <span className="mt-1 text-xs text-texto/60">
                      Sin fotos de documentos ni personas. Se publica igual sin foto.
                    </span>
                  </label>
                )}
                {fieldErrors.photoKey ? (
                  <p className="text-xs text-red-600 font-medium">{fieldErrors.photoKey}</p>
                ) : null}
              </div>

              <fieldset className="flex flex-col gap-2 shrink-0">
                <legend className="text-xs sm:text-sm font-semibold text-texto">
                  Cómo te contactan <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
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
                      className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all ${
                        contactKind === option
                          ? "border-primary bg-primary text-white shadow-xs font-bold"
                          : "border-borde bg-white text-texto/80 hover:bg-neutral-50"
                      }`}
                    >
                      {CONTACT_LABEL[option]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-1 mt-1">
                  <label htmlFor={`${formId}-contact`} className="sr-only">
                    {CONTACT_LABEL[contactKind]}
                  </label>
                  <input
                    id={`${formId}-contact`}
                    name="contact"
                    value={contact}
                    onChange={(event) => {
                      setContact(event.target.value);
                      if (fieldErrors.contact) {
                        setFieldErrors((prev) => ({ ...prev, contact: "" }));
                      }
                    }}
                    onBlur={() => {
                      if (contact.trim()) {
                        const clean = sanitizeContact(contactKind, contact);
                        if (
                          contactKind === "INSTAGRAM" &&
                          (contact.trim().startsWith("@") || contact.includes("instagram.com"))
                        ) {
                          setContact(clean);
                        } else if (
                          contactKind === "WHATSAPP" &&
                          /[\s\-_()]/.test(contact)
                        ) {
                          setContact(clean);
                        }
                      }
                    }}
                    required
                    maxLength={120}
                    placeholder={CONTACT_PLACEHOLDER[contactKind]}
                    aria-label={CONTACT_LABEL[contactKind]}
                    aria-invalid={Boolean(fieldErrors.contact)}
                className="rounded-xl border border-borde bg-white px-3.5 py-2.5 text-sm text-texto transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                  />
                  {fieldErrors.contact ? (
                    <p className="text-xs text-red-600 font-medium">{fieldErrors.contact}</p>
                  ) : null}
                </div>

                <p className="text-xs text-texto/65 leading-relaxed">
                  Tus datos quedan protegidos y solo se muestran a quien quiera ayudarte mediante un botón seguro.
                </p>
              </fieldset>

              {!initialSignedIn ? (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4 text-xs text-texto/80 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <p className="font-semibold text-primary text-sm">Publicá en un toque, sin contraseñas</p>
                    <p className="leading-relaxed text-texto/70 text-xs">
                      Al publicar, iniciás sesión con Google o por correo. Después podés encontrar el aviso en «Mis avisos» y marcarlo como resuelto. Para borrarlo, guardá el enlace privado que aparece al publicar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      saveDraft(3);
                      openAccount("Iniciá sesión para publicar tu aviso.");
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center shrink-0 rounded-xl border border-primary/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary shadow-2xs hover:bg-primary/5 transition active:scale-95"
                  >
                    ¿Ya tenés cuenta? Entrá acá
                  </button>
                </div>
              ) : null}
            </div>

            <p className="text-sm leading-relaxed text-texto/80">
              Antes de publicar, revisá las{" "}
              <Link
                href="/terms#reglas-para-publicar"
                className="font-medium text-primary-dark underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                reglas para publicar
              </Link>{" "}
              y cómo tratamos tus datos en la{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary-dark underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                página de privacidad
              </Link>
              .
            </p>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-borde/70 mt-auto">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-borde bg-white px-5 text-sm font-semibold text-texto transition hover:bg-neutral-50 active:scale-95"
              >
                ← Volver
              </button>

              <button
                type="submit"
                disabled={submitting || uploading}
                aria-busy={submitting || uploading}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark disabled:opacity-60 active:scale-95"
              >
                {submitting ? "Publicando…" : "Publicar aviso"}
              </button>
            </div>
          </div>
        )}
      </div>

      <ProhibitedContentModal
        open={prohibitedModal.open}
        strikes={prohibitedModal.strikes}
        blocked={prohibitedModal.blocked}
        message={prohibitedModal.message}
        onClose={() => setProhibitedModal((prev) => ({ ...prev, open: false }))}
      />

      <ResumeDraftModal
        open={showResumeModal}
        draft={pendingDraft}
        onResume={handleResumeDraft}
        onDiscard={handleDiscardDraft}
      />
    </form>
  );
}
