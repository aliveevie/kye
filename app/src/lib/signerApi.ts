import { env } from "./env";

export type RpSignature = {
  sig: string;
  nonce: string;
  created_at: number;
  expires_at: number;
};

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${env.signerBaseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${path} ${res.status}: ${detail}`);
  }
  return (await res.json()) as T;
}

export const signerApi = {
  rpSignature: (action: string) => post<RpSignature>("/rp-signature", { action }),
  verifyProof: (payload: unknown) => post<{ valid: boolean }>("/verify-proof", payload),
  nonce: () => post<{ nonce: string }>("/nonce", {}),
  completeSiwe: (payload: unknown, nonce: string) =>
    post<{ ok: boolean; address?: string; error?: string }>("/complete-siwe", { payload, nonce }),
};
