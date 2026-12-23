import type { Metadata } from "next";
import Link from "next/link";

import { defaultPageRobots } from "@/lib/site";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description:
    "Reglas para usar Zafé y publicar avisos de objetos perdidos o encontrados.",
  alternates: { canonical: "/terms" },
  robots: defaultPageRobots(),
};

const linkClass =
  "font-medium text-primary-dark underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function TermsPage() {
  return (
    <article className="flex flex-col gap-8 text-foreground">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Términos y condiciones
        </h1>
        <p className="text-sm text-foreground/80">
          Última actualización: 3 de noviembre de 2026
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Para qué sirve Zafé</h2>
        <p>
          Zafé permite publicar avisos sobre objetos perdidos o encontrados y
          facilita el contacto entre quienes publican y quienes pueden aportar
          información. El sitio no garantiza que un objeto se encuentre, se
          devuelva ni que toda la información de los avisos sea correcta. Las
          personas involucradas coordinan directamente los próximos pasos.
        </p>
      </section>

      <section
        id="reglas-para-publicar"
        className="flex flex-col gap-3"
      >
        <h2 className="text-lg font-semibold">Reglas para publicar</h2>
        <p>Al publicar un aviso, seguí estas reglas:</p>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            Publicá avisos relacionados con objetos perdidos o encontrados y
            describilos con información cierta y actualizada.
          </li>
          <li>
            Subí fotos relacionadas con el objeto y que tengas derecho a
            compartir. No subas fotos de personas. Si el objeto es un documento o una tarjeta, revisá que sus datos sensibles queden tapados antes de confirmar la foto.
          </li>
          <li>
            No publiques imágenes con desnudez, actos sexuales, situaciones
            íntimas ni violencia.
          </li>
          <li>
            No publiques números de documentos o tarjetas, domicilios, códigos de seguridad ni otros datos sensibles. Podés conservar visible el nombre del titular para facilitar la devolución. No uses el aviso para
            difundir contenido engañoso o ajeno a su propósito.
          </li>
          <li>
            Si ya no necesitás recibir respuestas, marcá el aviso como resuelto.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Fotos rechazadas</h2>
        <p>
          El filtro automático puede rechazar algunas fotos con desnudez o
          contenido sexual o sugerente, pero no comprueba de forma confiable
          todas las reglas de la lista. Las demás reglas también aplican aunque
          el filtro no las detecte. Si desde una misma conexión se registran
          tres rechazos automáticos por contenido en 24 horas, la posibilidad de
          publicar se suspende durante seis horas.
        </p>
        <p>
          Si la revisión humana está habilitada y necesitamos revisar tu foto,
          podés esperar la decisión o publicar el aviso sin ella. El resultado
          aparece en «Consultar revisión». Si vence o te pedimos otra foto,
          podés elegir una nueva.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Privacidad</h2>
        <p>
          La información sobre los datos que usamos, las cookies, los servicios
          externos y cuánto tiempo conservamos los avisos está en la{" "}
          <Link href="/privacy" className={linkClass}>
            política de privacidad
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
