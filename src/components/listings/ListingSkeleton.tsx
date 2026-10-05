/** Placeholder shown while a listing query resolves inside its Suspense boundary. */
export function ListingSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-3">
        <div className="h-12 w-3/4 animate-pulse rounded-md bg-borde/60" />
        <div className="h-6 w-1/2 animate-pulse rounded-md bg-borde/40" />
      </div>
      <div className="h-16 animate-pulse rounded-card bg-borde/40" />
      <ul className="grid grid-cols-1 gap-4">
        {Array.from({ length: 6 }, (_, index) => (
          <li
            key={index}
            className="flex flex-col gap-3 rounded-card border border-borde bg-white p-4"
          >
            <div className="aspect-4/3 animate-pulse rounded-lg bg-borde/50" />
            <div className="h-5 w-3/4 animate-pulse rounded bg-borde/50" />
            <div className="h-4 w-full animate-pulse rounded bg-borde/30" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Placeholder for the publish confirmation. */
export function PublishedSkeleton() {
  return (
    <div className="flex flex-col gap-6 py-4" aria-busy="true">
      <div className="size-11 animate-pulse rounded-full bg-borde/50" />
      <div className="h-10 w-2/3 animate-pulse rounded-md bg-borde/60" />
      <div className="h-32 animate-pulse rounded-card bg-borde/40" />
    </div>
  );
}

/** Placeholder for the detail page. */
export function PostSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="h-8 w-1/3 animate-pulse rounded bg-borde/50" />
      <div className="h-12 w-2/3 animate-pulse rounded bg-borde/60" />
      <div className="aspect-3/2 animate-pulse rounded-card bg-borde/40" />
    </div>
  );
}
