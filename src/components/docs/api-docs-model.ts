import { openApiSpec } from "@/lib/openapi";

export type HttpMethod = "get" | "post" | "patch" | "delete";

export type EndpointParameter = {
  name: string;
  in: string;
  required?: boolean;
  description?: string;
  schema?: {
    type?: string;
    default?: unknown;
    enum?: readonly string[];
  };
};

type MediaType = {
  example?: unknown;
  schema?: unknown;
};

type ApiOperation = {
  deprecated?: boolean;
  tags?: readonly string[];
  summary?: string;
  description?: string;
  parameters?: readonly EndpointParameter[];
  requestBody?: {
    required?: boolean;
    content?: Record<string, MediaType>;
  };
  responses?: Record<string, { description?: string }>;
};

type ApiPathItem = Partial<Record<HttpMethod, ApiOperation>>;

export type EndpointItem = {
  deprecated?: boolean;
  path: string;
  method: HttpMethod;
  tag: string;
  summary: string;
  description: string;
  parameters: readonly EndpointParameter[];
  requestBody?: ApiOperation["requestBody"];
  responses: NonNullable<ApiOperation["responses"]>;
};

export type ApiRequest = {
  method: string;
  url: string;
  headers: Array<[string, string]>;
  body?: string | File;
};

export type ApiRequestResult =
  | { ok: true; request: ApiRequest }
  | { ok: false; message: string };

const HTTP_METHODS: readonly HttpMethod[] = ["get", "post", "patch", "delete"];
const apiPaths = openApiSpec.paths as unknown as Record<string, ApiPathItem>;

export const apiEndpoints: EndpointItem[] = Object.entries(apiPaths).flatMap(
  ([path, pathItem]) =>
    HTTP_METHODS.flatMap((method) => {
      const operation = pathItem[method];
      if (!operation) return [];

      return [
        {
          path,
          method,
          tag: operation.tags?.[0] ?? "General",
          summary: operation.summary ?? "",
          description: operation.description ?? "",
          deprecated: operation.deprecated ?? false,
          parameters: operation.parameters ?? [],
          requestBody: operation.requestBody,
          responses: operation.responses ?? {},
        },
      ];
    }),
);

export const apiTags = Array.from(new Set(apiEndpoints.map((endpoint) => endpoint.tag)));

export function filterApiEndpoints(
  endpoints: readonly EndpointItem[],
  selectedTag: string,
  searchQuery: string,
): EndpointItem[] {
  const query = normalizeSearchText(searchQuery);

  return endpoints.filter((endpoint) => {
    if (selectedTag !== "ALL" && endpoint.tag !== selectedTag) return false;
    if (!query) return true;

    const searchableText = [
      endpoint.path,
      endpoint.method,
      endpoint.tag,
      endpoint.summary,
      endpoint.description,
    ]
      .join(" ");

    return normalizeSearchText(searchableText).includes(query);
  });
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-AR");
}

export function getInitialRequestBody(endpoint: EndpointItem): string {
  const example = endpoint.requestBody?.content?.["application/json"]?.example;
  return JSON.stringify(example ?? {}, null, 2);
}

export function buildApiRequest(
  endpoint: EndpointItem,
  parameterValues: Record<string, string>,
  body: string,
  origin: string,
  file?: File,
): ApiRequestResult {
  let requestPath = endpoint.path;
  const query = new URLSearchParams();
  const requestHeaders = new Headers();

  for (const parameter of endpoint.parameters) {
    const value = parameterValues[parameter.name];
    if (parameter.required && !value?.trim()) {
      return {
        ok: false,
        message: "Completá el parámetro obligatorio " + parameter.name + " para probar esta ruta.",
      };
    }
    if (value === undefined || value === "") continue;

    if (parameter.in === "path") {
      requestPath = requestPath.replace(
        "{" + parameter.name + "}",
        encodeURIComponent(value),
      );
    } else if (parameter.in === "query") {
      query.append(parameter.name, value);
    } else if (parameter.in === "header") {
      requestHeaders.set(parameter.name, value);
    }
  }

  let requestBody: string | File | undefined;
  if (endpoint.requestBody) {
    const content = endpoint.requestBody.content ?? {};
    if (content["application/json"]) {
      requestHeaders.set("content-type", "application/json");
      requestBody = body;
    } else {
      if (!file || !content[file.type]) return { ok: false, message: "Elegí un archivo con uno de los tipos admitidos por esta ruta." };
      const schema = content[file.type].schema as { maxLength?: number } | undefined;
      if (schema?.maxLength !== undefined && file.size > schema.maxLength) return { ok: false, message: "El archivo supera el tamaño máximo admitido por esta ruta." };
      requestHeaders.set("content-type", file.type);
      requestBody = file;
    }
  }

  const url = new URL(requestPath, origin);
  query.forEach((value, name) => url.searchParams.append(name, value));

  return {
    ok: true,
    request: {
      method: endpoint.method.toUpperCase(),
      url: url.toString(),
      headers: Array.from(requestHeaders.entries()),
      ...(requestBody !== undefined ? { body: requestBody } : {}),
    },
  };
}

function quoteShellArgument(value: string): string {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

export function buildCurlCommand(request: ApiRequest): string {
  const parts = ["curl", "--request", request.method, "--url", quoteShellArgument(request.url)];

  for (const [name, value] of request.headers) {
    parts.push("--header", quoteShellArgument(name + ": " + value));
  }
  if (request.body !== undefined) {
    if (typeof request.body === "string") parts.push("--data-raw", quoteShellArgument(request.body));
    else parts.push("--data-binary", quoteShellArgument("@" + request.body.name));
  }

  return parts.join(" ");
}
