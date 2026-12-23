import type { Metadata } from "next";

import { defaultPageRobots } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacidad",
  description:
    "Qué datos usamos, cómo tratamos las fotos y cuánto tiempo conservamos los avisos.",
  alternates: { canonical: "/privacy" },
  robots: defaultPageRobots(),
};

const externalLinkClass =
  "font-medium text-primary-dark underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-8 text-foreground">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Privacidad</h1>
        <p className="text-sm text-foreground/80">
          Última actualización: 3 de noviembre de 2026
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Qué información usamos</h2>
        <p>
          Al publicar guardamos el título, la descripción, el tipo de aviso, la
          ubicación que marcaste, el dato de contacto y, si agregás una, la foto.
          {" "}
          <strong>
            El título, la descripción, la ubicación y la foto se muestran en el
            aviso público.
          </strong>{" "}
          El contacto no aparece en las búsquedas; se muestra solo si alguien
          elige verlo.
        </p>
        <p>
          Para entrar podés pedir un enlace de un solo uso por correo o continuar
          con Google. El servicio de inicio de sesión procesa los datos
          necesarios para verificar tu cuenta. Si usás Google, puede compartir
          con ese servicio tu correo y datos básicos de perfil, como tu nombre,
          según tu configuración. El sitio recibe un identificador de cuenta y,
          cuando está disponible, tu correo y nombre. Usamos el identificador
          para asociar los avisos que publicás con tu cuenta y mostrarlos en
          «Mis avisos».
        </p>
        <p>
          Si entrás por correo, se usa esa dirección para enviarte el enlace de
          acceso. No mandamos mensajes sobre tus avisos.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Tu contacto y cómo frenamos abusos
        </h2>
        <p>
          <strong>Ciframos el dato de contacto antes de guardarlo.</strong> Para
          verlo en un aviso activo, <strong>cualquier persona con una cuenta</strong> puede tocar
          «Ver contacto». Cuando el aviso vence o se marca como resuelto, el contacto deja de estar disponible. Quien publicó el aviso no tiene que aprobar esa
          consulta, y tener una cuenta no confirma la identidad de quien la usa.
        </p>
        <p>
          Para frenar pedidos repetidos usamos tu{" "}
          <strong>dirección IP</strong>, el número que identifica tu conexión a
          internet. En producción, un servicio externo de control de solicitudes
          recibe esa IP en una clave temporal. La clave para mostrar contactos
          vence al cabo de una hora. También guardamos en registros técnicos el
          código del aviso y una huella breve derivada de la IP. Ese registro no
          incluye el dato de contacto.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Fotos y su tratamiento
        </h2>
        <p>
          Si agregás una foto, puede ser JPG, PNG, WebP o AVIF y pesar{" "}
          <strong>hasta 5 MB</strong>. Antes de publicarla la convertimos a WebP,
          reducimos su tamaño y quitamos información técnica que podría revelar
          dónde se tomó.
        </p>
        <p>
          Antes de guardar la foto, nuestro servidor la analiza temporalmente en memoria
          para intentar detectar contenido sexual y datos sensibles. No guardamos la
          imagen original ni el texto reconocido. Los datos detectados se tapan con
          <strong> bloques blancos</strong> incorporados a la imagen.
        </p>
        <p>
          La revisión puede omitir información o tapar datos incorrectamente.
          <strong> Revisá el resultado antes de confirmar</strong> y agregá bloques
          si quedó algún dato visible. Solo guardamos la versión final que confirmaste,
          sin los metadatos de la foto. Si el análisis falla, la foto no se guarda.
          El nombre del titular y el tipo de documento pueden permanecer visibles.
          Si confirmás una foto y no publicás el aviso, la programamos para borrar al cabo de siete días.
        </p>
        <p>
          Si la revisión humana está habilitada y la foto necesita una segunda
          revisión, guardamos una <strong>vista previa cifrada</strong>, sin
          los metadatos ni la imagen original. Solo puede abrirla el equipo
          autorizado para revisar fotos. Si se aprueba, podés confirmar la
          versión revisada. Si se pide otra foto o vence el plazo de 24 horas,
          eliminamos la vista previa. Registramos quién la abrió y qué decidió,
          sin incluir la imagen en ese registro. Conservamos ese registro hasta 30 días.
        </p>
        <p>
          <strong>Las fotos son públicas:</strong> cualquiera que abra el aviso
          puede verlas. Subí solo imágenes que quieras mostrar y que no revelen
          información privada.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Ubicación y servicios externos</h2>
        <p>
          Cuando abrís el mapa, el proveedor de mapas recibe tu IP y las zonas
          que consultás. Para buscar una dirección, el servidor puede enviar el
          texto o las coordenadas ingresadas a un servicio externo de búsqueda
          de direcciones.
        </p>
        <p>
          Los avisos y la relación con tu cuenta se guardan en la base de datos
          del sitio. Las fotos se guardan en un servicio de archivos. Si está
          habilitada una herramienta externa de diagnóstico, recibe errores
          técnicos y una muestra de las mediciones de rendimiento. La
          configuración actual excluye tu perfil, las cookies, el contenido de
          formularios, los encabezados técnicos, los parámetros de la dirección
          web y las consultas a la base de datos.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Cookies</h2>
        <p>
          Usamos cookies necesarias para mantener tu sesión. Al publicar, una
          cookie temporal permite mostrarte el enlace privado en la pantalla de
          confirmación: dura <strong>10 minutos</strong> y no se envía al resto
          del sitio. Las cookies de acceso las administra el servicio de inicio
          de sesión. No usamos cookies publicitarias ni para seguirte entre
          sitios. Si borrás las cookies de sesión, vas a tener que ingresar de
          nuevo.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          Cuánto tiempo guardamos los avisos
        </h2>
        <p>
          Un aviso activo se muestra durante <strong>60 días</strong>. Cuando
          vence o lo marcás como resuelto, deja de aparecer entre los avisos
          activos, pero no se borra automáticamente de la base de datos ni del
          almacenamiento de fotos.
        </p>
        <p>
          Para marcarlo como resuelto, abrí el aviso con la cuenta con la que lo
          publicaste o usá el <strong>enlace privado</strong>. Para borrarlo,
          entrá a «Mis avisos» con esa cuenta o usá el enlace privado. Cualquiera que tenga el enlace privado puede marcar el
          aviso como resuelto o borrarlo.
          Al borrar el aviso, deja de estar disponible y programamos el borrado
          de su foto. Si la misma foto aparece en otro aviso anterior, se
          conserva hasta que borres el último aviso que la usa. El navegador o
          el servicio de imágenes pueden conservar temporalmente una copia en caché.
        </p>
        <p>
          Los registros técnicos pueden conservarse durante plazos distintos
          según el servicio que los genera. <strong>El sitio no ofrece por ahora
          una opción para eliminar una cuenta desde la interfaz.</strong>
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Tus derechos</h2>
        <p>
          La{" "}
          <a
            href="https://www.argentina.gob.ar/normativa/nacional/64790/actualizacion"
            target="_blank"
            rel="noopener noreferrer"
            className={externalLinkClass}
          >
            Ley 25.326 de Protección de los Datos Personales
          </a>{" "}
          reconoce los derechos de <strong>acceso, rectificación, actualización
          y supresión</strong> de tus datos. Este sitio todavía no publica un
          canal propio para recibir esos pedidos. Para conocer el procedimiento
          y las vías de reclamo, consultá la{" "}
          <a
            href="https://www.argentina.gob.ar/aaip/datospersonales/derechos"
            target="_blank"
            rel="noopener noreferrer"
            className={externalLinkClass}
          >
            guía de la Agencia de Acceso a la Información Pública (AAIP)
          </a>
          .
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Inspiración</h2>
        <p>
          La idea de este proyecto se inspira en la página{" "}
          <a
            href="https://ojete.app/"
            target="_blank"
            rel="noopener noreferrer"
            className={externalLinkClass}
          >
            ojete.app
          </a>
          , de{" "}
          <a
            href="https://www.instagram.com/humanosdesantafe"
            target="_blank"
            rel="noopener noreferrer"
            className={externalLinkClass}
          >
            Humanos de Santa Fe
          </a>
          . Este sitio es independiente: <strong>no pertenece</strong> a{" "}
          <a
            href="https://www.instagram.com/humanosdesantafe"
            target="_blank"
            rel="noopener noreferrer"
            className={externalLinkClass}
          >
            Humanos de Santa Fe
          </a>{" "}
          ni <strong>tiene relación</strong> con esa organización.
        </p>
      </section>
    </article>
  );
}
