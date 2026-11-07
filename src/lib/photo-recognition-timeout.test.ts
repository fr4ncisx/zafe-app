import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ started: false }));

vi.mock("node:worker_threads", () => ({
  Worker: class extends EventEmitter {
    stdout = { resume() {} };
    stderr = { resume() {} };
    constructor() { super(); state.started = true; }
    async terminate() { this.emit("exit", 1); return 1; }
  },
}));

import { recognizePhoto } from "./photo-recognition";

afterEach(() => { vi.useRealTimers(); state.started = false; });

describe("photo recognition lifecycle", () => {
  it("terminates a stalled recognition after thirty seconds", async () => {
    vi.useFakeTimers();
    const result = recognizePhoto(new Uint8Array([1]));
    const rejection = expect(result).rejects.toThrow("unavailable");
    await vi.waitFor(() => expect(state.started).toBe(true));
    await vi.advanceTimersByTimeAsync(30_000);
    await rejection;
  });

  it("cancels an in-flight worker when the request is aborted", async () => {
    const controller = new AbortController();
    const result = recognizePhoto(new Uint8Array([1]), controller.signal);
    const rejection = expect(result).rejects.toThrow("unavailable");
    await vi.waitFor(() => expect(state.started).toBe(true));
    controller.abort();
    await rejection;
  });
});
