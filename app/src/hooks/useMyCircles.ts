import { useEffect, useState } from "react";
import type { Address } from "viem";
import { env } from "../lib/env";
import { abis, publicClient } from "../lib/viem";
import { useSession } from "../store";

export function useMyCircles() {
  const address = useSession((s) => s.address);
  const [circles, setCircles] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    (async () => {
      try {
        setLoading(true);
        const data = (await publicClient.readContract({
          address: env.factoryAddress,
          abi: abis.KyeFactory,
          functionName: "getCirclesForMember",
          args: [address],
        })) as Address[];
        setCircles(data);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [address]);

  return { circles, loading, error };
}
