import { useState } from "react";
import { Link } from "react-router-dom";

import Layout from "../components/Layout";
import { request } from "../services/api";

export default function ResetPasswordPage() {
  const [token] = useState(
    () => new URLSearchParams(window.location.search).get("token") || ""
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const result = await request("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setMessage(result.message);
      setComplete(true);
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-bold">Reset your password</h1>
        <p className="mb-8 mt-2 text-zinc-500">
          Choose a new password with at least 8 characters.
        </p>

        {!token ? (
          <div className="space-y-4">
            <p className="text-sm text-red-400">
              This reset link is invalid or has expired.
            </p>
            <Link className="text-cyan-400" to="/forgot-password">
              Request another reset link
            </Link>
          </div>
        ) : complete ? (
          <div className="space-y-4">
            <p className="text-sm text-cyan-400">{message}</p>
            <Link className="text-cyan-400" to="/login">
              Log in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              className="field"
              type="password"
              name="new-password"
              autoComplete="new-password"
              placeholder="New password (8+ characters)"
              aria-label="New password"
              required
              minLength="8"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <input
              className="field"
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="Confirm new password"
              aria-label="Confirm new password"
              required
              minLength="8"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-white py-3 font-semibold text-black disabled:opacity-60"
            >
              {loading ? "Updating..." : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </Layout>
  );
}
