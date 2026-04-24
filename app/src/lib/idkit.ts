import { IDKit } from "@worldcoin/idkit-core";
import { env } from "./env";
import { signerApi } from "./signerApi";

export type IdKitProofPayload = Awaited<ReturnType<typeof runIdKit>>;

/**
 * Drive the IDKit flow end-to-end:
 *   1. request an RP signature from our signer service
 *   2. build the IDKit request, bound to `signal`
 *   3. open the session (inside World App this resolves natively; outside we'd
 *      need to redirect to `connectorURI` which the UI surfaces).
 */
export async function runIdKit(args: {
  action: string;
  signal: string;
  returnTo?: string;
}) {
  const rp = await signerApi.rpSignature(args.action);

  const request = IDKit.request({
    app_id: env.appId,
    action: args.action,
    rp_context: {
      rp_id: env.rpId,
      nonce: rp.nonce,
      created_at: rp.created_at,
      expires_at: rp.expires_at,
      signature: rp.sig,
    },
    allow_legacy_proofs: true,
    environment: import.meta.env.PROD ? "production" : "staging",
    return_to: args.returnTo,
  });

  // preset/orbLegacy — see @worldcoin/idkit-core/presets.
  // The current export shape requires the default preset for Uniqueness.
  // We pass the signal (circleId hex) so the proof is bound to this circle.
  // biome-ignore lint: Library API accepts dynamic preset config.
  const scoped = (request as any).preset
    ? (request as any).preset({ signal: args.signal })
    : request;

  return {
    connectorURI: (scoped as { connectorURI?: string }).connectorURI,
    pollUntilCompletion: () =>
      (scoped as { pollUntilCompletion: () => Promise<unknown> }).pollUntilCompletion(),
  };
}
