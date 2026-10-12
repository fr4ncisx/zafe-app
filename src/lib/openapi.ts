import packageJson from "../../package.json";

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Zafe API",
    version: packageJson.version,
    description:
      "API REST oficial de Zafe para la búsqueda, publicación y gestión de objetos perdidos y encontrados en Santa Fe Capital y área metropolitana (Santo Tomé, Sauce Viejo, La Costa, Recreo, Monte Vera).",
    contact: {
      name: "Zafe Santa Fe",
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
          "Elimina permanentemente un aviso publicado. Requiere el encabezado x-delete-token con el token otorgado al autor.",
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
            required: true,
            description: "Token secreto para autorizar la eliminación.",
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
            description: "Token de eliminación inválido.",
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
          "Obtiene los datos de contacto directos (WhatsApp, Instagram, Email) del autor. Protegido por rate limiting por IP y por aviso, y requiere usuario autenticado.",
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
    "/api/uploads/presign": {
      post: {
        tags: ["Imágenes"],
        summary: "Generar URL prefirmada para subida de fotos",
        description:
          "Devuelve una URL firmada de S3/Object Storage para subir una imagen directamente desde el navegador con expiración controlada.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: {
                contentType: "image/jpeg",
                sizeBytes: 102400,
              },
              schema: {
                type: "object",
                required: ["contentType"],
                properties: {
                  contentType: {
                    type: "string",
                    enum: ["image/jpeg", "image/png", "image/webp", "image/avif"],
                  },
                  sizeBytes: { type: "integer", maximum: 5242880 },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "URL prefirmada generada con éxito.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    key: { type: "string" },
                    url: { type: "string" },
                    expiresIn: { type: "integer" },
                    contentType: { type: "string" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Tipo de imagen no permitido o supera el tamaño máximo.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ProblemDetails" },
              },
            },
          },
        },
      },
    },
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
