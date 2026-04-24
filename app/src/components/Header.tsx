import { Link, useNavigate } from "react-router-dom";
import { shortAddr } from "../lib/format";
import { useSession } from "../store";

export function Header({ title, backTo }: { title: string; backTo?: string }) {
  const address = useSession((s) => s.address);
  const navigate = useNavigate();

  return (
    <header className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        {backTo ? (
          <button
            type="button"
            aria-label="back"
            className="text-white/60 hover:text-white"
            onClick={() => navigate(backTo)}
          >
            ←
          </button>
        ) : null}
        <Link to="/home" className="text-xl font-black tracking-tight">
          {title}
        </Link>
      </div>
      {address ? (
        <span className="text-xs font-mono text-white/50">{shortAddr(address)}</span>
      ) : null}
    </header>
  );
}
