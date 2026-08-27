import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoSessionStore, DemoSessionStoreError, type SessionOperationalEvent } from "./session-store";
import type { DemoSessionConfig } from "./session-config";

const baseConfig: DemoSessionConfig = {
  maxActive: 4,
  idleTtlMs: 1_000,
  absoluteTtlMs: 10_000,
  cleanupIntervalMs: 100,
  creationLimit: 20,
  creationWindowMs: 1_000,
  creationBucketLimit: 20
};

describe("isolated demo session lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-27T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires an idle session and emits a redacted event", () => {
    const events: SessionOperationalEvent[] = [];
    const store = makeStore({}, events);
    store.initialize(undefined, "idle-session", "citizen", "192.0.2.1");
    vi.advanceTimersByTime(1_001);
    store.cleanupExpired();
    expect(store.has("idle-session")).toBe(false);
    expect(events).toContainEqual(expect.objectContaining({ event: "session.expired", reason: "idle_ttl", activeSessions: 0 }));
    expect(JSON.stringify(events)).not.toContain("idle-session");
    expect(JSON.stringify(events)).not.toContain("192.0.2.1");
  });

  it("enforces absolute expiry even when activity refreshes the idle timer", () => {
    const store = makeStore({ idleTtlMs: 5_000, absoluteTtlMs: 1_000 });
    store.initialize(undefined, "absolute-session", "citizen", "192.0.2.2");
    vi.advanceTimersByTime(600);
    store.get("absolute-session");
    vi.advanceTimersByTime(401);
    expect(() => store.get("absolute-session")).toThrowError(DemoSessionStoreError);
  });

  it("enforces capacity when every possible eviction candidate is active", async () => {
    const events: SessionOperationalEvent[] = [];
    const store = makeStore({ maxActive: 2 }, events);
    store.initialize(undefined, "active-a", "citizen", "192.0.2.3");
    store.initialize(undefined, "active-b", "citizen", "192.0.2.4");
    const first = deferred<void>();
    const second = deferred<void>();
    const operationA = store.withSession("active-a", () => first.promise);
    const operationB = store.withSession("active-b", () => second.promise);
    expect(() => store.initialize(undefined, "rejected", "citizen", "192.0.2.5")).toThrowError(/capacity/i);
    expect(store.count()).toBe(2);
    expect(events).toContainEqual(expect.objectContaining({ event: "session.creation_rejected", reason: "capacity" }));
    first.resolve();
    second.resolve();
    await Promise.all([operationA, operationB]);
  });

  it("evicts the least recently used inactive session at capacity", () => {
    const events: SessionOperationalEvent[] = [];
    const store = makeStore({ maxActive: 2 }, events);
    store.initialize(undefined, "older", "citizen", "192.0.2.6");
    vi.advanceTimersByTime(1);
    store.initialize(undefined, "newer", "citizen", "192.0.2.7");
    vi.advanceTimersByTime(1);
    store.get("older");
    vi.advanceTimersByTime(1);
    store.initialize(undefined, "replacement", "citizen", "192.0.2.8");
    expect(store.has("older")).toBe(true);
    expect(store.has("newer")).toBe(false);
    expect(store.has("replacement")).toBe(true);
    expect(events).toContainEqual(expect.objectContaining({ event: "session.evicted", reason: "capacity" }));
  });

  it("rejects excessive session creation for one IP without blocking another IP", () => {
    const events: SessionOperationalEvent[] = [];
    const store = makeStore({ creationLimit: 1 }, events);
    store.initialize(undefined, "first", "citizen", "198.51.100.10");
    expect(() => store.initialize("first", "unused", "officer", "198.51.100.10")).not.toThrow();
    expect(() => store.initialize(undefined, "second", "citizen", "198.51.100.10")).toThrowError(/too many/i);
    expect(() => store.initialize(undefined, "third", "citizen", "198.51.100.11")).not.toThrow();
    expect(events).toContainEqual(expect.objectContaining({ event: "session.creation_rejected", reason: "rate_limit" }));
  });

  it("keeps simultaneous visitors from changing each other's state or role", async () => {
    const store = makeStore();
    store.initialize(undefined, "session-a", "citizen", "203.0.113.1");
    store.initialize(undefined, "session-b", "citizen", "203.0.113.2");
    await store.withSession("session-a", (session) => session.service.dispatch("citizen", { action: "setDeclaration", accepted: true }));
    expect(store.get("session-a").service.getState().application.declarationAccepted).toBe(true);
    expect(store.get("session-b").service.getState().application.declarationAccepted).toBe(false);
    store.initialize("session-a", "unused", "officer", "203.0.113.1");
    expect(store.get("session-a").role).toBe("officer");
    expect(store.get("session-b").role).toBe("citizen");
  });

  it("periodically cleans expired sessions but never removes one during an active operation", async () => {
    const store = makeStore({ idleTtlMs: 500, absoluteTtlMs: 700, cleanupIntervalMs: 100 }, [], true);
    store.initialize(undefined, "in-flight", "citizen", "203.0.113.3");
    const operation = deferred<void>();
    const running = store.withSession("in-flight", () => operation.promise);
    vi.advanceTimersByTime(1_000);
    expect(store.has("in-flight")).toBe(true);
    operation.resolve();
    await running;
    vi.advanceTimersByTime(100);
    expect(store.has("in-flight")).toBe(false);
    store.dispose();
  });
});

function makeStore(overrides: Partial<DemoSessionConfig> = {}, events: SessionOperationalEvent[] = [], autoStart = false) {
  return new DemoSessionStore({ ...baseConfig, ...overrides }, { logger: (event) => events.push(event), autoStart });
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
