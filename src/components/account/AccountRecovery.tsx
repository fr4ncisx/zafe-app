"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useAccount } from "./AccountProvider";

const googleErrors = new Set([
  "google-no-completado", "oauth-no-configurado", "sesion-oauth-invalida",
  "sesion-oauth-expirada", "error-intercambio-token", "error-usuario-google",
  "email-google-no-disponible", "error-autenticacion-google",
]);

const draftPath = "/publish?resume=1";

export function AccountRecovery({ error }: { error: string }) {
  const { openAccount } = useAccount();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, [error]);
  const google = googleErrors.has(error);
  const blocked = error === "acceso-suspendido";
  const message = error === "link-invalido-o-expirado" ? "Este enlace venció o ya se usó."
    : google ? "No pudimos completar el acceso con Google."
    : blocked ? "Por ahora no podés entrar desde esta conexión. Probá de nuevo más tarde."
    : "No pudimos completar el acceso.";

  function recoverAccount() {
    try { sessionStorage.removeItem("zafe_auto_publish"); } catch {}
    openAccount(google ? "Volvé a intentar con Google o entrá por correo." : "Pedí un enlace nuevo para entrar.", draftPath);
  }

  return (
    <section className="space-y-3 rounded-card border border-border bg-white p-4">
      <h2 ref={heading} tabIndex={-1} className="font-semibold text-foreground">{message}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {!blocked && (
          <button type="button" onClick={recoverAccount} className="min-h-11 rounded-full bg-primary-dark px-4 text-sm font-semibold text-white">
            {google ? "Volver a intentar" : "Pedir otro enlace"}
          </button>
        )}
        <Link href={draftPath} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-dark underline">
          Volver al borrador
        </Link>
      </div>
    </section>
  );
}
