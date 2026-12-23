import packageJson from "../../package.json";

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Zafé API",
    version: packageJson.version,
    description:
      "API REST de Zafé para buscar, publicar y gestionar objetos perdidos y encontrados en Santa Fe y el área metropolitana (Santo Tomé, Sauce Viejo, La Costa, Recreo, Monte Vera).",
    contact: {
      name: "Zafé Santa Fe",
    },
  },
  servers: [
    {
      url: "/",
      description: "Servidor local / relativo actual",
    },
  ],
  tags: [
    {
      name: "Avisos",
      description: "Operaciones de consulta, creación y gestión de publicaciones de objetos perdidos y encontrados.",
    },
    {
      name: "Ubicación",
      description: "Búsqueda de calles locales, alturas y geocodificación inversa en Santa Fe.",
    },
    {
      name: "Imágenes",
      description: "Subida segura de fotografías mediante URLs prefirmadas en almacenamiento de objetos.",
    },
    {
      name: "Contacto",
      description: "Revelación protegida de vías de contacto con control de tasa y autenticación.",
    },
    {
      name: "Autenticación",
      description: "Inicio de sesión seguro mediante enlace mágico (OTP por correo).",
    },
  ],
  paths: {
    "/api/posts": {
      get: {
        tags: ["Avisos"],
        summary: "Listar avisos públicos",
        description:
          "Obtiene un listado paginado de avisos públicos en base a filtros de búsqueda, estado, categoría y límites geográficos en Santa Fe.",
        parameters: [
          {
            name: "q",
            in: "query",
            description: "Término de búsqueda de texto libre.",
            required: false,
            schema: { type: "string" },
          },
          {
            name: "type",
            in: "query",
            description: "Tipo de aviso: LOST (perdido) o FOUND (encontrado).",
            required: false,
            schema: { type: "string", enum: ["LOST", "FOUND"] },
          },
          {
            name: "category",
            in: "query",
            description: "Slug de categoría (ej: billeteras-y-documentos, celulares, llaves, mochilas).",
            required: false,
            schema: { type: "string" },
          },
          {
            name: "kind",
            in: "query",
            description: "Tipo de ubicación geográfica.",
            required: false,
            schema: { type: "string", enum: ["POINT", "AREA", "ROUTE"] },
          },
          {
            name: "page",
            in: "query",
            description: "Número de página para paginación.",
            required: false,
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            description: "Cantidad de elementos por página (máximo 50).",
            required: false,
            schema: { type: "integer", default: 20 },
          },
          {
            name: "includeResolved",
            in: "query",
            description: "Si es verdadero, incluye avisos ya resueltos.",
            required: false,
            schema: { type: "boolean", default: false },
          },
        ],
        responses: {
          "200": {
            description: "Listado de avisos obtenido exitosamente.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items: {
                      type: "array",
                      items: { $ref: "#/components/schemas/PublicListing" },
                    },
                    total: { type: "integer" },
                    page: { type: "integer" },
                    pages: { type: "integer" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Filtros inválidos.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
      post: {
        tags: ["Avisos"],
        summary: "Publicar un nuevo aviso",
        description:
          "Crea una nueva publicación de objeto perdido o encontrado en el área metropolitana de Santa Fe. Requiere sesión activa.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateListingInput" },
            },
          },
        },
        responses: {
          "201": {
            description: "Aviso creado correctamente.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    token: { type: "string", description: "Token de recuperación / gestión." },
                  },
                },
              },
            },
          },
          "400": {
            description: "Datos del aviso inválidos o fuera del área de Santa Fe.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "401": {
            description: "Se requiere iniciar sesión para publicar.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "429": {
            description: "Límite de publicaciones por IP alcanzado.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
    "/api/posts/{id}": {
      delete: {
        tags: ["Avisos"],
        summary: "Eliminar un aviso",
        description:
          "Elimina permanentemente un aviso publicado. Autorizá la solicitud con la sesión de la cuenta que lo publicó o con el enlace privado.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador CUID del aviso.",
            schema: { type: "string" },
          },
          {
            name: "x-delete-token",
            in: "header",
            required: false,
            description: "Token del enlace privado. Opcional si iniciás sesión con la cuenta que publicó el aviso.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Aviso eliminado exitosamente.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    deleted: { type: "string" },
                  },
                },
              },
            },
          },
          "401": {
            description: "Se necesita la sesión de la cuenta que publicó el aviso o un enlace privado válido.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "404": {
            description: "Aviso no encontrado o ya eliminado.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
    "/api/posts/{id}/resolved": {
      patch: {
        tags: ["Avisos"],
        summary: "Marcar aviso como resuelto",
        description:
          "Cambia el estado del aviso a RESOLVED indicando el motivo del cierre. Requiere el encabezado x-delete-token.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador del aviso.",
            schema: { type: "string" },
          },
          {
            name: "x-delete-token",
            in: "header",
            required: true,
            description: "Token secreto de gestión del aviso.",
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              example: { reason: "UNKNOWN" },
              schema: {
                type: "object",
                properties: {
                  reason: {
                    type: "string",
                    enum: ["FOUND_ON_ZAFE", "FOUND_ELSEWHERE", "NO_LONGER_LOOKING", "UNKNOWN"],
                    default: "UNKNOWN",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Aviso marcado como resuelto con éxito.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    resolved: { type: "string" },
                  },
                },
              },
            },
          },
          "401": {
            description: "Token de gestión inválido.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "404": {
            description: "Aviso no encontrado.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
    "/api/posts/{id}/share": {
      post: {
        tags: ["Avisos"],
        summary: "Registrar compartición",
        description: "Incrementa el contador de comparticiones del aviso.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador del aviso.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Contador incrementado.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean" },
                    shareCount: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/posts/{id}/view": {
      post: {
        tags: ["Avisos"],
        summary: "Registrar visualización",
        description: "Registra la visualización del aviso deduplicada por sesión.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador del aviso.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Visualización registrada.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/contact/{id}": {
      post: {
        tags: ["Contacto"],
        summary: "Revelar contacto del aviso",
        description:
          "Obtiene los datos de contacto del autor de un aviso activo y vigente. Requiere iniciar sesión y aplica límites por IP y por aviso.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "Identificador del aviso.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Información de contacto descifrada.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    contact: { type: "string" },
                    contactKind: { type: "string", enum: ["WHATSAPP", "INSTAGRAM", "EMAIL"] },
                  },
                },
              },
            },
          },
          "401": {
            description: "Requiere iniciar sesión para ver los datos de contacto.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "404": {
            description: "El aviso no existe o su contacto ya no está disponible.",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ProblemDetails" } } },
          },
          "429": {
            description: "Límite de solicitudes de contacto alcanzado.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
    "/api/geocode": {
      get: {
        tags: ["Ubicación"],
        summary: "Buscar direcciones y geocodificación",
        description:
          "Busca calles, alturas e intersecciones en Santa Fe con catálogo local de 902 calles y geocodificación upstream. También resuelve lat/lng a nombre de calle.",
        parameters: [
          {
            name: "q",
            in: "query",
            required: false,
            description: "Texto de búsqueda (ej. San Martín 1800, Castelli).",
            schema: { type: "string" },
          },
          {
            name: "lat",
            in: "query",
            required: false,
            description: "Latitud para geocodificación inversa.",
            schema: { type: "number" },
          },
          {
            name: "lng",
            in: "query",
            required: false,
            description: "Longitud para geocodificación inversa.",
            schema: { type: "number" },
          },
        ],
        responses: {
          "200": {
            description: "Resultados de geocodificación.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    results: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          label: { type: "string" },
                          lat: { type: "number" },
                          lng: { type: "number" },
                        },
                      },
                    },
                    label: { type: "string", description: "Etiqueta para geocodificación inversa." },
                  },
                },
              },
            },
          },
          "400": {
            description: "Parámetros de geocodificación faltantes o inválidos.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
          "503": {
            description: "Servicio de geocodificación no disponible.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
    "/api/uploads/analyze": {
      post: {
        tags: ["Imágenes"], summary: "Revisar una foto antes de guardarla", security: [{ cookieAuth: [] }],
        description: "Requiere iniciar sesión. Analiza texto y códigos de forma local, con límite de solicitudes. El original permanece en memoria. Devuelve una foto WebP censurada y un comprobante ligado a la cuenta, válido por 15 minutos. Se procesa una foto por instancia; si está ocupada o falla el análisis, devuelve 503.",
        requestBody: { required: true, content: Object.fromEntries(["image/jpeg", "image/png", "image/webp", "image/avif"].map((type) => [type, { schema: { type: "string", format: "binary", maxLength: 5242880 } }])) },
        responses: {
          "200": { description: "Foto censurada para revisar", content: { "application/json": { schema: { type: "object", required: ["image", "receipt", "width", "height", "redactionCount"], properties: { image: { type: "string", contentEncoding: "base64" }, receipt: { type: "string" }, width: { type: "integer" }, height: { type: "integer" }, redactionCount: { type: "integer" }, automaticBoxes: { type: "array", description: "Coordenadas de los bloques automáticos para mostrar sus bordes durante la revisión.", items: { type: "object", properties: { x: { type: "integer" }, y: { type: "integer" }, width: { type: "integer" }, height: { type: "integer" } } } } } } } } },
          "202": { description: "Foto pendiente de moderación humana. Devuelve reviewId y expiresAt sin imagen ni comprobante." },
          "400": { description: "Foto inválida o no permitida" }, "401": { description: "Es necesario iniciar sesión" }, "403": { description: "Acceso suspendido temporalmente" }, "413": { description: "La foto supera los 5 MB" }, "429": { description: "Se alcanzó el límite de solicitudes" }, "503": { description: "Servicio ocupado, sin respuesta o no disponible" },
        },
      },
    },
    "/api/uploads/reviews/{id}": {
      get: {
        tags: ["Imágenes"], summary: "Consultar una revisión de foto", security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Estado de la revisión. Si está aprobada, incluye la foto revisada y su comprobante." },
          "404": { description: "Revisión no disponible para esta cuenta." },
        },
      },
    },
    "/api/uploads/finalize": {
      post: {
        tags: ["Imágenes"], summary: "Confirmar y guardar una foto revisada", security: [{ cookieAuth: [] }],
        description: "Verifica el comprobante y la integridad de la foto, aplica hasta 100 bloques blancos adicionales y guarda únicamente el WebP final. El comprobante para publicar está ligado a la cuenta y vence a los siete días.",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["image", "receipt", "boxes"], properties: { image: { type: "string", contentEncoding: "base64" }, receipt: { type: "string" }, boxes: { type: "array", maxItems: 100, items: { type: "object", required: ["x", "y", "width", "height"], properties: { x: { type: "integer", minimum: 0 }, y: { type: "integer", minimum: 0 }, width: { type: "integer", minimum: 1 }, height: { type: "integer", minimum: 1 } } } } } } } } },
        responses: { "201": { description: "Foto final y comprobante para usar en un solo aviso", content: { "application/json": { schema: { type: "object", properties: { key: { type: "string" }, contentType: { type: "string", const: "image/webp" }, receipt: { type: "string" }, expiresAt: { type: "string", format: "date-time", description: "Vencimiento de la foto sin publicar." }, image: { type: "string", contentEncoding: "base64", description: "Finalized preview; do not persist this value in drafts." } } } } } }, "400": { description: "Bloques inválidos, comprobante vencido o foto modificada" }, "401": { description: "Es necesario iniciar sesión" }, "413": { description: "La solicitud supera el tamaño permitido" }, "429": { description: "Se alcanzó el límite de solicitudes" }, "503": { description: "No se pudo guardar la foto" } },
      },
    },
    "/api/uploads/presign": { post: { deprecated: true, tags: ["Imágenes"], summary: "Subida directa retirada", responses: { "410": { description: "Usá las rutas de revisión y confirmación" } } } },
    "/api/uploads/direct": { post: { deprecated: true, tags: ["Imágenes"], summary: "Subida directa retirada", responses: { "410": { description: "Usá las rutas de revisión y confirmación" } } } },
    "/api/auth/otp": {
      post: {
        tags: ["Autenticación"],
        summary: "Solicitar enlace de inicio de sesión por correo",
        description:
          "Envía un enlace de acceso mágico de un solo uso por correo electrónico. Respuesta neutra 200 para evitar enumeración de usuarios.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { email: "test@ejemplo.com" },
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: { type: "string", format: "email" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Solicitud recibida correctamente.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean" },
                    message: { type: "string" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Correo electrónico inválido.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: { cookieAuth: { type: "apiKey", in: "cookie", name: "sb-<project-ref>-auth-token", description: "Verified sign-in session. Cookie names and chunk suffixes depend on the authentication project." } },
    schemas: {
      PublicListing: {
        type: "object",
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: ["LOST", "FOUND"] },
          status: { type: "string", enum: ["ACTIVE", "RESOLVED"] },
          title: { type: "string" },
          description: { type: "string" },
          locationLabel: { type: "string" },
          locationKind: { type: "string", enum: ["POINT", "AREA", "ROUTE"] },
          lat: { type: "number" },
          lng: { type: "number" },
          radiusM: { type: "integer", nullable: true },
          photoUrl: { type: "string", nullable: true },
          revealCount: { type: "integer" },
          viewCount: { type: "integer" },
          shareCount: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          resolvedAt: { type: "string", format: "date-time", nullable: true },
        },
      },
      CreateListingInput: {
        type: "object",
        required: [
          "type",
          "title",
          "description",
          "locationLabel",
          "locationKind",
          "lat",
          "lng",
          "contact",
          "contactKind",
        ],
        properties: {
          type: { type: "string", enum: ["LOST", "FOUND"] },
          title: { type: "string", minLength: 4, maxLength: 120 },
          description: { type: "string", minLength: 4, maxLength: 2000 },
          locationLabel: { type: "string", minLength: 3, maxLength: 160 },
          locationKind: { type: "string", enum: ["POINT", "AREA", "ROUTE"] },
          lat: { type: "number", minimum: -32.1, maximum: -31.55 },
          lng: { type: "number", minimum: -60.85, maximum: -60.6 },
          radiusM: { type: "integer", minimum: 50, maximum: 50000 },
          line: {
            type: "array",
            items: {
              type: "array",
              prefixItems: [{ type: "number" }, { type: "number" }],
            },
          },
          routeId: { type: "string", maxLength: 60 },
          contact: { type: "string", minLength: 5, maxLength: 120 },
          contactKind: { type: "string", enum: ["WHATSAPP", "INSTAGRAM", "EMAIL"] },
          photoKey: { type: "string" },
          photoReceipt: { type: "string", description: "Required with a photo. User-bound publication receipt from /api/uploads/finalize." },
          photoContentType: {
            type: "string",
            enum: ["image/jpeg", "image/png", "image/webp", "image/avif"],
          },
        },
      },
      ProblemDetails: {
        type: "object",
        properties: {
          type: { type: "string" },
          title: { type: "string" },
          status: { type: "integer" },
          detail: { type: "string" },
          errors: {
            type: "object",
            additionalProperties: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
      },
    },
  },
} as const;
