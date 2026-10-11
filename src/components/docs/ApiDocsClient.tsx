"use client";

import { useMemo, useState } from "react";
import { openApiSpec } from "@/lib/openapi";
import { ArrowDownToLine, Check, ChevronDown, ChevronRight, Copy, Play, Search } from "lucide-react";

type HttpMethod = "get" | "post" | "patch" | "delete";

type EndpointItem = {
  path: string;
  method: HttpMethod;
  tag: string;
  summary: string;
  description: string;
  parameters?: Array<{
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: { type?: string; default?: unknown; enum?: string[] };
  }>;
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: unknown }>;
  };
  responses: Record<string, { description?: string }>;
};

const METHOD_STYLES: Record<HttpMethod, { badge: string; border: string; bg: string }> = {
  get: {
    badge: "bg-blue-600 text-white",
    border: "border-blue-200",
    bg: "bg-blue-50/50",
  },
  post: {
    badge: "bg-emerald-600 text-white",
    border: "border-emerald-200",
    bg: "bg-emerald-50/50",
  },
  patch: {
    badge: "bg-amber-600 text-white",
    border: "border-amber-200",
    bg: "bg-amber-50/50",
  },
  delete: {
    badge: "bg-rose-600 text-white",
    border: "border-rose-200",
    bg: "bg-rose-50/50",
  },
};

