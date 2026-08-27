import { randomBytes } from "node:crypto";
import { exportJWK, generateKeyPair } from "jose";

const pair = await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true });
const privateJwk = await exportJWK(pair.privateKey);
const publicJwk = await exportJWK(pair.publicKey);

console.log("Create runtime deployment secrets from these values. Do not commit or log them after setup:\n");
console.log(`NAAMLINK_ISSUER_PRIVATE_JWK=${JSON.stringify(privateJwk)}`);
console.log(`NAAMLINK_ISSUER_PUBLIC_JWK=${JSON.stringify(publicJwk)}`);
console.log(`NAAMLINK_SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
