"use client";

import { useMemo, useState } from "react";
import { ArrowDownToLine, Search } from "lucide-react";
import { openApiSpec } from "@/lib/openapi";
import { ApiEndpointCard } from "@/components/docs/ApiEndpointCard";
import {
  apiEndpoints,
  apiTags,
  filterApiEndpoints,
} from "@/components/docs/api-docs-model";

export function ApiDocsClient() {
  const [selectedTag, setSelectedTag] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEndpoints = useMemo(
    () => filterApiEndpoints(apiEndpoints, selectedTag, searchQuery),
    [selectedTag, searchQuery],
  );

  return (
    <div className="relative left-1/2 min-h-screen w-screen -translate-x-1/2 bg-background pb-16 text-foreground">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="grid gap-6 rounded-3xl border border-border bg-white p-5 shadow-card sm:p-8 lg:grid-cols-3 lg:items-center">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-found-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-found">
                API REST
              </span>
              <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-foreground/80">
                OpenAPI {openApiSpec.openapi}
              </span>
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Explorador de la API
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/80 sm:text-base">
                {openApiSpec.info.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-xl bg-background px-3 py-2 text-sm font-semibold text-foreground">
                Versión {openApiSpec.info.version}
              </span>
              <a
                href="/api/openapi"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" />
                <span>Abrir OpenAPI JSON</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-2xl font-bold tracking-tight text-foreground">{apiEndpoints.length}</p>
              <p className="mt-1 text-sm font-medium text-foreground/80">Operaciones documentadas</p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-4">
              <p className="text-2xl font-bold tracking-tight text-foreground">{apiTags.length}</p>
              <p className="mt-1 text-sm font-medium text-foreground/80">Categorías</p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="docs-endpoints-heading"
          className="rounded-3xl border border-border bg-white p-4 shadow-card sm:p-5"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h2
                  id="docs-endpoints-heading"
                  className="text-lg font-bold tracking-tight text-foreground"
                >
                  Explorar endpoints
                </h2>
                <p className="mt-1 text-sm text-foreground/80">
                  Buscá por ruta, método, operación o descripción.
                </p>
              </div>
              <span
                className="self-start rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground/80 sm:self-auto"
                aria-live="polite"
              >
                {filteredEndpoints.length} de {apiEndpoints.length}
              </span>
            </div>

            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground/80"
                aria-hidden="true"
              />
              <label className="sr-only" htmlFor="docs-search">
                Buscar endpoints por ruta, método, operación o descripción
              </label>
              <input
                id="docs-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Ejemplo: /api/posts, ubicación, GET"
                className="min-h-11 w-full rounded-xl border border-border bg-background/50 pl-10 pr-3.5 text-sm text-foreground transition-colors focus:border-primary focus:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground/80">
                Categorías
              </p>
              <div
                className="flex flex-wrap items-center gap-2 pb-1"
                role="group"
                aria-label="Filtrar por categoría"
              >
                <button
                  type="button"
                  aria-pressed={selectedTag === "ALL"}
                  onClick={() => setSelectedTag("ALL")}
                  className={[
                    "min-h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none",
                    selectedTag === "ALL"
                      ? "bg-primary text-white"
                      : "border border-border bg-white text-foreground/80 hover:bg-background",
                  ].join(" ")}
                >
                  Todas ({apiEndpoints.length})
                </button>
                {apiTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selectedTag === tag}
                    onClick={() => setSelectedTag(tag)}
                    className={[
                      "min-h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none",
                      selectedTag === tag
                        ? "bg-primary text-white"
                        : "border border-border bg-white text-foreground/80 hover:bg-background",
                    ].join(" ")}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-label="Endpoints de la API"
          className="flex flex-col gap-3"
        >
          {filteredEndpoints.length === 0 ? (
            <p
              role="status"
              className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-foreground/80"
            >
              No se encontraron endpoints que coincidan con la búsqueda.
            </p>
          ) : (
            filteredEndpoints.map((endpoint) => (
              <ApiEndpointCard
                key={endpoint.method + ":" + endpoint.path}
                endpoint={endpoint}
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}
