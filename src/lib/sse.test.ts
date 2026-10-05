import { describe, expect, it } from "vitest";

import { SSE_HEADERS, sseComment, sseEvent } from "./sse";

/** Every event has to end with a blank line or the client never fires it. */
const TERMINATED = /\n\n$/;

describe("sseEvent", () => {
  it("terminates the event with a blank line", () => {
    expect(sseEvent({ data: "1" })).toBe("data: 1\n\n");
    expect(sseEvent({ data: "1" })).toMatch(TERMINATED);
  });

  it("carries the name and the id", () => {
    const wire = sseEvent({ event: "notice", id: "1757078400000.abc", data: "{}" });

    expect(wire).toBe("id: 1757078400000.abc\nevent: notice\ndata: {}\n\n");
  });

  it("does not care which order the fields arrive in, only that the parser sees them", () => {
    // The format does not prescribe an order, so the test pins ours rather than
    // pretending the specification does.
    for (const wire of [
      sseEvent({ event: "notice", data: "1" }),
      sseEvent({ data: "1", event: "notice" }),
    ]) {
      expect(wire).toContain("event: notice");
      expect(wire).toContain("data: 1");
      expect(wire.match(/\n\n/g)).toHaveLength(1);
    }
  });

  it("puts the retry before everything, which is where the parser reads it", () => {
    const wire = sseEvent({ retry: 5000, data: "1" });

    expect(wire.split("\n")[0]).toBe("retry: 5000");
  });

  it("splits a payload with a newline instead of ending the event early", () => {
    // One `data:` line holding a newline would terminate the event right there
    // and the rest of the payload would be parsed as fields.
    const wire = sseEvent({ data: "uno\ndos" });

    expect(wire).toBe("data: uno\ndata: dos\n\n");
    expect(wire.match(/\n\n/g)).toHaveLength(1);
  });

  it("sends an empty payload as one empty line rather than nothing", () => {
    expect(sseEvent({ data: "" })).toBe("data: \n\n");
  });

  it("leaves an id out when there is none, instead of sending an empty one", () => {
    // An empty `id:` resets the client's replay cursor, which would make the next
    // reconnect replay from nothing.
    expect(sseEvent({ data: "1" })).not.toContain("id:");
  });
});

describe("sseComment", () => {
  it("starts with a colon so no listener is called", () => {
    expect(sseComment("ping")).toBe(": ping\n\n");
  });

  it("is a heartbeat and carries nothing else", () => {
    expect(sseComment("ping")).not.toContain("data:");
  });
});

describe("SSE_HEADERS", () => {
  it("asks for the event stream content type", () => {
    expect(SSE_HEADERS["content-type"]).toContain("text/event-stream");
  });

  it("forbids transforming, or a compressing proxy buffers the whole stream", () => {
    expect(SSE_HEADERS["cache-control"]).toContain("no-transform");
    expect(SSE_HEADERS["cache-control"]).not.toContain("public");
  });
});