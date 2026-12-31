const encoder = new TextEncoder();
const validSecret = env => /^[0-9a-f]{64}$/.test(env.ADMIN_SECRET || "");
async function key(env) {
  return crypto.subtle.importKey("raw", encoder.encode(env.ADMIN_SECRET), {name:"HMAC",hash:"SHA-256"}, false, ["sign","verify"]);
}
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
const bytes = value => Uint8Array.from(value.match(/../g), x => parseInt(x,16));
export function configured(env) { return validSecret(env); }
export async function createSession(password, env) {
  if (!validSecret(env) || typeof password !== "string" || !/^[0-9a-f]{64}$/.test(password)) return null;
  const k = await key(env);
  const expected = await crypto.subtle.sign("HMAC", k, encoder.encode("password:" + env.ADMIN_SECRET));
  if (!await crypto.subtle.verify("HMAC", k, expected, encoder.encode("password:" + password))) return null;
  const payload = Math.floor(Date.now()/1000 + 28800) + "." + hex(crypto.getRandomValues(new Uint8Array(16)));
  const signature = hex(await crypto.subtle.sign("HMAC", k, encoder.encode("session:" + payload)));
  return payload + "." + signature;
}
export async function verifyAccess(request, env) {
  if (!validSecret(env)) return false;
  const token = /(?:^|;\s*)dp_admin=([^;]+)/.exec(request.headers.get("Cookie") || "")?.[1];
  if (!token || !/^\d{10}\.[0-9a-f]{32}\.[0-9a-f]{64}$/.test(token)) return false;
  const [expiry, nonce, signature] = token.split(".");
  if (Number(expiry) <= Date.now()/1000) return false;
  return crypto.subtle.verify("HMAC", await key(env), bytes(signature), encoder.encode("session:" + expiry + "." + nonce));
}