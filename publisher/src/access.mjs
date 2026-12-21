const decoder = new TextDecoder();
const signatureAlgorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const keyCache = new Map();

export function accessConfig(env) {
  const team = env.ACCESS_TEAM;
  const audience = env.ACCESS_AUD;
  const emails = (env.ADMIN_EMAILS || "").toLowerCase().split(",").map((email) => email.trim()).filter(Boolean);
  if (!env.ADMIN_HOST || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) ||
      !/^[a-f0-9]{64}$/i.test(audience) || !emails.length) return null;
  return { issuer: `https://${team}`, audience, emails };
}

function decode(segment) {
  const bytes = atob(segment.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bytes, (character) => character.charCodeAt(0));
}

async function signingKey(issuer, kid) {
  const now = Date.now();
  let cached = keyCache.get(issuer);
  if (!cached || now >= cached.expires || (!cached.keys.has(kid) && now - cached.fetched >= 30_000)) {
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("Access signing keys are unavailable.");
    const { keys } = await response.json();
    if (!Array.isArray(keys)) throw new Error("Invalid Access signing keys.");
    cached = { fetched: now, expires: now + 300_000, keys: new Map(keys.map((key) => [key.kid, key])) };
    keyCache.set(issuer, cached);
  }
  return cached.keys.get(kid);
}

export async function verifyAccess(token, config) {
  if (!token || token.length > 8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const [header, payload, signature] = token.split(".");
  let claims, keyId, bytes;
  try {
    const protectedHeader = JSON.parse(decoder.decode(decode(header)));
    if (protectedHeader.alg !== "RS256" || typeof protectedHeader.kid !== "string" || !/^[\w-]{1,128}$/.test(protectedHeader.kid)) return null;
    keyId = protectedHeader.kid;
    claims = JSON.parse(decoder.decode(decode(payload)));
    bytes = decode(signature);
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (!claims || claims.type !== "app" || typeof claims.sub !== "string" || !claims.sub || claims.iss !== config.issuer ||
      !Array.isArray(claims.aud) || !claims.aud.includes(config.audience) ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      (claims.nbf !== undefined && (!Number.isInteger(claims.nbf) || claims.nbf > now + 30)) ||
      !Number.isInteger(claims.iat) || claims.iat > now + 30 ||
      typeof claims.email !== "string" || !config.emails.includes(claims.email.toLowerCase())) return null;

  const jwk = await signingKey(config.issuer, keyId);
  if (!jwk || jwk.kty !== "RSA" || (jwk.alg && jwk.alg !== "RS256")) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, signatureAlgorithm, false, ["verify"]);
  const signed = new TextEncoder().encode(`${header}.${payload}`);
  return await crypto.subtle.verify(signatureAlgorithm.name, key, bytes, signed) ? claims.email : null;
}
