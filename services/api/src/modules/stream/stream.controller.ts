import { Controller, Headers, type MessageEvent, Query, Sse } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { from, interval, map, merge, mergeMap, type Observable, takeUntil, timer } from "rxjs";

import { PrismaService } from "../../core/prisma.service";

@ApiTags("stream")
@Controller("api/stream")
export class StreamController {
  constructor(private readonly prisma: PrismaService) {}

  @Sse()
  @ApiOperation({ summary: "Server-Sent Events stream for real-time listing changes" })
  stream(
    @Query("type") type: string | undefined,
    @Headers("last-event-id") lastEventId: string | undefined,
  ): Observable<MessageEvent> {
    let since = lastEventId ? new Date(lastEventId) : new Date();
    if (Number.isNaN(since.getTime())) since = new Date();
    const stop$ = timer(25_000);

    const changes$ = interval(3_000).pipe(
      takeUntil(stop$),
      mergeMap(() =>
        from(
          this.prisma.listingChange.findMany({
            where: {
              occurredAt: { gt: since },
              ...(type === "LOST" || type === "FOUND" ? { listingType: type } : {}),
            },
            select: { id: true, kind: true, listingType: true, occurredAt: true },
            orderBy: { occurredAt: "asc" },
            take: 25,
          }),
        ),
      ),
      mergeMap((rows) => {
        if (rows.length === 0) return from([] as MessageEvent[]);
        since = rows[rows.length - 1].occurredAt;
        return from([
          {
            id: since.toISOString(),
            type: "listing-change",
            retry: 5000,
            data: { count: rows.length, kinds: rows.map((r) => r.kind) },
          } satisfies MessageEvent,
        ]);
      }),
    );

    const heartbeat$ = interval(10_000).pipe(
      takeUntil(stop$),
      map(() => ({ type: "ping", data: { ts: Date.now() } }) satisfies MessageEvent),
    );

    return merge(changes$, heartbeat$);
  }
}
