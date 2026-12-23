import { Skeleton } from "@/components/ui/Skeleton";

/** Mirrors the homepage layout while its listing data is loading. */
export function ListingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando avisos"
      className="flex flex-col gap-6"
      role="status"
    >
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-8 w-3/4 rounded-md sm:h-9 sm:w-2/3" />
          <Skeleton className="h-5 w-2/3 rounded-md sm:w-1/2" />
        </div>

        <section className="w-full overflow-hidden rounded-2xl border border-border bg-white p-4 shadow-card">
          <div className="mb-2 flex items-center justify-between">
            <Skeleton className="h-5 w-28 rounded-md" />
            <div className="flex gap-1">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="size-8 rounded-full" />
            </div>
          </div>
          <div className="relative flex h-64 w-full items-center justify-center overflow-hidden py-2 sm:h-72 md:h-80">
            <Skeleton className="aspect-4/3 min-h-48 w-3/4 max-w-xs rounded-2xl shadow-card sm:min-h-56 sm:w-2/3 sm:max-w-sm md:min-h-64" />
          </div>
          <div className="flex justify-center gap-1.5 pt-1">
            <Skeleton className="size-1.5 rounded-full" />
            <Skeleton className="size-1.5 rounded-full" />
            <Skeleton className="size-1.5 rounded-full" />
          </div>
        </section>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-border/50 p-1">
          <Skeleton className="h-9 rounded-full" />
          <Skeleton className="h-9 rounded-full" />
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-white p-3.5 shadow-card">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5 rounded" />
            <Skeleton className="h-3 w-4/5 rounded" />
          </div>
          <Skeleton className="size-5 rounded" />
        </div>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-card border border-border" />
        <Skeleton className="h-4 w-20 rounded" />
      </div>

      <ul aria-hidden="true" className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {Array.from({ length: 9 }, (_, index) => (
          <li
            key={index}
            className="relative aspect-3/4 min-h-36 overflow-hidden rounded-lg bg-border sm:rounded-card"
          >
            <Skeleton className="absolute inset-0" />
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-foreground/20 px-2 pb-2 pt-8 sm:px-3 sm:pb-3 sm:pt-14">
              <Skeleton className="h-3 w-4/5 rounded sm:h-4" />
              <Skeleton className="h-2 w-2/5 rounded sm:h-3" />
            </div>
            <Skeleton className="absolute left-1.5 top-1.5 h-4 w-12 rounded-full sm:left-2 sm:top-2 sm:h-5 sm:w-16" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Placeholder for the publish confirmation. */
export function PublishedSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando confirmación"
      className="flex flex-col gap-6 py-4"
      role="status"
    >
      <Skeleton className="size-11 rounded-full" />
      <Skeleton className="h-10 w-2/3 rounded-md" />
      <Skeleton className="h-32 rounded-card" />
    </div>
  );
}
