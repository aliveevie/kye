import { useCallback, useState } from "react";
import { MiniKit } from "@worldcoin/minikit-js";
import type { Address } from "viem";
import { env } from "../lib/env";

export type TxStep = {
  to: Address;
  data: `0x${string}`;
  value?: `0x${string}`;
};

/** Generic helper for single- or multi-step MiniKit sendTransaction calls. */
export function useSendTx() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userOpHash, setUserOpHash] = useState<string | null>(null);

  const run = useCallback(async (steps: TxStep[]) => {
    setPending(true);
    setError(null);
    setUserOpHash(null);
    try {
      if (!MiniKit.isInstalled()) throw new Error("World App required");

      const result = await MiniKit.sendTransaction({
        chainId: env.chainId,
        transactions: steps.map((s) => ({
          to: s.to,
          data: s.data,
          value: s.value,
        })),
      });

      const hash = result.data.userOpHash ?? null;
      setUserOpHash(hash);
      return hash;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setPending(false);
    }
  }, []);

  return { run, pending, error, userOpHash };
}
