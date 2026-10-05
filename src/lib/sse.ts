/**
 * Server Sent Events framing.
 *
 * Pure string building, on purpose: the wire format for SSE is a handful of
 * `field: value` lines terminated by a blank line, and it is exactly the kind of
 * thing that is one missing newline away from working in a test and silently
 * dropping every message in production. Building it here means the rules are
 * pinned by unit tests instead of by trying it on a phone.
 *
 * Two rules drive the whole format. A value that contains a newline has to be
 * sent as several lines or it terminates the event early, and the terminator is
 * two newlines, not one.
 */

const NEWLINE = "\n";

/**
 * A comment. Ignored by the browser, so it wakes a proxy that is about to close an
 * idle connection without the client ever knowing anything happened.
 */
export function sseComment(text: string): string {
  return `: ${text}${NEWLINE}${NEWLINE}`;
}

type SseEventInput = {
  /** The payload, already serialised. A newline here would end the event. */
  data: string;
  /** Named event. The client listens by name instead of on `message`. */
  event?: string;
  /** Replayed to the client as `Last-Event-ID` when it reconnects. */
  id?: string;
  /** Milliseconds the client waits before reconnecting, in whole stream events. */
  retry?: number;
};

/** One complete event, terminator included. */
export function sseEvent(input: SseEventInput): string {
  const lines: string[] = [];

  if (input.retry !== undefined) {
    lines.push(`retry: ${input.retry}`);
  }

  if (input.id) {
    lines.push(`id: ${input.id}`);
  }

  if (input.event) {
    lines.push(`event: ${input.event}`);
  }

  for (const line of input.data.split(NEWLINE)) {
    lines.push(`data: ${line}`);
  }

  return `${lines.join(NEWLINE)}${NEWLINE}${NEWLINE}`;
}

/** Headers a stream needs to survive a proxy and never be cached. */
export const SSE_HEADERS: Record<string, string> = {
  "content-type": "text/event-stream; charset=utf-8",
  // `no-transform` matters: a compressing proxy that rewrites the body would
  // buffer it, and a buffered stream delivers nothing until the buffer fills.
  "cache-control": "no-cache, no-store, no-transform",
  connection: "keep-alive",
  // Tells nginx not to buffer, on the deployments that sit in front of this.
  "x-accel-buffering": "no",
};