import { useEffect, useId, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Play,
} from "lucide-react";
import {
  buildApiRequest,
  buildCurlCommand,
  EndpointItem,
  getInitialRequestBody,
} from "@/components/docs/api-docs-model";

type TestResult = {
  status: number;
  durationMs: number;
  data: unknown;
};

type CopyFeedback = "copied" | "error" | null;

const METHOD_STYLES = {
  get: {
    badge: "bg-blue-800 text-white",
    border: "border-blue-200",
    background: "bg-blue-50/50",
  },
  post: {
    badge: "bg-emerald-900 text-white",
    border: "border-emerald-200",
    background: "bg-emerald-50/50",
  },
  patch: {
    badge: "bg-amber-900 text-white",
    border: "border-amber-200",
    background: "bg-amber-50/50",
  },
  delete: {
    badge: "bg-rose-800 text-white",
    border: "border-rose-200",
    background: "bg-rose-50/50",
  },
} as const;

export function ApiEndpointCard({ endpoint }: { endpoint: EndpointItem }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [parameterValues, setParameterValues] = useState<Record<string, string>>({});
  const [requestBody, setRequestBody] = useState(() => getInitialRequestBody(endpoint));
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [requestFile, setRequestFile] = useState<File | undefined>();
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const panelId = useId();
  const fieldId = useId();
  const methodStyle = METHOD_STYLES[endpoint.method];
  const binaryBody = Boolean(endpoint.requestBody && !endpoint.requestBody.content?.["application/json"]);

  useEffect(() => {
    if (!copyFeedback) return;

    const timeoutId = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timeoutId);
  }, [copyFeedback]);

  async function executeRequest() {
    const result = buildApiRequest(
      endpoint,
      parameterValues,
      requestBody,
      window.location.origin,
      requestFile,
    );

    if (!result.ok) {
      setTestResult({ status: 0, durationMs: 0, data: { error: result.message } });
      return;
    }

    setIsTesting(true);
    const startedAt = performance.now();

    try {
      const response = await fetch(result.request.url, {
        method: result.request.method,
        headers: Object.fromEntries(result.request.headers),
        ...(result.request.body !== undefined ? { body: result.request.body } : {}),
      });
      const responseText = await response.text();
      let data: unknown;

      if (!responseText) {
        data = { statusText: response.statusText };
      } else {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = { body: responseText };
        }
      }

      setTestResult({
        status: response.status,
        durationMs: Math.round(performance.now() - startedAt),
        data,
      });
    } catch (error) {
      setTestResult({
        status: 0,
        durationMs: Math.round(performance.now() - startedAt),
        data: { error: error instanceof Error ? error.message : String(error) },
      });
    } finally {
      setIsTesting(false);
    }
  }

  async function copyCurlCommand() {
    const result = buildApiRequest(
      endpoint,
      parameterValues,
      requestBody,
      window.location.origin,
      requestFile,
    );

    if (!result.ok) {
      setCopyFeedback("error");
      setCopyMessage(result.message);
      return;
    }

    try {
      await navigator.clipboard.writeText(buildCurlCommand(result.request));
      setCopyFeedback("copied");
      setCopyMessage("Comando cURL copiado.");
    } catch {
      setCopyFeedback("error");
      setCopyMessage("No se pudo copiar. Revisá los permisos del navegador.");
    }
  }

  const formattedResponse = testResult
    ? JSON.stringify(testResult.data, null, 2) ?? String(testResult.data)
    : "";

  return (
    <article
      className={[
        "rounded-2xl border transition-colors motion-reduce:transition-none",
        isExpanded
          ? methodStyle.border + " " + methodStyle.background + " shadow-xs"
          : "border-border bg-white hover:border-border/80",
      ].join(" ")}
    >
      <h3>
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className="flex min-h-11 w-full items-center justify-between gap-3 p-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-4"
        >
          <span className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span
              className={[
                "min-w-16 rounded-lg px-2.5 py-1 text-center text-xs font-extrabold uppercase tracking-wide shadow-2xs",
                methodStyle.badge,
              ].join(" ")}
            >
              {endpoint.method}
            </span>
            <span className="break-all font-mono text-xs font-bold text-foreground sm:text-sm">
              {endpoint.path}
            </span>
            <span className="text-xs font-medium leading-relaxed text-foreground/80">
              {endpoint.summary}
            </span>
            {endpoint.deprecated && <span className="rounded border border-border px-2 py-0.5 text-xs font-medium text-foreground/80">Retirada</span>}
          </span>

          <span className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-md border border-border bg-white px-2 py-0.5 text-xs font-semibold text-foreground/80 sm:inline-block">
              {endpoint.tag}
            </span>
            {isExpanded ? (
              <ChevronDown className="size-4 text-foreground/80" aria-hidden="true" />
            ) : (
              <ChevronRight className="size-4 text-foreground/80" aria-hidden="true" />
            )}
          </span>
        </button>
      </h3>

      <div id={panelId} hidden={!isExpanded}>
        {isExpanded && (
          <div className="flex flex-col gap-5 rounded-b-2xl border-t border-border/80 bg-white p-4 sm:p-5">
            {endpoint.description && (
              <p className="text-xs leading-relaxed text-foreground/80 sm:text-sm">
                {endpoint.description}
              </p>
            )}

            {endpoint.parameters.length > 0 && (
              <section aria-labelledby={fieldId + "-parameters"} className="flex flex-col gap-2">
                <h4
                  id={fieldId + "-parameters"}
                  className="text-xs font-bold uppercase tracking-wider text-foreground/80"
                >
                  Parámetros ({endpoint.parameters.length})
                </h4>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-neutral-50/80 text-foreground/80">
                      <tr>
                        <th scope="col" className="p-2.5 font-semibold">Nombre</th>
                        <th scope="col" className="p-2.5 font-semibold">Ubicación</th>
                        <th scope="col" className="p-2.5 font-semibold">Tipo</th>
                        <th scope="col" className="p-2.5 font-semibold">Descripción</th>
                        <th scope="col" className="p-2.5 font-semibold">Valor de prueba</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {endpoint.parameters.map((parameter, index) => {
                        const inputId = fieldId + "-parameter-" + index;
                        return (
                          <tr key={parameter.name}>
                            <th scope="row" className="p-2.5 font-mono font-semibold text-foreground">
                              {parameter.name}
                              {parameter.required && (
                                <>
                                  <span className="ml-1 font-bold text-lost-dark">*</span>
                                  <span className="sr-only"> obligatorio</span>
                                </>
                              )}
                            </th>
                            <td className="p-2.5 font-mono text-xs text-foreground/80">
                              {parameter.in}
                            </td>
                            <td className="p-2.5 font-mono text-xs text-foreground/80">
                              {parameter.schema?.type ?? "string"}
                            </td>
                            <td className="p-2.5 text-foreground/80">
                              {parameter.description ?? "-"}
                            </td>
                            <td className="p-2.5">
                              <label className="sr-only" htmlFor={inputId}>
                                Valor de prueba para {parameter.name}
                              </label>
                              <input
                                id={inputId}
                                type="text"
                                value={parameterValues[parameter.name] ?? ""}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  setParameterValues((current) => ({
                                    ...current,
                                    [parameter.name]: value,
                                  }));
                                }}
                                className="min-h-10 w-full min-w-36 rounded-lg border border-border bg-white px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {endpoint.requestBody && (
              <section aria-labelledby={fieldId + "-body"} className="flex flex-col gap-2">
                <h4
                  id={fieldId + "-body"}
                  className="text-xs font-bold uppercase tracking-wider text-foreground/80"
                >
                  {binaryBody ? "Archivo de imagen" : "Cuerpo de la solicitud (JSON)"}
                  {endpoint.requestBody.required && " · obligatorio"}
                </h4>
                {binaryBody ? <div className="flex flex-col gap-2 text-sm"><label htmlFor={fieldId + "-request-file"}>Imagen para {endpoint.method.toUpperCase()} {endpoint.path}</label><input id={fieldId + "-request-file"} type="file" aria-describedby={fieldId + "-file-hint"} accept={Object.keys(endpoint.requestBody.content ?? {}).join(",")} onChange={(event) => setRequestFile(event.currentTarget.files?.[0])} className="min-h-11 w-full min-w-0 rounded-lg border border-border p-2 text-xs" /><p id={fieldId + "-file-hint"} className="text-xs text-foreground/80">Se envía el archivo seleccionado. Para revisar fotos de documentos, usá solo imágenes ficticias en las pruebas.</p></div> : <>
                <label className="sr-only" htmlFor={fieldId + "-request-body"}>
                  Cuerpo de la solicitud en formato JSON para {endpoint.method.toUpperCase()}{" "}
                  {endpoint.path}
                </label>
                <textarea
                  id={fieldId + "-request-body"}
                  rows={5}
                  value={requestBody}
                  onChange={(event) => setRequestBody(event.target.value)}
                  className="rounded-xl border border-border bg-neutral-900 p-3 font-mono text-xs leading-relaxed text-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                </>}
              </section>
            )}

            <section aria-labelledby={fieldId + "-responses"} className="flex flex-col gap-2">
              <h4
                id={fieldId + "-responses"}
                className="text-xs font-bold uppercase tracking-wider text-foreground/80"
              >
                Respuestas
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(endpoint.responses).map(([status, response]) => (
                  <div
                    key={status}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-neutral-50/50 p-2.5 text-xs"
                  >
                    <span
                      className={[
                        "rounded-md px-2 py-0.5 font-mono font-bold",
                        status.startsWith("2")
                          ? "bg-emerald-100 text-emerald-800"
                          : status.startsWith("4")
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800",
                      ].join(" ")}
                    >
                      {status}
                    </span>
                    <span className="font-medium text-foreground/80">{response.description}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex flex-col gap-3 border-t border-border/70 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={executeRequest}
                  disabled={isTesting}
                  aria-busy={isTesting}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none active:scale-95 disabled:opacity-50"
                >
                  <Play className="size-3.5 fill-current" aria-hidden="true" />
                  <span>{isTesting ? "Ejecutando…" : "Probar endpoint en vivo"}</span>
                </button>

                <button
                  type="button"
                  onClick={copyCurlCommand}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-foreground/80 transition-colors hover:bg-neutral-50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                >
                  {copyFeedback === "copied" ? (
                    <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{copyFeedback === "copied" ? "Copiado" : "Copiar cURL"}</span>
                </button>
              </div>

              <p className="text-xs text-foreground/80">
                El comando incluye los parámetros, encabezados y cuerpo actuales. No incluye
                cookies de sesión; agregalas si el endpoint las requiere.
              </p>

              {copyFeedback && (
                <p role="status" aria-live="polite" className="text-sm font-medium text-foreground">
                  {copyMessage}
                </p>
              )}

              {testResult && (
                <div className="flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-neutral-900 p-3.5 font-mono text-xs text-neutral-100">
                  <div
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-700 pb-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-neutral-300">
                        {testResult.status === 0
                          ? "No se pudo completar la solicitud."
                          : "Estado HTTP:"}
                      </span>
                      {testResult.status > 0 && (
                        <span
                          className={
                            testResult.status < 300
                              ? "font-bold text-emerald-300"
                              : "font-bold text-rose-300"
                          }
                        >
                          {testResult.status}
                        </span>
                      )}
                    </div>
                    {testResult.durationMs > 0 && (
                      <span className="text-neutral-300">{testResult.durationMs} ms</span>
                    )}
                  </div>
                  <pre
                    aria-label="Respuesta del endpoint"
                    role="region"
                    tabIndex={0}
                    className="max-h-64 overflow-x-auto overflow-y-auto pt-1 text-xs leading-relaxed text-emerald-200"
                  >
                    {formattedResponse}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
