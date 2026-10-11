import { revalidateTag } from "next/cache";

import { enforce, getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/problem";
import { sseComment, sseEvent, SSE_HEADERS } from "@/lib/sse";
import {
  cursorFromNow,
  describeListingChangeBatch,
  parseCursor,
  runListingChangesSince,
  type NoticeCursor,
} from "@/services/notice-stream";
import { parseStreamQuery } from "@/validations/stream";
import { LISTINGS_TAG } from "@/services/listing-queries";

/** Nothing here may be cached, and it must run per request. */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * How often the database is asked whether anything new arrived.
 *
 * Three seconds is a compromise. The poll is one indexed range read answered by
 * `listings_status_createdAt_idx`, so it is cheap, but it is per connection and
 * it is not free. Under a second starts to be silly for a site where people
 * publish a handful of avisos a day; over about five and the pill feels broken.
 */
const POLL_MS = 3_000;

/**
 * A comment every this many milliseconds with nothing to say.
 *
 * Idle connections get closed by proxies and load balancers with no warning to
 * the application, and the symptom is a live list that quietly stops updating. A
 * comment is invisible to the client, so this costs nothing but keeps the pipe
 * warm and makes a dropped connection show up in the logs.
 */
const HEARTBEAT_MS = 10_000;

/**
 * The stream closes itself after this long, on purpose.
 *
 * This runs on serverless, where a function has a maximum life and gets killed at
 * it. A stream that lives until the platform kills it produces an error the
 * browser cannot distinguish from a network fault. Closing on our own terms is a
 * clean end of stream, `EventSource` reconnects on its own, and it sends back
 * `Last-Event-ID` so nothing published in between is missed. A visitor reopens
 * every twenty five seconds and never notices.
 */
const MAX_LIFETIME_MS = 25_000;

/** What the client is told to wait before reconnecting, in milliseconds. */
const RECONNECT_MS = 5_000;

const LISTING_CHANGE_EVENT = "listing-change";
const CURSOR_RETENTION_MS = 24 * 60 * 60 * 1000;

const encoder = new TextEncoder();

/**
 * Streams one private-free signal whenever the visible listing data may change.
 */
export async function GET(request: Request): Promise<Response> {
  const ip = getClientIp(request.headers);
  const limit = await enforce("stream", rateLimitKey.stream(ip));

  if (!limit.ok) {
    // 429, and the browser gives up on this connection for good. That is the
    // correct outcome for abuse: one visitor loses their live updates and the
    // site keeps serving. The alternative, a stream that stays open and silent,
    // would need the client to poll a second endpoint to learn it was throttled.
    return problemResponse({
      status: 429,
      title: "Demasiadas conexiones",
      detail: "Cerrá la pestaña y volvé a abrirla en un momento.",
    });
  }

  const { type } = parseStreamQuery(request.url);

  // Where to start. Absent means "from now": a first connection must not replay
  // the whole table to a visitor who just arrived.
  const lastEventId = request.headers.get("last-event-id");
  const parsedStart = parseCursor(lastEventId);
  const staleCursor = Boolean(
    parsedStart && Date.now() - parsedStart.createdAt.getTime() > CURSOR_RETENTION_MS,
  );
  const start = staleCursor ? cursorFromNow() : parsedStart ?? cursorFromNow();

  let cursor: NoticeCursor = start;
  const openedAt = Date.now();

  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        if (!cancelled) controller.enqueue(encoder.encode(chunk));
      };

      send(sseEvent({ retry: RECONNECT_MS, data: "ready" }));

      if (staleCursor) {
        const cursorId = `${start.createdAt.getTime()}.${start.id}`;
        send(
          sseEvent({
            event: LISTING_CHANGE_EVENT,
            id: cursorId,
            data: "{}",
          }),
        );
      }

      let lastBeat = Date.now();

      while (!cancelled && Date.now() - openedAt < MAX_LIFETIME_MS) {
        const rows = await runListingChangesSince(cursor, type);
        if (cancelled) return;
        const batch = describeListingChangeBatch(rows);

        if (batch) {
          if (rows.some((row) => row.kind === "EXPIRED")) {
            revalidateTag(LISTINGS_TAG, { expire: 0 });
          }
          cursor = parseCursor(batch.cursor) ?? cursor;
          send(
            sseEvent({
              event: LISTING_CHANGE_EVENT,
              id: batch.cursor,
              data: "{}",
            }),
          );
        }

        if (Date.now() - lastBeat >= HEARTBEAT_MS) {
          lastBeat = Date.now();
          send(sseComment("ping"));
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }

      if (cancelled) return;
      send(sseComment("bye"));
      controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
