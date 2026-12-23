"use client";

import { useEffect, useId, useRef, useState } from "react";

import { otpRequestSchema } from "@/validations/auth";

/**
 * The one place a visitor can enter an account.
 *
 * Two ways in and no third: a Google account, or a link by email. Both end at
 * `/auth/callback` with a `?code=`, so neither one leaves a token in the url and
 * the session that comes back is the same HttpOnly cookie either way.
 *
 * The backdrop is blurred rather than a flat scrim on purpose. A dialog that
 * simply dims the page leaves the form behind it looking editable, and the
 * instinct is to keep typing into a field that will not receive it. Blurring says
 * the page is somewhere else.
 */
type Props = {
  open: boolean;
  reason: string | null;
  returnTo?: string;
  onClose: () => void;
};

type Step = "form" | "sent";

export function AccountModal({ open, reason, onClose, returnTo }: Props) {
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const titleId = useId();
  const emailId = useId();
  const emailErrorId = useId();
  const emailFormId = useId();
  const reasonId = useId();

  /*
    Opening takes the keyboard, and closing gives it back.

    Focus moves to the email field rather than to the panel, because the panel is
    not a control and tabbing from it starts at the top of the document. On close
    the element that had focus returns to it, which is what lets somebody who
    opened this with the keyboard keep typing where they were.

    The body scroll is locked while it is up. Without that, a scroll gesture on a
    phone moves the page behind the dialog, and the dialog appears to slide away.
  */
  useEffect(() => {
    if (!open) {
      return;
    }

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    emailRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;

      /*
        Only when it can actually take the focus back.

        A form that disables its submit button while the request is in flight loses
        focus the moment it does, and by the time this dialog closes that button is
        enabled again but the browser has already dropped it on the body. Focusing
        it anyway is a no-op, and pretending otherwise would hide the fact that the
        keyboard ends up on the body, where the next Tab restarts from the top. The
        guard is the honest version: either the trigger is still there and focus
        goes back to it, or it is gone and the browser decides.
      */
      const trigger = returnFocusRef.current;

      if (trigger?.isConnected && !trigger.hasAttribute("disabled")) {
        trigger.focus();
      }
    };
  }, [open]);

  /*
    Escape closes and Tab stays inside.

    Without the trap, tabbing off the last control walks into the page behind: on a
    screen reader the visitor keeps hearing the publish form while the dialog is
    still on top of it. The list is read fresh on every Tab, so a control that
    disables itself mid-dialog does not keep the trap wrapping around to it.
  */
  useEffect(() => {
    if (!open) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();

        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const panel = panelRef.current;

      if (!panel) {
        return;
      }

      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => node.offsetParent !== null);

      if (focusable.length === 0) {
        event.preventDefault();

        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  /*
    There is no effect here to reset the form when the dialog opens, and that is
    deliberate. The provider remounts this component with a fresh key every time
    something asks for the dialog, so a new one always starts on the form with no
    errors in it. Resetting from inside would mean writing state during an effect,
    which costs an extra render and hides the rule this component actually follows:
    the dialog is built fresh, never reused.
  */

  async function signInWithGoogle() {
    setBusy(true);
    setGoogleError(null);

    try {
      const isAutoPublish =
        typeof window !== "undefined" &&
        (window.sessionStorage.getItem("zafe_auto_publish") === "true" ||
          new URLSearchParams(window.location.search).get("autoPublish") === "1");

      const currentPath = window.location.pathname;
      const targetPath = returnTo ?? (
        isAutoPublish && currentPath === "/publish"
          ? "/publish?autoPublish=1"
          : currentPath + window.location.search);

      const googleAuthUrl = new URL("/api/auth/google", window.location.origin);
      if (targetPath && targetPath !== "/") {
        googleAuthUrl.searchParams.set("next", targetPath);
      }

      window.location.href = googleAuthUrl.toString();
    } catch {
      setGoogleError("No pudimos iniciar el ingreso con Google. Revisá tu conexión.");
      setBusy(false);
    }
  }

  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = otpRequestSchema.safeParse({ email });

    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? "Revisá el correo.");
      emailRef.current?.focus();

      return;
    }

    setEmailError(null);
    setBusy(true);

    try {
      const isAutoPublish =
        typeof window !== "undefined" &&
        (window.sessionStorage.getItem("zafe_auto_publish") === "true" ||
          new URLSearchParams(window.location.search).get("autoPublish") === "1");

      const currentPath = window.location.pathname;
      const targetPath = returnTo ?? (
        isAutoPublish && currentPath === "/publish"
          ? "/publish?autoPublish=1"
          : currentPath + window.location.search);

      const response = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          next: targetPath && targetPath !== "/" ? targetPath : undefined,
        }),
      });

      if (response.status === 429) {
        setEmailError("Demasiados intentos. Probá de nuevo en unos minutos.");
        setBusy(false);

        return;
      }

      if (!response.ok) {
        setEmailError("No pudimos enviar el enlace. Probá de nuevo.");
        setBusy(false);

        return;
      }

      const data = (await response.json().catch(() => null)) as { devLogin?: boolean } | null;
      if (data?.devLogin) {
        onClose();
        window.location.reload();
        return;
      }

      /*
        Same answer whether or not that address has an account, and the screen
        says so. Anything more specific would turn this form into a way of finding
        out who is registered here.
      */
      setStep("sent");
      setBusy(false);
    } catch {
      setEmailError("Falló el envío. Revisá tu conexión.");
      setBusy(false);
    }
  }

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-60 flex items-end justify-center sm:items-center">
      {/*
        The scrim is a plain div and not a button. A button here would be a second
        control that the focus trap has to carry, and its name would have to
        describe a gesture nobody thinks of as a control. Escape and the visible
        close button are the keyboard paths, and this is only for the pointer.
      */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-foreground/55"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={reason ? reasonId : undefined}
        className="zafe-account-sheet relative flex w-full max-w-md flex-col overflow-hidden rounded-t-card border border-border bg-background p-6 shadow-float sm:rounded-card"
      >
        <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold text-foreground">
            Entrá a tu cuenta
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="-mr-2 -mt-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-2xl leading-none text-foreground/80 transition-colors hover:bg-border hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span aria-hidden="true">&times;</span>
            <span className="sr-only">Cerrar</span>
          </button>
        </div>

        <div tabIndex={step === "sent" ? 0 : undefined} role="region" aria-label="Información de acceso" className="-mx-1 min-h-0 overflow-y-auto px-1 py-1">
        {reason ? (
          <p id={reasonId} className="mb-5 text-sm text-foreground/80">
            {reason}
          </p>
        ) : null}

        {step === "sent" ? (
          <div>
            <p className="text-foreground">
              Buscá el enlace para entrar en tu correo. Revisá también la carpeta de correo no deseado.
            </p>
            <p className="mt-2 text-sm text-foreground/80">
              El enlace dura 15 minutos y se usa una sola vez. Si tenés un borrador,
              abrilo en el mismo navegador para retomarlo.
            </p>


          </div>
        ) : (
          <div>


            {googleError ? (
              <p role="alert" className="mt-3 text-sm text-lost-dark">
                {googleError}
              </p>
            ) : null}



            <form id={emailFormId} onSubmit={sendLink} noValidate>
              <label
                htmlFor={emailId}
                className="mb-1.5 block text-sm font-semibold text-foreground"
              >
                Correo electrónico
              </label>

              <input
                ref={emailRef}
                id={emailId}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(null);
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? emailErrorId : undefined}
                className={`w-full rounded-xl border bg-white px-4 py-3 text-foreground placeholder:text-foreground/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  emailError ? "border-red-600" : "border-border-control"
                }`}
                placeholder="nombre@ejemplo.com"
              />

              {emailError ? (
                <p id={emailErrorId} role="alert" className="mt-2 text-sm text-lost-dark">
                  {emailError}
                </p>
              ) : null}


            </form>

            <p className="mt-4 text-sm text-foreground/80">
              No hace falta crear una cuenta: el primer ingreso la crea.
            </p>
          </div>
        )}
        </div>
        <div className="mt-4 shrink-0 border-t border-border pt-4">
          {step === "sent" ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Entendido
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("form");
                  setEmail("");
                }}
                className="w-full rounded-full border border-border-control bg-white px-6 py-3 font-semibold text-foreground transition-colors hover:bg-clover-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Usar otro correo
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="submit"
                form={emailFormId}
                disabled={busy}
                aria-busy={busy}
                className="w-full rounded-full bg-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {busy ? "Enviando…" : "Recibir el enlace"}
              </button>
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={busy}
              aria-busy={busy}
              className="flex w-full items-center justify-center gap-3 rounded-full border border-border-control bg-white px-6 py-3 font-semibold text-foreground transition-colors hover:bg-clover-accent/10 disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <GoogleMark />
              Continuar con Google
            </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The Google mark, drawn inline.
 *
 * The four colours are Google's brand and cannot be restyled, and an icon file
 * next to the rest would have to carry all four. It is decorative: the button
 * already says "Continuar con Google", so it is hidden from the reader.
 */
function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.7-3.8H1.4v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.3a7.1 7.1 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"
      />
    </svg>
  );
}
