import { Link } from "react-router-dom";
import { LogOut, Sparkles } from "lucide-react";

import { useAuth } from "../context/AuthContext";

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-zinc-950">
      <nav className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold"
        >
          <Sparkles size={20} className="text-cyan-400" />
          DevLens
        </Link>

        {user ? (
          <div className="flex items-center gap-5 text-sm text-zinc-400">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/repositories">History</Link>
            <Link to="/profile">Profile</Link>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              className="hover:text-white"
            >
              <LogOut size={17} />
            </button>
          </div>
        ) : (
          <div className="flex gap-4 text-sm">
            <Link to="/login">Log in</Link>
            <Link
              to="/register"
              className="rounded bg-white px-3 py-1.5 text-black"
            >
              Get started
            </Link>
          </div>
        )}
      </nav>

      <main>{children}</main>
    </div>
  );
}
