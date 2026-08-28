export interface DemoSessionConfig {
  maxActive: number;
  idleTtlMs: number;
  absoluteTtlMs: number;
  cleanupIntervalMs: number;
  creationLimit: number;
  creationWindowMs: number;
  creationBucketLimit: number;
}

const SECOND = 1_000;

export function loadDemoSessionConfig(env: Record<string, string | undefined> = process.env): DemoSessionConfig {
  const config = {
    maxActive: positiveInteger(env.NAAMLINK_SESSION_MAX_ACTIVE, 250, 10_000, "NAAMLINK_SESSION_MAX_ACTIVE"),
    idleTtlMs: positiveInteger(env.NAAMLINK_SESSION_IDLE_TTL_SECONDS, 30 * 60, 7 * 24 * 60 * 60, "NAAMLINK_SESSION_IDLE_TTL_SECONDS") * SECOND,
    absoluteTtlMs: positiveInteger(env.NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS, 4 * 60 * 60, 7 * 24 * 60 * 60, "NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS") * SECOND,
    cleanupIntervalMs: positiveInteger(env.NAAMLINK_SESSION_CLEANUP_INTERVAL_SECONDS, 60, 24 * 60 * 60, "NAAMLINK_SESSION_CLEANUP_INTERVAL_SECONDS") * SECOND,
    creationLimit: positiveInteger(env.NAAMLINK_SESSION_CREATION_LIMIT, 60, 10_000, "NAAMLINK_SESSION_CREATION_LIMIT"),
    creationWindowMs: positiveInteger(env.NAAMLINK_SESSION_CREATION_WINDOW_SECONDS, 60, 24 * 60 * 60, "NAAMLINK_SESSION_CREATION_WINDOW_SECONDS") * SECOND,
    creationBucketLimit: positiveInteger(env.NAAMLINK_SESSION_CREATION_BUCKET_LIMIT, 1_000, 100_000, "NAAMLINK_SESSION_CREATION_BUCKET_LIMIT")
  };
  if (config.idleTtlMs > config.absoluteTtlMs) throw new Error("NAAMLINK_SESSION_IDLE_TTL_SECONDS cannot exceed NAAMLINK_SESSION_ABSOLUTE_TTL_SECONDS");
  return config;
}

function positiveInteger(value: string | undefined, fallback: number, maximum: number, name: string) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be a positive integer`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) throw new Error(`${name} must be between 1 and ${maximum}`);
  return parsed;
}

export const DEMO_SESSION_CONFIG = loadDemoSessionConfig();
