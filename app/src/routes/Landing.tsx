import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { useSiwe } from "../hooks/useSiwe";
import { isInsideWorldApp } from "../lib/minikit";
import { useSession } from "../store";

export function Landing() {
  const navigate = useNavigate();
  const address = useSession((s) => s.address);
  const { signIn, pending, error } = useSiwe();

  useEffect(() => {
    if (address) navigate("/home", { replace: true });
  }, [address, navigate]);

  const inside = isInsideWorldApp();

  return (
    <div className="min-h-[calc(100vh-3rem)] flex flex-col justify-between py-8">
      <div>
        <h1 className="text-4xl font-black leading-tight">
          Kye
          <span className="block text-brand">rotating savings circles</span>
          <span className="block text-white/70 text-xl font-medium mt-2">
            for verified humans, on World Chain.
          </span>
        </h1>
        <p className="mt-8 text-white/70 leading-relaxed">
          Form a circle with friends. Everyone contributes the same amount each round. One member
          gets the full pot per round until every member has been paid.
        </p>
      </div>

      <div className="space-y-3 mt-8">
        {!inside && (
          <div className="rounded-2xl bg-yellow-500/10 border border-yellow-500/40 px-4 py-3 text-sm text-yellow-200">
            Open this Mini App inside <strong>World App</strong> to sign in.
          </div>
        )}
        <Button onClick={signIn} disabled={pending || !inside}>
          {pending ? "Signing in…" : "Sign in with World"}
        </Button>
        {error && <div className="text-red-400 text-sm">{error}</div>}
      </div>
    </div>
  );
}
