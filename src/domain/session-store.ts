import { DemoService } from "./service";
import { holderBindingFor } from "./demo-session";
import { FixedWindowRateLimiter } from "./rate-limit";
import { DEMO_SESSION_CONFIG, type DemoSessionConfig } from "./session-config";
import type { Role } from "./types";

export interface DemoSessionEntry {
  service: DemoService;
  role: Role;
  createdAt: number;
  lastAccess: number;
  activeOperations: number;
}

export type SessionOperationalEvent = {
  event: "session.expired" | "session.evicted" | "session.creation_rejected";
  reason: "idle_ttl" | "absolute_ttl" | "capacity" | "rate_limit";
  activeSessions: number;
  timestamp: string;
};

type SessionOperationalLogger = (event: SessionOperationalEvent) => void;

export class DemoSessionStoreError extends Error {
  constructor(
    readonly code: "not_found" | "capacity" | "rate_limited",
    message: string
  ) {
    super(message);
    this.name = "DemoSessionStoreError";
  }
}

interface StoreOptions {
  now?: () => number;
  logger?: SessionOperationalLogger;
  createService?: (sessionId: string) => DemoService;
  autoStart?: boolean;
}

export class DemoSessionStore {
  private readonly sessions = new Map<string, DemoSessionEntry>();
  private readonly creationLimiter: FixedWindowRateLimiter;
  private readonly now: () => number;
  private readonly logger: SessionOperationalLogger;
  private readonly createService: (sessionId: string) => DemoService;
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(
    readonly config: DemoSessionConfig = DEMO_SESSION_CONFIG,
    options: StoreOptions = {}
  ) {
    this.now = options.now ?? Date.now;
    this.logger = options.logger ?? logOperationalEvent;
    this.createService = options.createService ?? ((sessionId) => new DemoService({ holderBinding: holderBindingFor(sessionId) }));
    this.creationLimiter = new FixedWindowRateLimiter(config.creationLimit, config.creationWindowMs, config.creationBucketLimit);
    if (options.autoStart) this.startPeriodicCleanup();
  }

  initialize(existingSessionId: string | undefined, newSessionId: string, role: Role, creationKey: string) {
    const now = this.now();
    this.cleanupExpired(now);
    if (existingSessionId) {
      const existing = this.sessions.get(existingSessionId);
      if (existing) {
        existing.role = role;
        existing.lastAccess = now;
        return { entry: existing, sessionId: existingSessionId, created: false };
      }
    }
    const entry = this.create(newSessionId, role, creationKey, now);
    return { entry, sessionId: newSessionId, created: true };
  }

  get(sessionId: string) {
    const now = this.now();
    this.cleanupExpired(now);
    const entry = this.sessions.get(sessionId);
    if (!entry) throw new DemoSessionStoreError("not_found", "The demo session expired or is unavailable; initialize a new session");
    entry.lastAccess = now;
    return entry;
  }

  async withSession<T>(sessionId: string, operation: (entry: DemoSessionEntry) => T | Promise<T>): Promise<T> {
    const entry = this.get(sessionId);
    entry.activeOperations += 1;
    try {
      return await operation(entry);
    } finally {
      entry.activeOperations -= 1;
      entry.lastAccess = this.now();
    }
  }

  cleanupExpired(now = this.now()) {
    for (const [sessionId, entry] of this.sessions) {
      if (entry.activeOperations > 0) continue;
      const reason = this.expiryReason(entry, now);
      if (!reason) continue;
      this.sessions.delete(sessionId);
      this.emit("session.expired", reason, now);
    }
  }

  startPeriodicCleanup() {
    if (this.cleanupTimer) return;
    this.cleanupTimer = setInterval(() => this.cleanupExpired(), this.config.cleanupIntervalMs);
    this.cleanupTimer.unref?.();
  }

