import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { useMyCircles } from "../hooks/useMyCircles";

export function Home() {
  const navigate = useNavigate();
  const { circles, loading, error } = useMyCircles();

  return (
    <div>
      <Header title="Kye" />
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your circles</h2>
          <Link to="/create" className="text-brand text-sm font-semibold">
            + New circle
          </Link>
        </div>

        {loading && <div className="text-white/60">Reading chain…</div>}
        {error && <div className="text-red-400 text-sm">{error}</div>}

        {!loading && circles.length === 0 && (
          <div className="rounded-3xl border border-dashed border-white/15 p-6 text-center text-white/60">
            You have not joined any circles yet.
          </div>
        )}

        <ul className="space-y-2">
          {circles.map((addr) => (
            <li key={addr}>
              <button
                type="button"
                onClick={() => navigate(`/circle/${addr}`)}
                className="w-full text-left rounded-2xl bg-white/5 hover:bg-white/10 px-4 py-4 transition"
              >
                <div className="font-mono text-sm">{addr}</div>
                <div className="text-xs text-white/50 mt-1">Tap to open</div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 space-y-3">
        <Button onClick={() => navigate("/create")}>Create a circle</Button>
        <Button variant="ghost" onClick={() => navigate("/join")}>
          Join by address
        </Button>
      </div>
    </div>
  );
}
