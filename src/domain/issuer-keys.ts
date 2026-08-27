import { exportJWK, generateKeyPair, importJWK, jwtVerify, SignJWT, type JWK } from "jose";

export interface IssuerKeyMaterial {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicJwk: JWK;
  source: "deployment_secret" | "development_ephemeral";
}

const globalForIssuerKeys = globalThis as unknown as { naamLinkIssuerKeyMaterial?: Promise<IssuerKeyMaterial> };

export function getIssuerKeyMaterial(): Promise<IssuerKeyMaterial> {
  globalForIssuerKeys.naamLinkIssuerKeyMaterial ??= loadIssuerKeyMaterial();
  return globalForIssuerKeys.naamLinkIssuerKeyMaterial;
}

export function issuerKeyConfigured() {
  return Boolean(process.env.NAAMLINK_ISSUER_PRIVATE_JWK);
}

export async function issuerKeyReady() {
  if (!issuerKeyConfigured()) return false;
  try {
    await getIssuerKeyMaterial();
    return true;
  } catch {
    return false;
  }
}

async function loadIssuerKeyMaterial(): Promise<IssuerKeyMaterial> {
  const configuredPrivate = process.env.NAAMLINK_ISSUER_PRIVATE_JWK;
  const configuredPublic = process.env.NAAMLINK_ISSUER_PUBLIC_JWK;

  if (!configuredPrivate) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("NaamLink signing is unavailable because the deployment issuer key is not configured.");
    }
    const pair = await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true });
    const publicJwk = await exportJWK(pair.publicKey);
    return {
      privateKey: pair.privateKey,
      publicKey: pair.publicKey,
      publicJwk: withPublicMetadata(publicJwk),
      source: "development_ephemeral"
    };
  }

  const privateJwk = parseJwk(configuredPrivate, "private");
  if (!privateJwk.d) throw new Error("The deployment issuer private JWK is missing private key material.");
  const publicJwk = configuredPublic ? parseJwk(configuredPublic, "public") : withoutPrivateMaterial(privateJwk);
  if (publicJwk.d) throw new Error("The trusted issuer public JWK must not contain private key material.");

  const privateKey = await importJWK(privateJwk, "EdDSA") as CryptoKey;
  const publicKey = await importJWK(publicJwk, "EdDSA") as CryptoKey;
  const probe = await new SignJWT({ probe: true })
    .setProtectedHeader({ alg: "EdDSA", kid: "naamlink-demo-ed25519-2026" })
    .setIssuer("NaamLink Demo Revenue Authority")
    .setExpirationTime("1 min")
    .sign(privateKey);
  await jwtVerify(probe, publicKey, { issuer: "NaamLink Demo Revenue Authority" });

  return { privateKey, publicKey, publicJwk: withPublicMetadata(publicJwk), source: "deployment_secret" };
}

function parseJwk(value: string, label: "private" | "public"): JWK {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || !("kty" in parsed) || !("crv" in parsed) || !("x" in parsed)) {
      throw new Error("missing required JWK fields");
    }
    const jwk = parsed as JWK;
    if (jwk.kty !== "OKP" || jwk.crv !== "Ed25519") throw new Error("expected an Ed25519 OKP key");
    return jwk;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid JSON";
    throw new Error(`The deployment issuer ${label} JWK is invalid: ${reason}`);
  }
}

function withoutPrivateMaterial(jwk: JWK): JWK {
  const publicFields = { ...jwk };
  delete publicFields.d;
  return publicFields;
}

function withPublicMetadata(jwk: JWK): JWK {
  return { ...withoutPrivateMaterial(jwk), kid: "naamlink-demo-ed25519-2026", use: "sig", alg: "EdDSA" };
}