export function ApiDocsClient() {
  const [selectedTag, setSelectedTag] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedEndpoints, setExpandedEndpoints] = useState<Record<string, boolean>>({});
  const [testParams, setTestParams] = useState<Record<string, Record<string, string>>>({});
  const [testBodies, setTestBodies] = useState<Record<string, string>>({});
  const [testResults, setTestResults] = useState<
    Record<string, { status: number; durationMs: number; data: unknown } | null>
  >({});
  const [testingEndpoint, setTestingEndpoint] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const endpoints = useMemo<EndpointItem[]>(() => {
    const list: EndpointItem[] = [];
    for (const [path, methods] of Object.entries(openApiSpec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        if (method === "get" || method === "post" || method === "patch" || method === "delete") {
          const operation = op as {
            tags?: string[];
            summary?: string;
            description?: string;
            parameters?: EndpointItem["parameters"];
            requestBody?: EndpointItem["requestBody"];
            responses?: EndpointItem["responses"];
          };
          list.push({
            path,
            method: method as HttpMethod,
            tag: operation.tags?.[0] ?? "General",
            summary: operation.summary ?? "",
            description: operation.description ?? "",
            parameters: operation.parameters,
            requestBody: operation.requestBody,
            responses: operation.responses ?? {},
          });
        }
      }
    }
    return list;
  }, []);

  const tags = useMemo(() => {
    const set = new Set<string>();
    endpoints.forEach((e) => set.add(e.tag));
    return Array.from(set);
  }, [endpoints]);

  const filteredEndpoints = useMemo(() => {
    return endpoints.filter((endpoint) => {
      if (selectedTag !== "ALL" && endpoint.tag !== selectedTag) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesPath = endpoint.path.toLowerCase().includes(query);
        const matchesSummary = endpoint.summary.toLowerCase().includes(query);
        const matchesMethod = endpoint.method.toLowerCase().includes(query);
        if (!matchesPath && !matchesSummary && !matchesMethod) return false;
      }
      return true;
    });
  }, [endpoints, selectedTag, searchQuery]);

  function toggleEndpoint(key: string) {
    setExpandedEndpoints((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleCopy(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  async function executeTest(endpoint: EndpointItem) {
    const key = `${endpoint.method}:${endpoint.path}`;
    setTestingEndpoint(key);

    let targetUrl = endpoint.path;
    const params = testParams[key] ?? {};
    const searchParams = new URLSearchParams();
    const headers: Record<string, string> = {};

    endpoint.parameters?.forEach((param) => {
      const val = params[param.name];
      if (val !== undefined && val !== "") {
        if (param.in === "path") {
          targetUrl = targetUrl.replace(`{${param.name}}`, encodeURIComponent(val));
        } else if (param.in === "query") {
          searchParams.append(param.name, val);
        } else if (param.in === "header") {
          headers[param.name] = val;
        }
      }
    });

    const queryString = searchParams.toString();
    if (queryString) {
      targetUrl += (targetUrl.includes("?") ? "&" : "?") + queryString;
    }

    const start = performance.now();
    try {
      const options: RequestInit = {
        method: endpoint.method.toUpperCase(),
        headers,
      };

      if (endpoint.method !== "get") {
        const bodyStr = testBodies[key] || "{}";
        options.headers = { ...options.headers, "content-type": "application/json" };
        options.body = bodyStr;
      }

      const res = await fetch(targetUrl, options);
      const durationMs = Math.round(performance.now() - start);

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        data = { statusText: res.statusText };
      }

      setTestResults((prev) => ({
        ...prev,
        [key]: { status: res.status, durationMs, data },
      }));
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      setTestResults((prev) => ({
        ...prev,
        [key]: { status: 0, durationMs, data: { error: String(err) } },
      }));
    } finally {
      setTestingEndpoint(null);
    }
  }

  return (
    <div className="relative left-1/2 min-h-screen w-screen -translate-x-1/2 bg-fondo pb-16 text-texto">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="grid gap-6 rounded-3xl border border-borde bg-white p-5 shadow-card sm:p-8 lg:grid-cols-3 lg:items-center">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-encontrado-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-encontrado">
                API REST
              </span>
              <span className="rounded-full border border-borde px-3 py-1 text-xs font-semibold text-texto/80">
                OpenAPI {openApiSpec.openapi}
              </span>
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-texto sm:text-4xl">
                Explorador de la API
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-texto/80 sm:text-base">
                {openApiSpec.info.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl bg-fondo px-3 py-2 text-sm font-semibold text-texto">
                Versión {openApiSpec.info.version}
              </span>
              <a
                href="/api/openapi"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" />
                <span>Abrir OpenAPI JSON</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-borde bg-fondo p-4">
              <p className="text-2xl font-bold tracking-tight text-texto">{endpoints.length}</p>
              <p className="mt-1 text-sm font-medium text-texto/80">Endpoints disponibles</p>
            </div>
            <div className="rounded-2xl border border-borde bg-fondo p-4">
              <p className="text-2xl font-bold tracking-tight text-texto">{tags.length}</p>
              <p className="mt-1 text-sm font-medium text-texto/80">Categorías</p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-borde bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-texto">Explorar endpoints</h2>
                <p className="mt-1 text-sm text-texto/80">
                  Buscá por ruta, método o filtrá por categoría.
                </p>
              </div>
              <span className="self-start rounded-full bg-fondo px-3 py-1 text-xs font-semibold text-texto/80 sm:self-auto">
                {filteredEndpoints.length} de {endpoints.length}
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto/60" aria-hidden="true" />
              <label className="sr-only" htmlFor="docs-search">
                Buscar endpoints por ruta, método o descripción
              </label>
              <input
                id="docs-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ejemplo: /posts, geocode, GET"
                className="min-h-11 w-full rounded-xl border border-borde bg-fondo/50 pl-10 pr-3.5 text-sm text-texto transition focus:border-primary focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-texto/80">Categorías</p>
              <div
                className="flex items-center gap-2 overflow-x-auto pb-1"
                role="group"
                aria-label="Filtrar por categoría"
              >
                <button
                  type="button"
                  aria-pressed={selectedTag === "ALL"}
                  onClick={() => setSelectedTag("ALL")}
                  className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-semibold transition ${
                    selectedTag === "ALL"
                      ? "bg-primary text-white"
                      : "border border-borde bg-white text-texto/80 hover:bg-fondo"
                  }`}
                >
                  Todas ({endpoints.length})
                </button>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selectedTag === tag}
                    onClick={() => setSelectedTag(tag)}
                    className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-semibold transition ${
                      selectedTag === tag
                        ? "bg-primary text-white"
                        : "border border-borde bg-white text-texto/80 hover:bg-fondo"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          {filteredEndpoints.length === 0 ? (
            <div className="rounded-2xl border border-borde bg-white p-8 text-center text-sm text-texto/60">
              No se encontraron endpoints que coincidan con la búsqueda.
            </div>
          ) : (
            filteredEndpoints.map((endpoint) => {
              const key = `${endpoint.method}:${endpoint.path}`;
              const isExpanded = Boolean(expandedEndpoints[key]);
              const style = METHOD_STYLES[endpoint.method];
              const testResult = testResults[key];

              return (
                <article
                  key={key}
                  className={`rounded-2xl border transition-all ${
                    isExpanded ? `${style.border} ${style.bg} shadow-xs` : "border-borde bg-white hover:border-borde/80"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleEndpoint(key)}
                    className="flex w-full items-center justify-between gap-3 p-3.5 sm:p-4 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span
                        className={`min-w-[62px] rounded-lg px-2.5 py-1 text-center text-xs font-extrabold uppercase tracking-wide shadow-2xs ${style.badge}`}
                      >
                        {endpoint.method}
                      </span>
                      <span className="font-mono text-xs sm:text-sm font-bold text-texto break-all">
                        {endpoint.path}
                      </span>
                      <span className="text-xs text-texto/70 font-medium line-clamp-1">
                        {endpoint.summary}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded-md border border-borde bg-white px-2 py-0.5 text-[11px] font-semibold text-texto/60 hidden sm:inline-block">
                        {endpoint.tag}
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="size-4 text-texto/50" />
                      ) : (
                        <ChevronRight className="size-4 text-texto/50" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-borde/80 p-4 sm:p-5 flex flex-col gap-5 bg-white rounded-b-2xl">
                      {endpoint.description && (
                        <p className="text-xs sm:text-sm text-texto/80 leading-relaxed">
                          {endpoint.description}
                        </p>
                      )}

                      {endpoint.parameters && endpoint.parameters.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-texto/70">
                            Parámetros ({endpoint.parameters.length})
                          </h2>
                          <div className="overflow-x-auto rounded-xl border border-borde">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-neutral-50/80 text-texto/70 border-b border-borde">
                                <tr>
                                  <th className="p-2.5 font-semibold">Nombre</th>
                                  <th className="p-2.5 font-semibold">Ubicación</th>
                                  <th className="p-2.5 font-semibold">Tipo</th>
                                  <th className="p-2.5 font-semibold">Descripción</th>
                                  <th className="p-2.5 font-semibold">Valor de prueba</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-borde">
                                {endpoint.parameters.map((param) => (
                                  <tr key={param.name}>
                                    <td className="p-2.5 font-mono font-semibold text-texto">
                                      {param.name}
                                      {param.required && (
                                        <span className="text-red-500 font-bold ml-1">*</span>
                                      )}
                                    </td>
                                    <td className="p-2.5 text-texto/60 font-mono text-[11px]">
                                      {param.in}
                                    </td>
                                    <td className="p-2.5 text-texto/60 font-mono text-[11px]">
                                      {param.schema?.type ?? "string"}
                                    </td>
                                    <td className="p-2.5 text-texto/80">
                                      {param.description ?? "-"}
                                    </td>
                                    <td className="p-2.5">
                                      <input
                                        type="text"
                                        placeholder={`Valor para ${param.name}`}
                                        value={testParams[key]?.[param.name] ?? ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setTestParams((prev) => ({
                                            ...prev,
                                            [key]: { ...(prev[key] ?? {}), [param.name]: val },
                                          }));
                                        }}
                                        className="w-full min-w-[140px] rounded-lg border border-borde bg-white px-2 py-1 text-xs text-texto focus:border-primary focus:outline-hidden"
                                      />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {endpoint.method !== "get" && (
                        <div className="flex flex-col gap-2">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-texto/70">
                            Cuerpo de la solicitud (JSON)
                          </h2>
                          <textarea
                            rows={5}
                            value={
                              testBodies[key] ??
                              (endpoint.path === "/api/uploads/presign"
                                ? '{\n  "contentType": "image/jpeg",\n  "sizeBytes": 102400\n}'
                                : endpoint.path === "/api/auth/otp"
                                ? '{\n  "email": "test@ejemplo.com"\n}'
                                : "{}")
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setTestBodies((prev) => ({ ...prev, [key]: val }));
                            }}
                            className="font-mono text-xs rounded-xl border border-borde bg-neutral-900 text-neutral-100 p-3 leading-relaxed focus:border-primary focus:outline-hidden"
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-2">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-texto/70">
                          Respuestas
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Object.entries(endpoint.responses).map(([status, resp]) => (
                            <div
                              key={status}
                              className="flex items-center gap-2.5 rounded-xl border border-borde bg-neutral-50/50 p-2.5 text-xs"
                            >
                              <span
                                className={`rounded-md px-2 py-0.5 font-mono font-bold ${
                                  status.startsWith("2")
                                    ? "bg-emerald-100 text-emerald-800"
                                    : status.startsWith("4")
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {status}
                              </span>
                              <span className="text-texto/80 font-medium">{resp.description}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-borde/70 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => executeTest(endpoint)}
                            disabled={testingEndpoint === key}
                            className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-xs hover:bg-primary-dark transition active:scale-95 disabled:opacity-50"
                          >
                            <Play className="size-3.5 fill-current" />
                            <span>
                              {testingEndpoint === key ? "Ejecutando…" : "Probar endpoint en vivo"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                key,
                                `curl -X ${endpoint.method.toUpperCase()} "http://localhost:3000${endpoint.path}"`,
                              )
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-borde bg-white px-2.5 text-xs font-medium text-texto/70 hover:text-texto hover:bg-neutral-50"
                          >
                            {copiedKey === key ? (
                              <Check className="size-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                            <span>{copiedKey === key ? "Copiado" : "Copiar cURL"}</span>
                          </button>
                        </div>

                        {testResult && (
                          <div className="flex flex-col gap-2 rounded-xl border border-borde bg-neutral-900 p-3.5 text-neutral-100 font-mono text-xs overflow-hidden">
                            <div className="flex items-center justify-between border-b border-neutral-700 pb-2">
                              <div className="flex items-center gap-2">
                                <span className="text-neutral-400">Estado:</span>
                                <span
                                  className={`font-bold ${
                                    testResult.status >= 200 && testResult.status < 300
                                      ? "text-emerald-400"
                                      : "text-rose-400"
                                  }`}
                                >
                                  {testResult.status}
                                </span>
                              </div>
                              <span className="text-neutral-400">{testResult.durationMs} ms</span>
                            </div>
                            <pre className="max-h-64 overflow-y-auto overflow-x-auto text-[11px] leading-relaxed pt-1 text-emerald-300">
                              {JSON.stringify(testResult.data, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
