import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { type Address, encodeFunctionData, isAddress } from "viem";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { useSendTx } from "../hooks/useSendTx";
import { runIdKit } from "../lib/idkit";
import { env } from "../lib/env";
import { signerApi } from "../lib/signerApi";
import { abis, publicClient } from "../lib/viem";

type IdKitProof = {
  merkle_root: string;
  nullifier_hash: string;
  proof: string;
};

export function JoinCircle() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { run, pending, error } = useSendTx();
  const [status, setStatus] = useState<string>("");

  const [circleAddrInput, setCircleAddrInput] = useState(params.get("circle") ?? "");

  const join = async () => {
    setStatus("");
    const addr = circleAddrInput.trim() as Address;
    if (!isAddress(addr)) {
      setStatus("Enter a valid circle address.");
      return;
    }

    try {
      // Read circleId from chain — used as the World ID signal.
      const circleId = (await publicClient.readContract({
        address: addr,
        abi: abis.Kye,
        functionName: "circleId",
      })) as `0x${string}`;

      setStatus("Verifying with World ID…");
      const idkit = await runIdKit({
        action: env.actionId,
        signal: circleId,
      });

      const proofRaw = (await idkit.pollUntilCompletion()) as IdKitProof & Record<string, unknown>;

      setStatus("Checking proof…");
      const verification = await signerApi.verifyProof(proofRaw);
      if (!verification.valid) throw new Error("proof rejected by Developer Portal");

      setStatus("Submitting join transaction…");
      // Parse the proof into the 5-tuple the contract expects.
      const proofArray = Array.isArray(proofRaw.proof)
        ? (proofRaw.proof as unknown[]).map((p) => BigInt(p as string))
        : decodeAbiProof(proofRaw.proof);

      if (proofArray.length !== 8) {
        throw new Error(`unexpected proof length ${proofArray.length}`);
      }

      const data = encodeFunctionData({
        abi: abis.Kye,
        functionName: "join",
        args: [BigInt(proofRaw.merkle_root), BigInt(proofRaw.nullifier_hash), proofArray],
      });

      const userOpHash = await run([{ to: addr, data }]);
      if (userOpHash) {
        navigate(`/circle/${addr}`);
      }
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <div>
      <Header title="Kye" backTo="/home" />
      <h2 className="text-xl font-bold mb-4">Join a circle</h2>

      <Field label="Circle address">
        <input
          type="text"
          placeholder="0x…"
          value={circleAddrInput}
          onChange={(e) => setCircleAddrInput(e.target.value)}
          className="w-full bg-white/5 rounded-2xl px-4 py-3 outline-none font-mono text-sm"
        />
      </Field>

      <div className="mt-6 space-y-3">
        <Button onClick={join} disabled={pending}>
          {pending ? "Joining…" : "Verify & join"}
        </Button>
        {status && <div className="text-sm text-white/60">{status}</div>}
        {error && <div className="text-red-400 text-sm">{error}</div>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-xs uppercase tracking-wide text-white/50 mb-2">{label}</div>
      {children}
    </label>
  );
}

/**
 * IDKit returns the proof as a hex-encoded `bytes` blob (ABI-encoded uint256[8]).
 * We decode it into the 8 BigInts the on-chain verifier expects.
 */
function decodeAbiProof(proofHex: string): bigint[] {
  const clean = proofHex.replace(/^0x/, "");
  if (clean.length !== 8 * 64) return [];
  const out: bigint[] = [];
  for (let i = 0; i < 8; i++) {
    out.push(BigInt(`0x${clean.slice(i * 64, (i + 1) * 64)}`));
  }
  return out;
}
