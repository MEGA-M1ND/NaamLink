import { NextResponse } from "next/server";
import { issuerKeyConfigured, issuerKeyReady } from "@/domain/issuer-keys";
import { sessionSecretReady } from "@/domain/demo-session";
import { activeDemoSessionCount } from "@/domain/session-store";

export async function GET() {
  const production = process.env.NODE_ENV === "production";
  const issuerSecret = issuerKeyConfigured();
  const issuerUsable = production ? await issuerKeyReady() : true;
  const sessionUsable = production ? sessionSecretReady() : true;
  const ready = !production || (issuerUsable && sessionUsable);
  return NextResponse.json({
    status: ready ? "ok" : "degraded",
    service: "naamlink-demo",
    dataClassification: "synthetic-only",
    signingKey: issuerSecret ? "deployment-secret" : "development-ephemeral",
    configurationValidation: production ? (ready ? "usable" : "invalid-or-missing") : "development",
    sessionIsolation: "signed-cookie + process-local isolated state",
    multiInstanceSafe: false,
    activeDemoSessions: activeDemoSessionCount()
  }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
