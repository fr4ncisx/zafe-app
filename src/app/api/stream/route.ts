import { enforce, getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/problem";
import { sseComment, sseEvent, SSE_HEADERS } from "@/lib/sse";
import {
  cursorFromNow,
  describeBatch,
  parseCursor,
  runNewNoticesSince,
  type NoticeCursor,
} from "@/services/notice-stream";
import { parseStreamQuery } from "@/validations/stream";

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

const NOTICES_EVENT = "notice";

const encoder = new TextEncoder();

/**
 * Watches for new avisos and tells the browser how many there are.
 *
 * The payload is a count and nothing else. The agreed behaviour is a pill that
 * says how many avisos are new and refreshes when it is pressed, not a card
 * appearing at the top of the list: inserting into a list a visitor is reading
 * moves the thing they are looking at, and a count they choose to act on does
 * not.
 *
 * What the count does not consider is the text search or the tag filters. A
 * visitor searching for something who sees "3 avisos nuevos" and finds none of
 * them is a worse experience than no pill, so the wording stays on what is
 * certain: avisos in this tab. Making it exact means the query grows the same
 * filters as the page, and then the endpoint is a second implementation of the
 * listing query that can disagree with it.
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
  const start = parseCursor(request.headers.get("last-event-id")) ?? cursorFromNow();

  let cursor: NoticeCursor = start;
  const openedAt = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));

      send(sseEvent({ retry: RECONNECT_MS, data: "ready" }));

      let lastBeat = Date.now();

      while (Date.now() - openedAt < MAX_LIFETIME_MS) {
        const rows = await runNewNoticesSince(cursor, type);
        const batch = describeBatch(rows);

        if (batch) {
          cursor = parseCursor(batch.cursor) ?? cursor;
          send(
            sseEvent({
              event: NOTICES_EVENT,
              id: batch.cursor,
              data: JSON.stringify({ count: batch.count }),
            }),
          );
        }

        if (Date.now() - lastBeat >= HEARTBEAT_MS) {
          lastBeat = Date.now();
          send(sseComment("ping"));
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }

      send(sseComment("bye"));
      controller.close();
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}