import { Navigate, Route, Routes } from "react-router-dom";
import { CircleDashboard } from "./routes/CircleDashboard";
import { CreateCircle } from "./routes/CreateCircle";
import { Home } from "./routes/Home";
import { JoinCircle } from "./routes/JoinCircle";
import { Landing } from "./routes/Landing";
import { useSession } from "./store";

function Guarded({ children }: { children: React.ReactNode }) {
  const address = useSession((s) => s.address);
  if (!address) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <div className="min-h-screen w-full max-w-md mx-auto px-4 py-6">
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/home"
          element={
            <Guarded>
              <Home />
            </Guarded>
          }
        />
        <Route
          path="/create"
          element={
            <Guarded>
              <CreateCircle />
            </Guarded>
          }
        />
        <Route
          path="/join"
          element={
            <Guarded>
              <JoinCircle />
            </Guarded>
          }
        />
        <Route
          path="/circle/:address"
          element={
            <Guarded>
              <CircleDashboard />
            </Guarded>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
