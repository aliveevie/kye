import type { Request, Response } from "express";
import { signRequest } from "@worldcoin/idkit-core/signing";
import { verifySiweMessage } from "@worldcoin/minikit-js/siwe";
import { config } from "./config.js";
import { consumeNonce, issueNonce } from "./nonceStore.js";

type Json = Record<string, unknown>;

function json(res: Response, status: number, body: Json) {
  res.status(status).type("application/json").send(JSON.stringify(body));
}

/** `POST /rp-signature` → { sig, nonce, created_at, expires_at } */
export async function rpSignature(req: Request, res: Response) {
  try {
    const { action } = (req.body ?? {}) as { action?: unknown };
    if (typeof action !== "string" || action.length === 0) {
      return json(res, 400, { error: "`action` (string) required" });
    }
    const signed = signRequest({
      signingKeyHex: config.rpSigningKey,
      action,
    });
    return json(res, 200, {
      sig: signed.sig,
      nonce: signed.nonce,
      created_at: signed.createdAt,
      expires_at: signed.expiresAt,
    });
  } catch (err) {
    console.error("[rp-signature]", err);
    return json(res, 500, { error: "failed to sign request" });
  }
}

/**
 * `POST /verify-proof` — forward an IDKit payload to the Developer Portal verifier.
 * Body is the raw `idkitResponse`. The endpoint does not cache; on-chain nullifier
 * uniqueness is the source of truth, so we only confirm cryptographic validity.
 */
export async function verifyProof(req: Request, res: Response) {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      return json(res, 400, { error: "IDKit payload required" });
    }

    const url = `${config.verifyEndpoint}/${config.rpId}`;
    const portalRes = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await portalRes.json().catch(() => ({}))) as Json;
    if (!portalRes.ok) {
      return json(res, portalRes.status, {
        valid: false,
        code: data.code ?? "verify_failed",
        detail: data.detail ?? portalRes.statusText,
      });
    }
    return json(res, 200, { valid: true, ...data });
  } catch (err) {
    console.error("[verify-proof]", err);
    return json(res, 500, { error: "verify-proof upstream error" });
  }
}

/** `POST /nonce` → { nonce } */
export function nonceHandler(_req: Request, res: Response) {
  return json(res, 200, { nonce: issueNonce() });
}

/**
 * `POST /complete-siwe` — verify a wallet-auth payload against a previously issued nonce.
 * Input shape matches the MiniAppWalletAuthSuccessPayload returned by `walletAuth`.
 */
export async function completeSiwe(req: Request, res: Response) {
  try {
    const { payload, nonce } = (req.body ?? {}) as {
      payload?: unknown;
      nonce?: unknown;
    };

    if (!payload || typeof nonce !== "string") {
      return json(res, 400, { ok: false, error: "payload and nonce required" });
    }
    if (!consumeNonce(nonce)) {
      return json(res, 400, { ok: false, error: "unknown or expired nonce" });
    }

    // verifySiweMessage expects MiniAppWalletAuthSuccessPayload; cast is safe at the
    // boundary since the frontend forwards exactly that shape.
    // biome-ignore lint: narrow cast at boundary.
    const result = await verifySiweMessage(payload as any, nonce);

    if (!result.isValid) {
      return json(res, 401, { ok: false, error: "invalid SIWE signature" });
    }
    return json(res, 200, { ok: true, address: result.siweMessageData.address });
  } catch (err) {
    console.error("[complete-siwe]", err);
    return json(res, 500, { ok: false, error: "siwe verification failed" });
  }
}
