import { useCallback, useState } from "react";
import { MiniKit } from "@worldcoin/minikit-js";
import { signerApi } from "../lib/signerApi";
import { useSession } from "../store";

export function useSiwe() {
  const setAddress = useSession((s) => s.setAddress);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      if (!MiniKit.isInstalled()) {
        throw new Error("World App is required to sign in.");
      }
      const { nonce } = await signerApi.nonce();
      const result = await MiniKit.walletAuth({
        nonce,
        statement: "Sign in to Kye — rotating savings circles for verified humans.",
        expirationTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      // `data` is the WalletAuthResult: { address, message, signature, ... }
      const { address, message, signature } = result.data;

      const ok = await signerApi.completeSiwe(
        { status: "success", address, message, signature },
        nonce,
      );
      if (!ok.ok || !ok.address) throw new Error(ok.error ?? "siwe verification failed");

      setAddress(ok.address as `0x${string}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }, [setAddress]);

  return { signIn, pending, error };
}
