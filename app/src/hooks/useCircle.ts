import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { abis, publicClient } from "../lib/viem";

export type CircleSummary = {
  circleId: `0x${string}`;
  creator: Address;
  asset: Address;
  contributionAmount: bigint;
  roundDuration: bigint;
  size: bigint;
  seatsFilled: bigint;
  currentRound: bigint;
  roundStart: bigint;
  state: number;
};

export type RoundStatus = {
  round: bigint;
  recipient: Address;
  contributedCount: bigint;
  roundEndsAt: bigint;
  payoutClaimable: boolean;
};

export function useCircle(address: Address | undefined) {
  const [summary, setSummary] = useState<CircleSummary | null>(null);
  const [members, setMembers] = useState<Address[]>([]);
  const [roundStatus, setRoundStatus] = useState<RoundStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!address) return;
    try {
      setError(null);
      const [s, m, rs] = (await Promise.all([
        publicClient.readContract({
          address,
          abi: abis.Kye,
          functionName: "getCircleSummary",
        }),
        publicClient.readContract({
          address,
          abi: abis.Kye,
          functionName: "getMembers",
        }),
        publicClient.readContract({
          address,
          abi: abis.Kye,
          functionName: "getRoundStatus",
        }),
      ])) as [CircleSummary, Address[], RoundStatus];
      setSummary(s);
      setMembers(m);
      setRoundStatus(rs);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!address) return;
    // Live updates — re-read summary + round status whenever any circle event fires.
    const unwatch = publicClient.watchContractEvent({
      address,
      abi: abis.Kye,
      onLogs: () => {
        refresh();
      },
    });
    return () => unwatch();
  }, [address, refresh]);

  return { summary, members, roundStatus, loading, error, refresh };
}
