import type { Metadata } from "next";
import Link from "next/link";

import { InstagramIcon } from "@/components/brand/icons";

export const metadata: Metadata = {
  title: "Privacidad",
  description:
    "Qué datos guarda Ojete, qué cookies usa, cómo se borra un aviso y cómo ejercer los derechos que marca el RGPD.",
  alternates: { canonical: "/privacidad" },
  robots: { index: true, follow: true },
};

/**
 * Privacy notice.
 *
 * Written to match what the code actually does, not what it might do later. Two
 * facts drive the whole page: the site never sends mail and never stores a
 * tracking cookie, and the only personal data it holds is what a publisher
 * typed plus a contact value that is encrypted before it is written.
 *
 * When accounts land, the section on erasing data gains the self service
 * route and this page changes with it.
 */
export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-6 text-texto/90">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Privacidad</h1>
        <p className="text-sm text-texto/60">Última actualización: octubre de 2026</p>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Qué guardamos</h2>
        <p>
          Cuando publicás un aviso guardamos el título, la descripción, la zona
          que marcaste y la forma de contactarte. Tu forma de contacto nunca se
          guarda en texto plano: se cifra en el servidor antes de tocar la base
          de datos y no aparece en ninguna lista ni en ninguna búsqueda.
        </p>
        <p>
          Cada aviso lleva además un enlace privado con un código. Ese código es
          la única forma de administrarlo, por eso no lo perdás.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Qué no guardamos</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>No enviamos correos ni mensajes de ningún tipo.</li>
          <li>No usamos cookies de seguimiento ni analítica de terceros.</li>
          <li>No guardamos tu dirección IP ni la associamos a un aviso.</li>
          <li>No mostramos tu contacto a nadie hasta que vos lo revelás.</li>
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Cookies</h2>
        <p>
          Usamos dos cookies y ninguna otra. La primera recuerda el enlace
          privado del aviso que acabás de publicar, para que puedas administrarlo
          si volvés al sitio. La segunda, cuando exista el registro con Google,
          mantiene la sesión abierta. Las dos son necesarias para que el sitio
          funcione y ninguna te sigue de un sitio a otro.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Contadores</h2>
        <p>
          Cada aviso lleva la cantidad de veces que fue abierto y la cantidad de
          veces que alguien pidió ver el contacto. Son números agregados, sin tu
          identidad detrás, y no se usan para reconocerte entre visitas.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Tus derechos</h2>
        <p>
          Podés borrar tu aviso cuando quieras con el enlace privado que
          recibiste al publicarlo. El aviso desaparece al instante y los datos se
          borran de forma definitiva a los quince días. Si querés borrar algo y
          no tenés ese enlace, escribinos por Instagram y lo resolvemos.
        </p>
        <p>
          También podés pedir que borremos tus datos, que te informemos qué datos
          tuyos tenemos, o que corrijas algo. Respondemos dentro de los plazos
          que fija la Ley 25.326 de Protección de Datos Personales de la
          provincia de Santa Fe.
        </p>
        <a
          href="https://www.instagram.com/humanosdesantafe"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-2 rounded-md font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <InstagramIcon size={18} />
          humansosdesantafe
        </a>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Responsable</h2>
        <p>Humanos es gestión. Santa Fe, Argentina.</p>
        <p className="text-sm">
          <Link href="/" className="text-primary hover:underline">
            Volver al inicio
          </Link>
        </p>
      </section>
    </article>
  );
}