  dispose() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    this.cleanupTimer = undefined;
  }

  count() {
    this.cleanupExpired();
    return this.sessions.size;
  }

  has(sessionId: string) {
    this.cleanupExpired();
    return this.sessions.has(sessionId);
  }

  private create(sessionId: string, role: Role, creationKey: string, now: number) {
    if (this.creationLimiter.isLimited(creationKey, now)) {
      this.emit("session.creation_rejected", "rate_limit", now);
      throw new DemoSessionStoreError("rate_limited", "Too many new demo sessions. Try again shortly.");
    }
    if (this.sessions.size >= this.config.maxActive && !this.evictLeastRecentlyUsed(now)) {
      this.emit("session.creation_rejected", "capacity", now);
      throw new DemoSessionStoreError("capacity", "The isolated demo is at capacity. Try again shortly.");
    }
    const entry: DemoSessionEntry = {
      service: this.createService(sessionId),
      role,
      createdAt: now,
      lastAccess: now,
      activeOperations: 0
    };
    this.sessions.set(sessionId, entry);
    return entry;
  }

  private evictLeastRecentlyUsed(now: number) {
    let candidate: [string, DemoSessionEntry] | undefined;
    for (const item of this.sessions) {
      if (item[1].activeOperations > 0) continue;
      if (!candidate || item[1].lastAccess < candidate[1].lastAccess) candidate = item;
    }
    if (!candidate) return false;
    this.sessions.delete(candidate[0]);
    this.emit("session.evicted", "capacity", now);
    return true;
  }

  private expiryReason(entry: DemoSessionEntry, now: number): "idle_ttl" | "absolute_ttl" | undefined {
    if (now - entry.createdAt >= this.config.absoluteTtlMs) return "absolute_ttl";
    if (now - entry.lastAccess >= this.config.idleTtlMs) return "idle_ttl";
    return undefined;
  }

  private emit(event: SessionOperationalEvent["event"], reason: SessionOperationalEvent["reason"], now: number) {
    this.logger({ event, reason, activeSessions: this.sessions.size, timestamp: new Date(now).toISOString() });
  }
}

function logOperationalEvent(event: SessionOperationalEvent) {
  console.info("naamlink.session", event);
}

const globalForSessions = globalThis as unknown as { naamLinkDemoSessionStore?: DemoSessionStore };
const store = globalForSessions.naamLinkDemoSessionStore ?? new DemoSessionStore(DEMO_SESSION_CONFIG, { autoStart: process.env.NODE_ENV !== "test" });
globalForSessions.naamLinkDemoSessionStore = store;

export async function initializeDemoSession(existingSessionId: string | undefined, newSessionId: string, role: Role, creationKey: string) {
  if (sessionStoreBackend() === "redis") {
    const { getRedisDemoSessionStore } = await import("./redis-session-store");
    return getRedisDemoSessionStore().initialize(existingSessionId, newSessionId, role, creationKey);
  }
  return store.initialize(existingSessionId, newSessionId, role, creationKey);
}

export function getDemoSession(sessionId: string) {
  return store.get(sessionId);
}

export async function withDemoSession<T>(sessionId: string, operation: (entry: DemoSessionEntry) => T | Promise<T>) {
  if (sessionStoreBackend() === "redis") {
    const { getRedisDemoSessionStore } = await import("./redis-session-store");
    return getRedisDemoSessionStore().withSession(sessionId, operation);
  }
  return store.withSession(sessionId, operation);
}

export async function activeDemoSessionCount() {
  if (sessionStoreBackend() === "redis") {
    const { getRedisDemoSessionStore } = await import("./redis-session-store");
    return getRedisDemoSessionStore().count();
  }
  return store.count();
}

export function sessionStoreBackend() {
  if (process.env.NAAMLINK_SESSION_STORE === "redis") return "redis" as const;
  return "memory" as const;
}

export const DEMO_SESSION_LIMIT = DEMO_SESSION_CONFIG.maxActive;
