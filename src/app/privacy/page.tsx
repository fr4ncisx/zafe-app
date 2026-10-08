import type { Metadata } from "next";

import { InstagramIcon } from "@/components/brand/icons";

export const metadata: Metadata = {
  title: "Privacidad",
  description:
    "Qué guardamos cuando publicás un aviso, por qué tu contacto no se muestra, cómo se borra un aviso y qué pasa con tus fotos.",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-8 text-texto/90">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Privacidad</h1>
        <p className="text-sm text-texto/60">Última actualización: octubre de 2026</p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Qué guardamos</h2>
        <p>
          Cuando publicás un aviso guardamos lo que escribiste: el título, la
          descripción, dónde lo perdiste o dónde lo encontraste y una forma de
          contactarte.
        </p>
        <p>
          Tu forma de contacto es lo único que va cifrado. Se transforma antes de
          guardarse, así que ni siquiera nosotros lo podemos leer sin volver a
          descifrarlo, y nunca aparece en una lista ni en una búsqueda.
        </p>
        <p>
          Cuando entrás con tu cuenta guardamos tu correo electrónico. Nada más:
          ni tu nombre, ni tu ubicación, ni tu teléfono.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Qué no guardamos</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            No mandamos correos ni mensajes sobre tus avisos. El correo de ingreso
            solo se usa cuando pedís un enlace para entrar.
          </li>
          <li>No usamos cookies para seguirte ni analítica de terceros.</li>
          <li>No guardamos tu dirección IP ni la asociamos a tu aviso.</li>
          <li>
            No mostramos tu contacto a nadie hasta que alguien pide verlo y lo
            acepta.
          </li>
          <li>
            De tu foto sacamos la información de dónde la sacaste: la quitamos
            antes de guardarla.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Tu contacto</h2>
        <p>
          El contacto de cada aviso está escondido. Quien encuentra algo que te
          perdiste tiene que pedirlo, y recién ahí lo ve. La cuenta no verifica que
          quien publica sea dueño del objeto: por eso cada aviso tiene un enlace
          privado que solo vos conocés.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Tus fotos</h2>
        <p>
          La foto es obligatoria: sin foto no se publica el aviso. Tiene que ser
          JPG, PNG, WebP o AVIF y pesar hasta 5 MB. La guardamos en un tamaño más
          chico y sin ningún dato de dónde la sacaste, porque esa información se
          borra antes de guardarla.
        </p>
        <p>
          Si algo falla, el aviso no se publica y podés volver a intentarlo: no
          queda nada a medias.
        </p>
        <p>
          Las fotos son públicas. Cualquiera que abra el aviso las ve, así que no
          subas nada que no quieras mostrar.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Cookies</h2>
        <p>
          Usamos cookies porque el sitio no funciona sin ellas, y no hay ninguna
          para seguirte. Son tres cosas: acordarnos de qué aviso acabás de
          publicar para mostrarte su enlace privado, y dos para que tu cuenta
          quede abierta si la usás. Las dos últimas solo existen si entrás con tu
          cuenta.
        </p>
        <p>
          Ninguna se comparte con otros sitios y ninguna se usa para publicidad.
          Podés borrar todas desde el navegador cuando quieras, y si lo hacés
          tenés que entrar de nuevo.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Borrar un aviso</h2>
        <p>
          Cuando publicás, Zafé te da un enlace privado. Ese enlace te permite
          borrar o marcar como resuelto tu aviso, y conviene guardarlo.
        </p>
        <p>
          Borrar es inmediato y no se puede deshacer. Si perdiste el enlace,
          escribinos por Instagram y lo resolvemos.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Tus derechos</h2>
        <p>
          Podés pedir que borremos tus datos, que te digamos qué tenemos de vos, o
          que corrijamos algo. Respondemos dentro de los plazos que fija la Ley
          25.326 de Protección de Datos Personales de la provincia de Santa Fe.
        </p>
        <a
          href="https://www.instagram.com/humanosdesantafe"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-2 rounded-md font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <InstagramIcon size={18} />
          humanosdesantafe
        </a>
      </section>
    </article>
  );
}
