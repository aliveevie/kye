import { useCallback, useState } from "react";
import { MiniKit } from "@worldcoin/minikit-js";
import { type Address, encodeFunctionData } from "viem";
import { env } from "../lib/env";
import { abis } from "../lib/viem";

/**
 * Bundle `Permit2.approve(USDC, circle, amount, 0)` + `Kye.contribute()` into
 * a single user op. `expiration = 0` means the allowance is consumed in the
 * same tx — no dangling approvals.
 */
export function useContribute(circleAddress: Address, contributionAmount: bigint) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userOpHash, setUserOpHash] = useState<string | null>(null);

  const run = useCallback(async () => {
    setPending(true);
    setError(null);
    setUserOpHash(null);
    try {
      if (!MiniKit.isInstalled()) {
        throw new Error("World App required");
      }

      const approveData = encodeFunctionData({
        abi: abis.Permit2,
        functionName: "approve",
        args: [env.usdcAddress, circleAddress, contributionAmount, 0n],
      });
      const contributeData = encodeFunctionData({
        abi: abis.Kye,
        functionName: "contribute",
      });

      const result = await MiniKit.sendTransaction({
        chainId: env.chainId,
        transactions: [
          { to: env.permit2Address, data: approveData },
          { to: circleAddress, data: contributeData },
        ],
      });

      setUserOpHash(result.data.userOpHash ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }, [circleAddress, contributionAmount]);

  return { run, pending, error, userOpHash };
}
