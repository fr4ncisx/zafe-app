"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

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
import { Bus } from "lucide-react";
import { PinIcon } from "@/components/brand/icons";
import {
  findRouteById,
  getRouteCentroid,
  getRoutesBySector,
  METROPOLITAN_SECTORS,
} from "@/data/lines/metropolitan-routes";
import { isPointInWaterBody } from "@/lib/geo-zones";
import { PhotoReviewUpload } from "@/components/publish/PhotoReviewUpload";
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
      className="relative flex h-56 items-center justify-center overflow-hidden rounded-xl border border-border sm:h-72"
      role="status"
    >
      <Skeleton className="absolute inset-0 rounded-xl" />
      <span className="relative text-sm text-foreground/80">Cargando el mapa…</span>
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
  photoModerationPilot = false,
}: Readonly<{ initialSignedIn?: boolean; photoModerationPilot?: boolean }>) {
  const router = useRouter();
  const formId = useId();
  const { openAccount } = useAccount();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [type, setType] = useState<"LOST" | "FOUND">("LOST");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [locationLabel, setLocationLabel] = useState("");
  const [contact, setContact] = useState("");
  const [contactKind, setContactKind] = useState<"WHATSAPP" | "INSTAGRAM" | "EMAIL">("WHATSAPP");
  const [location, setLocation] = useState<LocationValue>(DEFAULT_LOCATION);
  const formRef = useRef<HTMLFormElement>(null);
  const [photo, setPhoto] = useState<PhotoUpload | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);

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
    showSecurityNotice?: boolean;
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
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const focusValidationError = useRef(false);
  const validationAnnouncement = useRef<HTMLParagraphElement>(null);
  const previousStep = useRef(step);
  const [suggestions, setSuggestions] = useState<
    { label: string; lat: number; lng: number }[]
  >([]);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const reverseRequestIdRef = useRef(0);
  const searchCacheRef = useRef<Map<string, { label: string; lat: number; lng: number }[]>>(new Map());

  const [isHydrated, setIsHydrated] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<StoredDraftData | null>(null);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [expiredDraftPhoto, setExpiredDraftPhoto] = useState(false);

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
    const confirmed = pendingDraft.locationConfirmed === true;
    setLocationConfirmed(confirmed);
    if (pendingDraft.step) setStep(pendingDraft.step === 3 && !confirmed ? 2 : pendingDraft.step);
    const draftPhoto = pendingDraft.photo as PhotoUpload | null | undefined;
    if (draftPhoto?.receipt) {
      if (!draftPhoto.expiresAt || !(Date.parse(draftPhoto.expiresAt) > Date.now())) {
        setExpiredDraftPhoto(true);
      } else {
        setPhoto(draftPhoto);
        if (pendingDraft.photoFileName) setPhotoFileName(pendingDraft.photoFileName);
      }
    }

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
            locationConfirmed,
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
    locationConfirmed,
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
          locationConfirmed,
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

  function cancelReverseLookup() {
    reverseRequestIdRef.current += 1;
    reverseAbortRef.current?.abort();
    reverseAbortRef.current = null;
    setReverseGeocoding(false);
  }

  function handleLocationInputChange(value: string) {
    cancelReverseLookup();
    setLocationConfirmed(false);
    setIsUserTyping(true);
    setQuery(value);
    setLocationLabel(value);
    setSuggestions([]);
    setActiveSuggestion(-1);
    setSuggestionsDismissed(false);
    setSearching(false);
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
  }

  function dismissSuggestions() {
    setSuggestionsDismissed(true);
    setActiveSuggestion(-1);
  }

  function onLocationKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || suggestions.length === 0) return;
    if (event.key === "Escape" && !suggestionsDismissed) {
      event.preventDefault();
      dismissSuggestions();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setSuggestionsDismissed(false);
      const index = event.key === "ArrowDown"
        ? Math.min(activeSuggestion + 1, suggestions.length - 1)
        : activeSuggestion < 0 ? suggestions.length - 1 : Math.max(0, activeSuggestion - 1);
      setActiveSuggestion(index);
    } else if (event.key === "Enter" && !suggestionsDismissed && suggestions[activeSuggestion]) {
      event.preventDefault();
      applySuggestion(suggestions[activeSuggestion]);
    }
  }

  function applySuggestion(suggestion: { label: string; lat: number; lng: number }) {
    cancelReverseLookup();
    setLocationConfirmed(true);
    setIsUserTyping(false);
    setLocation((current) => ({
      ...current,
      lat: suggestion.lat,
      lng: suggestion.lng,
    }));
    setLocationLabel(suggestion.label);
    setQuery(suggestion.label);
    setSuggestions([]);
    setSearching(false);
    dismissSuggestions();
    if (fieldErrors.locationLabel) {
      setFieldErrors((prev) => ({ ...prev, locationLabel: "" }));
    }
  }

  function handleSelectBusRoute(routeId: string) {
    const route = findRouteById(routeId);
    cancelReverseLookup();
    setLocationConfirmed(Boolean(route));
    if (!route) {
      setLocation({ ...DEFAULT_LOCATION, kind: "ROUTE" });
      setLocationLabel("");
      setQuery("");
      return;
    }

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
    cancelReverseLookup();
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
      setLocationConfirmed(false);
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
    setLocationConfirmed(true);
    setLocationLabel("Ubicación marcada en el mapa");
    setQuery("Ubicación marcada en el mapa");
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
    setPhotoFileName(null);
    setPhoto(null);
  }

  function showFieldErrors(errors: Record<string, string>) {
    focusValidationError.current = true;
    setFieldErrors(errors);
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
      showFieldErrors(errors);
      return;
    }

    setStep(2);
  }

  function getLocationErrors(): Record<string, string> {
    if (location.kind === "ROUTE") {
      return locationConfirmed && location.routeId ? {} : { routeId: "Elegí la línea de colectivo donde ocurrió." };
    }
    if (!locationConfirmed || locationLabel.trim().length < 3) {
      return { locationLabel: "Elegí una dirección de la lista o marcá la ubicación en el mapa." };
    }
    if (isPointInWaterBody(location.lat, location.lng)) {
      return { locationLabel: "Marcá el punto sobre tierra firme." };
    }
    if (location.kind === "AREA" && !location.radiusM) {
      return { radiusM: "Indicá el radio de la zona." };
    }
    return {};
  }

  function advanceFromStep2() {
    clearFeedback();
    const errors = getLocationErrors();
    if (Object.keys(errors).length > 0) {
      setStep(2);
      showFieldErrors(errors);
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
      advanceFromStep2();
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
      showFieldErrors(errors);
      return false;
    }

    const locationErrors = getLocationErrors();
    if (Object.keys(locationErrors).length > 0) {
      setStep(2);
      showFieldErrors(locationErrors);
      return false;
    }

    if (!contact.trim()) {
      setStep(3);
      showFieldErrors({
        contact: "Completá el dato de contacto para que puedan comunicarse con vos.",
      });
      return false;
    }

    if (contactKind === "INSTAGRAM") {
      const parsed = instagramSchema.safeParse(contact);
      if (!parsed.success) {
        setStep(3);
        showFieldErrors({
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
        showFieldErrors({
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
        showFieldErrors({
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
          photoReceipt: photo?.receipt,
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
              showSecurityNotice: response.status !== 429,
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
              showSecurityNotice: false,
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

        showFieldErrors(flattened);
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
      if (searchParams.get("resume") === "1") {
        sessionStorage.removeItem("zafe_auto_publish");
        return;
      }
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

  const suggestionsId = formId + "-location-suggestions";
  const suggestionsOpen = !suggestionsDismissed && suggestions.length > 0;

  useEffect(() => {
    const stepChanged = previousStep.current !== step;
    previousStep.current = step;
    const form = formRef.current;
    const announcement = validationAnnouncement.current;
    announcement?.replaceChildren();
    if (!form || (!stepChanged && !focusValidationError.current)) return;
    const invalid = focusValidationError.current
      ? form.querySelector<HTMLElement>('[aria-invalid="true"], [data-publish-error]')
      : null;
    focusValidationError.current = false;
    (invalid ?? form.querySelector<HTMLElement>("h2"))?.focus();

    const errorId = invalid?.getAttribute("aria-describedby");
    const message = errorId ? document.getElementById(errorId)?.textContent : invalid?.textContent;
    if (!announcement || !message?.trim()) return;

    const timer = window.setTimeout(() => { announcement.textContent = message.trim(); }, 500);
    return () => window.clearTimeout(timer);
  }, [step, fieldErrors]);

  useEffect(() => {
    if (!suggestionsOpen || activeSuggestion < 0) return;
    document.getElementById(suggestionsId + "-" + activeSuggestion)?.scrollIntoView({ block: "nearest" });
  }, [activeSuggestion, suggestionsId, suggestionsOpen]);

  const radiusM = location.radiusM ?? DEFAULT_AREA_RADIUS_M;

  return (
    <form ref={formRef} onSubmit={submit} className="flex scroll-mt-20 flex-col justify-start gap-2.5 max-w-xl mx-auto w-full" noValidate>
      <p ref={validationAnnouncement} role="alert" aria-atomic="true" className="sr-only" />
      <div aria-live="polite" className="sr-only">
        {status}
      </div>

      <nav aria-label="Progreso de publicación" className="shrink-0">
        <ol className="flex items-center justify-between gap-2 max-w-sm mx-auto px-1">
          <li className="flex-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToStep(1)}
              aria-current={step === 1 ? "step" : undefined}
              className="group flex min-h-11 items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 1
                    ? "bg-primary-dark text-white shadow-xs font-bold scale-105"
                    : step > 1
                    ? "bg-primary/20 text-primary-dark font-semibold"
                    : "border border-border bg-white text-foreground/80"
                }`}
              >
                1
              </span>
              <span className={`transition-colors duration-200 ${step === 1 ? "text-primary-dark font-bold" : "text-foreground/80 group-hover:text-foreground"}`}>
                Aviso
              </span>
            </button>
            <span className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${step > 1 ? "bg-primary" : "bg-border"}`} aria-hidden="true" />
          </li>

          <li className="flex-1 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToStep(2)}
              aria-current={step === 2 ? "step" : undefined}
              className="group flex min-h-11 items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 2
                    ? "bg-primary-dark text-white shadow-xs font-bold scale-105"
                    : step > 2
                    ? "bg-primary/20 text-primary-dark font-semibold"
                    : "border border-border bg-white text-foreground/80"
                }`}
              >
                2
              </span>
              <span className={`transition-colors duration-200 ${step === 2 ? "text-primary-dark font-bold" : "text-foreground/80 group-hover:text-foreground"}`}>
                Ubicación
              </span>
            </button>
            <span className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${step > 2 ? "bg-primary" : "bg-border"}`} aria-hidden="true" />
          </li>

          <li className="flex items-center">
            <button
              type="button"
              onClick={() => goToStep(3)}
              aria-current={step === 3 ? "step" : undefined}
              className="group flex min-h-11 items-center gap-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs transition-all duration-200 ${
                  step === 3
                    ? "bg-primary-dark text-white shadow-xs font-bold scale-105"
                    : "border border-border bg-white text-foreground/80"
                }`}
              >
                3
              </span>
              <span className={`transition-colors duration-200 ${step === 3 ? "text-primary-dark font-bold" : "text-foreground/80 group-hover:text-foreground"}`}>
                Contacto
              </span>
            </button>
          </li>
        </ol>
      </nav>

      {error && !fieldErrors.photoKey ? (
        <p
          role="alert"
          className="shrink-0 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs text-lost-dark font-medium"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-col">
        {step === 1 && (
          <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-white p-4 shadow-card animate-step-enter sm:p-6">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 tabIndex={-1} className="scroll-mt-24 text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                ¿Qué querés publicar?
              </h2>
              <p className="text-sm sm:text-base text-foreground/80">
                Elegí si lo perdiste o lo encontraste y contanos los detalles para identificarlo.
              </p>
            </div>

            <div className="flex flex-col gap-4 sm:gap-5 py-2">
              <fieldset className="flex flex-col gap-2 shrink-0">
                <legend className="sr-only">Tipo de aviso</legend>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <label
                    className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-card border p-3.5 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary sm:min-h-20 sm:p-4 ${
                      type === "LOST"
                        ? "border-lost bg-lost/10 text-lost ring-2 ring-lost/20"
                        : "border-border-control bg-white text-foreground/80 hover:bg-neutral-50"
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
                    <span className="mt-1 size-2.5 shrink-0 rounded-full bg-lost" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm sm:text-base font-bold text-foreground">Lo perdí</span>
                      <span className="text-sm leading-normal text-foreground/80">
                        Mascota, llaves, mochila o billetera
                      </span>
                    </div>
                  </label>
                  <label
                    className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-card border p-3.5 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary sm:min-h-20 sm:p-4 ${
                      type === "FOUND"
                        ? "border-found bg-found/10 text-found ring-2 ring-found/20"
                        : "border-border-control bg-white text-foreground/80 hover:bg-neutral-50"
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
                    <span className="mt-1 size-2.5 shrink-0 rounded-full bg-found" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm sm:text-base font-bold text-foreground">Lo encontré</span>
                      <span className="text-sm leading-normal text-foreground/80">
                        En la vía pública o transporte
                      </span>
                    </div>
                  </label>
                </div>
              </fieldset>

              <div className="flex flex-col gap-1.5 shrink-0">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${formId}-title`} className="text-sm sm:text-base font-semibold text-foreground">
                    Título del aviso <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <span className="text-sm text-foreground/80">{title.length}/120</span>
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
                  placeholder="Ej. Billetera marrón, perro caniche"
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? `${formId}-title-error` : undefined}
                  className="min-h-11 rounded-xl border border-border-control bg-white px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                />
                {fieldErrors.title ? (
                  <p id={`${formId}-title-error`} className="text-xs text-lost-dark font-medium">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-1 min-h-0 flex-col gap-1.5">
                <div className="flex items-center justify-between shrink-0">
                  <label htmlFor={`${formId}-description`} className="text-sm sm:text-base font-semibold text-foreground">
                    Descripción y detalles <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <span className="text-sm text-foreground/80">{description.length}/2000</span>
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
                  className="min-h-36 flex-1 resize-none rounded-xl border border-border-control bg-white p-3.5 text-sm leading-relaxed text-foreground transition-colors focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200 sm:min-h-44"
                />
                {fieldErrors.description ? (
                  <p id={`${formId}-description-error`} className="text-xs text-lost-dark font-medium shrink-0">
                    {fieldErrors.description}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-border/70 mt-auto">
              <div />
              <button
                type="button"
                onClick={advanceFromStep1}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary-dark px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-dark active:scale-95"
              >
                Continuar a Ubicación
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-white p-4 shadow-card animate-step-enter sm:p-6">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 tabIndex={-1} className="scroll-mt-24 text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                ¿Dónde ocurrió? <span className="text-red-500 font-bold ml-0.5" aria-hidden="true">*</span>
              </h2>
              <p className="text-sm sm:text-base text-foreground/80">
                {location.kind === "ROUTE"
                  ? "Elegí la línea urbana o interurbana donde perdiste o encontraste el objeto."
                  : "Buscá la calle o tocá directamente en el mapa para ubicar el lugar."}
              </p>
            </div>

            <div className="flex flex-col gap-3 py-1">

            <div className="flex flex-col gap-2 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {LOCATION_KIND_OPTIONS.map(({ value, label }) => {
                  const active = location.kind === value;

                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        if (value === location.kind) return;
                        if (value === "ROUTE" || location.kind === "ROUTE") {
                          cancelReverseLookup();
                          setLocationConfirmed(false);
                          setLocationLabel("");
                          setQuery("");
                          setSuggestions([]);
                        }
                        setLocation((current) => withLocationKind(current, value));
                      }}
                      aria-pressed={active}
                      className={`min-h-11 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        value === "ROUTE" ? "flex items-center justify-center gap-1" : ""
                      } ${
                        active
                          ? "border-primary bg-primary-dark font-bold text-white"
                          : "border-border-control bg-white text-foreground/80 hover:bg-neutral-50"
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
                <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-neutral-50/70 p-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">Rango de búsqueda</span>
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
                        onClick={() => {
                          setLocation((cur) => ({ ...cur, radiusM: preset.value }));
                          if (fieldErrors.radiusM) setFieldErrors((current) => ({ ...current, radiusM: "" }));
                        }}
                        data-publish-error={fieldErrors.radiusM && preset.value === 100 ? "" : undefined}
                        aria-describedby={fieldErrors.radiusM ? formId + "-radius-error" : undefined}
                        aria-pressed={radiusM === preset.value}
                        className={`flex min-h-11 flex-col items-center justify-center rounded-xl border px-1 py-1 text-xs transition-colors ${
                          radiusM === preset.value
                            ? "border-primary bg-primary-dark font-bold text-white"
                            : "border-border-control bg-white text-foreground/80 hover:bg-neutral-50"
                        }`}
                      >
                        <span className="font-semibold">{preset.label}</span>
                        <span
                          className={`text-xs ${
                            radiusM === preset.value ? "text-white" : "text-foreground/80"
                          }`}
                        >
                          {preset.hint}
                        </span>
                      </button>
                    ))}
                  </div>
                  {fieldErrors.radiusM && (
                    <p id={formId + "-radius-error"} className="text-xs text-lost-dark">{fieldErrors.radiusM}</p>
                  )}
                </div>
              ) : null}
            </div>

            {location.kind === "ROUTE" ? (
              <div className="flex flex-col gap-1 shrink-0">
                <label
                  htmlFor={`${formId}-bus-route`}
                  className="text-xs font-semibold text-foreground flex items-center justify-between"
                >
                  <span>Línea de colectivo</span>
                  <span className="text-xs font-normal text-foreground/80">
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
                    className="min-h-11 w-full rounded-xl border border-border-control bg-white px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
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
                  <p id={`${formId}-route-error`} className="text-xs text-lost-dark font-medium">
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
                    onKeyDown={onLocationKeyDown}
                    onBlur={dismissSuggestions}
                    required
                    maxLength={160}
                    placeholder="Buscá calle o altura (ej. San Martín 1800, Bv. Gálvez)"
                    aria-invalid={Boolean(fieldErrors.locationLabel)}
                    aria-describedby={fieldErrors.locationLabel ? formId + "-location-error" : undefined}
                    aria-controls={suggestionsOpen ? suggestionsId : undefined}
                    aria-expanded={suggestionsOpen}
                    aria-activedescendant={suggestionsOpen && suggestions[activeSuggestion] ? suggestionsId + "-" + activeSuggestion : undefined}
                    className="min-h-11 w-full rounded-xl border border-border-control bg-white px-3.5 py-2.5 pr-12 text-sm text-foreground transition-colors focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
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
                        handleLocationInputChange("");
                        document.getElementById(formId + "-location")?.focus();
                      }}
                      aria-label="Borrar texto de ubicación"
                      className="absolute right-0 flex size-11 items-center justify-center rounded-full text-foreground hover:text-foreground hover:bg-neutral-100"
                    >
                      ✕
                    </button>
                  ) : null}
                </div>

                {fieldErrors.locationLabel ? (
                  <p id={formId + "-location-error"} className="text-xs text-lost-dark font-medium">{fieldErrors.locationLabel}</p>
                ) : null}

                {suggestionsOpen && (
                  <ul
                    id={suggestionsId}
                    role="listbox"
                    aria-label="Sugerencias de ubicación"
                    className="absolute top-full left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-border bg-white p-1.5 shadow-float"
                  >
                    {suggestions.map((suggestion, index) => (
                      <li
                        id={suggestionsId + "-" + index}
                        key={index}
                        role="option"
                        aria-selected={activeSuggestion === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => applySuggestion(suggestion)}
                        className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-primary/10 aria-selected:bg-primary/10 aria-selected:font-bold"
                      >
                        <PinIcon size={14} className="shrink-0 text-primary-dark" />
                        <span>{suggestion.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="zafe-map-picker-frame min-h-64 w-full overflow-hidden rounded-card border border-border">
              <MapPicker
                value={location}
                onChange={setLocation}
                onPickPoint={handleMapPick}
                className="h-full w-full"
              />
            </div>

            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-border/70 mt-auto">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-control bg-white px-5 text-sm font-semibold text-foreground transition-colors hover:bg-neutral-50 active:scale-95"
              >
                Volver
              </button>

              <button
                type="button"
                onClick={advanceFromStep2}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary-dark px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-dark active:scale-95"
              >
                Continuar a Contacto
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-white p-4 shadow-card animate-step-enter sm:p-6">
            <div className="flex flex-col gap-1.5 shrink-0 pb-1">
              <h2 tabIndex={-1} className="scroll-mt-24 text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Foto y cómo contactarte
              </h2>
              <p className="text-sm sm:text-base text-foreground/80">
                Dejá un medio de contacto para que puedan comunicarse con vos. Tu aviso estará activo durante 60 días o hasta que lo marques como resuelto.
              </p>
            </div>

            <div className="flex flex-col gap-4 sm:gap-5 py-2">
              <div className="flex flex-col gap-1.5 shrink-0">
                <span className="text-sm sm:text-base font-semibold text-foreground">Foto (opcional)</span>
                {expiredDraftPhoto && (
                  <p role="status" className="text-sm text-foreground/80">
                    La foto del borrador venció. Elegí otra foto o publicá sin ella.
                  </p>
                )}
                <PhotoReviewUpload pilot={photoModerationPilot} value={photo} onChange={(value) => {
                  setPhoto(value);
                  if (value) setExpiredDraftPhoto(false);
                }} onBusy={setUploading} />
                {fieldErrors.photoKey ? (
                  <p data-publish-error tabIndex={-1} className="text-xs text-lost-dark font-medium">{fieldErrors.photoKey}</p>
                ) : null}
              </div>

              <fieldset className="flex flex-col gap-2 shrink-0">
                <legend className="text-sm sm:text-base font-semibold text-foreground">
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
                      className={`min-h-11 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        contactKind === option
                          ? "border-primary bg-primary-dark font-bold text-white"
                          : "border-border-control bg-white text-foreground/80 hover:bg-neutral-50"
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
                    aria-describedby={fieldErrors.contact ? formId + "-contact-error" : undefined}
                className="min-h-11 rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground transition focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-200"
                  />
                  {fieldErrors.contact ? (
                    <p id={formId + "-contact-error"} className="text-xs text-lost-dark font-medium">{fieldErrors.contact}</p>
                  ) : null}
                </div>

                <p className="text-sm text-foreground/80 leading-relaxed">
                  Tu contacto no aparece en el listado. Mientras el aviso esté activo, cualquier persona con cuenta puede verlo.
                </p>
              </fieldset>

              {!initialSignedIn ? (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4 text-sm text-foreground/80 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <p className="font-semibold text-primary-dark text-sm">Publicá en un toque, sin contraseñas</p>
                    <p className="leading-relaxed text-foreground/80 text-xs">
                      Al publicar, iniciás sesión con Google o por correo. Podés borrar tu aviso desde «Mis avisos» o abrirlo para marcarlo como resuelto.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      saveDraft(3);
                      openAccount("Iniciá sesión para publicar tu aviso.");
                    }}
                    className="inline-flex min-h-11 items-center justify-center shrink-0 rounded-xl border border-primary/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary-dark shadow-2xs hover:bg-primary/5 transition active:scale-95"
                  >
                    ¿Ya tenés cuenta? Entrá acá
                  </button>
                </div>
              ) : null}
            </div>

            <p className="text-sm leading-relaxed text-foreground/80">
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

            <div className="flex shrink-0 items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-border/70 mt-auto">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-white px-5 text-sm font-semibold text-foreground transition hover:bg-neutral-50 active:scale-95"
              >
                ← Volver
              </button>

              <button
                type="submit"
                disabled={submitting || uploading}
                aria-busy={submitting || uploading}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary-dark px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark disabled:opacity-60 active:scale-95"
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
        showSecurityNotice={prohibitedModal.showSecurityNotice}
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
