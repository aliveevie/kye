/**
 * In-memory nonce store with TTL. Stateless across instances is acceptable for a demo;
 * in production, pair with a short-lived KV (Upstash / Cloudflare KV / Redis) if you run
 * multiple instances behind a load balancer.
 */
const NONCE_TTL_MS = 5 * 60 * 1000;

type Entry = { createdAt: number };
const store = new Map<string, Entry>();

function prune() {
  const cutoff = Date.now() - NONCE_TTL_MS;
  for (const [k, v] of store) {
    if (v.createdAt < cutoff) store.delete(k);
  }
}

export function issueNonce(): string {
  prune();
  // 16 random bytes → 32 hex chars → well above the ≥8 alphanumeric requirement.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  store.set(nonce, { createdAt: Date.now() });
  return nonce;
}

export function consumeNonce(nonce: string): boolean {
  prune();
  if (!store.has(nonce)) return false;
  store.delete(nonce);
  return true;
}
