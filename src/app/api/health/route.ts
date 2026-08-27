import { NextResponse } from "next/server";
import { issuerKeyConfigured, issuerKeyReady } from "@/domain/issuer-keys";
import { sessionSecretReady } from "@/domain/demo-session";
import { activeDemoSessionCount, sessionStoreBackend } from "@/domain/session-store";
import { redisSessionConfigured } from "@/domain/redis-session-store";

export async function GET() {
  const production = process.env.NODE_ENV === "production";
  const issuerSecret = issuerKeyConfigured();
  const issuerUsable = production ? await issuerKeyReady() : true;
  const sessionUsable = production ? sessionSecretReady() : true;
  const backend = sessionStoreBackend();
  const backendUsable = backend === "memory" || redisSessionConfigured();
  const ready = !production || (issuerUsable && sessionUsable && backendUsable);
  return NextResponse.json({
    status: ready ? "ok" : "degraded",
    service: "naamlink-demo",
    dataClassification: "synthetic-only",
    signingKey: issuerSecret ? "deployment-secret" : "development-ephemeral",
    configurationValidation: production ? (ready ? "usable" : "invalid-or-missing") : "development",
    sessionIsolation: backend === "redis" ? "signed-cookie + shared Redis-isolated state" : "signed-cookie + process-local isolated state",
    multiInstanceSafe: backend === "redis" && backendUsable,
    activeDemoSessions: await activeDemoSessionCount()
  }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
