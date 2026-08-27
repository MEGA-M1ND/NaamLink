import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { exportJWK, generateKeyPair } from "jose";

const pair = await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true });
const privateJwk = await exportJWK(pair.privateKey);
const publicJwk = await exportJWK(pair.publicKey);
const child = spawn(process.execPath, [".next/standalone/server.js"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: "localhost",
    PORT: "3100",
    NAAMLINK_ISSUER_PRIVATE_JWK: JSON.stringify(privateJwk),
    NAAMLINK_ISSUER_PUBLIC_JWK: JSON.stringify(publicJwk),
    NAAMLINK_SESSION_SECRET: randomBytes(32).toString("base64url")
  },
  stdio: "inherit"
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code) => process.exit(code ?? 1));
