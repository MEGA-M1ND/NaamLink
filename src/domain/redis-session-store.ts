import { createHash, randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import { holderBindingFor } from "./demo-session";
import { DemoSessionStoreError, type DemoSessionEntry, type SessionOperationalEvent } from "./session-store";
import { DEMO_SESSION_CONFIG, type DemoSessionConfig } from "./session-config";
import { DemoService, type DemoServiceSnapshot } from "./service";
import type { Role } from "./types";

const PREFIX = "naamlink:demo:v1";
const LRU_KEY = `${PREFIX}:sessions:lru`;
const LOCK_TTL_MS = 30_000;
const LOCK_ATTEMPTS = 200;

interface RedisSessionRecord {
  snapshot: DemoServiceSnapshot;
  role: Role;
  createdAt: number;
  lastAccess: number;
}

type RedisClient = Pick<Redis, "del" | "eval" | "exists" | "get" | "multi" | "set" | "zcard" | "zrange" | "zrem">;

export class RedisDemoSessionStore {
  constructor(
    private readonly redis: RedisClient,
    readonly config: DemoSessionConfig = DEMO_SESSION_CONFIG,
    private readonly now: () => number = Date.now,
    private readonly logger: (event: SessionOperationalEvent) => void = logOperationalEvent
  ) {}

  async initialize(existingSessionId: string | undefined, newSessionId: string, role: Role, creationKey: string) {
    if (existingSessionId) {
      const existing = await this.withLock(lockKey(existingSessionId), async () => {
        const record = await this.read(existingSessionId);
        if (!record) return undefined;
        record.role = role;
        record.lastAccess = this.now();
        await this.write(existingSessionId, record);
        return record;
      });
      if (existing) return { entry: this.entry(existingSessionId, existing), sessionId: existingSessionId, created: false };
    }

    const now = this.now();
    const service = new DemoService({ holderBinding: holderBindingFor(newSessionId) });
    const record: RedisSessionRecord = { snapshot: service.snapshot(), role, createdAt: now, lastAccess: now };
    const outcome = await this.createAtomic(newSessionId, record, creationKey, now);
    if (outcome === "rate_limit") {
      this.emit("session.creation_rejected", "rate_limit", now);
      throw new DemoSessionStoreError("rate_limited", "Too many new demo sessions. Try again shortly.");
    }
    if (outcome === "capacity") {
      this.emit("session.creation_rejected", "capacity", now);
      throw new DemoSessionStoreError("capacity", "The isolated demo is at capacity. Try again shortly.");
    }
    if (outcome === "evicted") this.emit("session.evicted", "capacity", now);
    return { entry: this.entry(newSessionId, record), sessionId: newSessionId, created: true };
  }

  async withSession<T>(sessionId: string, operation: (entry: DemoSessionEntry) => T | Promise<T>): Promise<T> {
    return this.withLock(lockKey(sessionId), async () => {
      const record = await this.read(sessionId);
      if (!record) throw new DemoSessionStoreError("not_found", "The demo session expired or is unavailable; initialize a new session");
      const entry = this.entry(sessionId, record);
      entry.activeOperations = 1;
      try {
        return await operation(entry);
      } finally {
        const now = this.now();
        record.snapshot = entry.service.snapshot();
        record.role = entry.role;
        record.lastAccess = now;
        if (now - record.createdAt >= this.config.absoluteTtlMs) {
          await this.remove(sessionId);
          this.emit("session.expired", "absolute_ttl", now);
        } else {
          await this.write(sessionId, record);
        }
      }
    });
  }

  async count() {
    await this.removeStaleLruMembers();
    return this.redis.zcard(LRU_KEY);
  }

  private entry(sessionId: string, record: RedisSessionRecord): DemoSessionEntry {
    return {
      service: new DemoService({
        holderBinding: holderBindingFor(sessionId),
        initialState: record.snapshot.state,
        consumedNonces: record.snapshot.consumedNonces,
        appendSeedAudit: false
      }),
      role: record.role,
      createdAt: record.createdAt,
      lastAccess: record.lastAccess,
      activeOperations: 0
    };
  }

  private async read(sessionId: string) {
    const record = await this.redis.get<RedisSessionRecord>(sessionKey(sessionId));
    if (!record) {
      await this.redis.zrem(LRU_KEY, sessionId);
      return undefined;
    }
    const now = this.now();
    const reason = now - record.createdAt >= this.config.absoluteTtlMs ? "absolute_ttl" : now - record.lastAccess >= this.config.idleTtlMs ? "idle_ttl" : undefined;
    if (!reason) return record;
    await this.remove(sessionId);
    this.emit("session.expired", reason, now);
    return undefined;
  }

  private async write(sessionId: string, record: RedisSessionRecord) {
    const absoluteRemaining = record.createdAt + this.config.absoluteTtlMs - this.now();
    const ttl = Math.max(1, Math.min(this.config.idleTtlMs, absoluteRemaining));
    await this.redis.multi()
      .set(sessionKey(sessionId), record, { px: ttl })
      .zadd(LRU_KEY, { score: record.lastAccess, member: sessionId })
      .exec();
  }

  private async remove(sessionId: string) {
    await this.redis.multi().del(sessionKey(sessionId)).zrem(LRU_KEY, sessionId).exec();
  }

  private async createAtomic(sessionId: string, record: RedisSessionRecord, creationKey: string, now: number) {
    const digest = createHash("sha256").update(creationKey).digest("hex").slice(0, 24);
    const rateKey = `${PREFIX}:rate:create:${digest}:${Math.floor(now / this.config.creationWindowMs)}`;
    const ttl = Math.min(this.config.idleTtlMs, this.config.absoluteTtlMs);
    const script = `
      local attempts = redis.call('INCR', KEYS[3])
      if attempts == 1 then redis.call('PEXPIRE', KEYS[3], ARGV[5]) end
      if attempts > tonumber(ARGV[4]) then return {0, 'rate_limit'} end
      local evicted = 0
      while redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[3]) do
        local oldest = redis.call('ZRANGE', KEYS[2], 0, 0)[1]
        if not oldest then break end
        local candidateKey = ARGV[6] .. oldest
        if redis.call('EXISTS', candidateKey) == 0 then
          redis.call('ZREM', KEYS[2], oldest)
        elseif redis.call('EXISTS', ARGV[7] .. oldest) == 1 then
          return {0, 'capacity'}
        else
          redis.call('DEL', candidateKey)
          redis.call('ZREM', KEYS[2], oldest)
          evicted = 1
        end
      end
      redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
      redis.call('ZADD', KEYS[2], ARGV[8], ARGV[9])
      return {1, evicted}
    `;
    const result = await this.redis.eval(script, [sessionKey(sessionId), LRU_KEY, rateKey], [
      JSON.stringify(record), String(ttl), String(this.config.maxActive), String(this.config.creationLimit),
      String(this.config.creationWindowMs), `${PREFIX}:session:`, `${PREFIX}:lock:session:`, String(now), sessionId
    ]) as [number, number | string];
    if (Number(result[0]) !== 1) return String(result[1]) as "rate_limit" | "capacity";
    return Number(result[1]) === 1 ? "evicted" : "created";
  }

  private async removeStaleLruMembers() {
    const candidates = await this.redis.zrange<string[]>(LRU_KEY, 0, -1);
    for (const sessionId of candidates) {
      if (!await this.redis.exists(sessionKey(sessionId))) await this.redis.zrem(LRU_KEY, sessionId);
    }
  }

  private async withLock<T>(key: string, operation: () => Promise<T>) {
    const token = await this.acquireLock(key, LOCK_ATTEMPTS);
    if (!token) throw new DemoSessionStoreError("capacity", "The isolated demo is busy. Try again shortly.");
    try {
      return await operation();
    } finally {
      await this.releaseLock(key, token);
    }
  }

  private async acquireLock(key: string, attempts: number) {
    const token = randomUUID();
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (await this.redis.set(key, token, { nx: true, px: LOCK_TTL_MS })) return token;
      if (attempt + 1 < attempts) await delay(25 + Math.floor(Math.random() * 25));
    }
    return undefined;
  }

  private async releaseLock(key: string, token: string) {
    await this.redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
      [key],
      [token]
    );
  }

  private emit(event: SessionOperationalEvent["event"], reason: SessionOperationalEvent["reason"], now: number) {
    void this.count().then((activeSessions) => this.logger({ event, reason, activeSessions, timestamp: new Date(now).toISOString() }));
  }
}

let redisStore: RedisDemoSessionStore | undefined;

export function redisSessionConfigured() {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

export function getRedisDemoSessionStore() {
  if (!redisSessionConfigured()) throw new Error("Redis session storage is not configured");
  redisStore ??= new RedisDemoSessionStore(new Redis({
    url: process.env.KV_REST_API_URL!,
    token: process.env.KV_REST_API_TOKEN!,
    enableTelemetry: false
  }));
  return redisStore;
}

function sessionKey(sessionId: string) { return `${PREFIX}:session:${sessionId}`; }
function lockKey(sessionId: string) { return `${PREFIX}:lock:session:${sessionId}`; }
function delay(milliseconds: number) { return new Promise((resolve) => setTimeout(resolve, milliseconds)); }
function logOperationalEvent(event: SessionOperationalEvent) { console.info("naamlink.session", event); }
