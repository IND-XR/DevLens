//Conditional Rendering

import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center text-sm text-zinc-400"
        aria-live="polite"
      >
        Restoring your session…
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}
