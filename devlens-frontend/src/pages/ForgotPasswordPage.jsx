import { useState } from "react";
import { Link } from "react-router-dom";

import Layout from "../components/Layout";
import { request } from "../services/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const result = await request("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-bold">Forgot your password?</h1>
        <p className="mb-8 mt-2 text-zinc-500">
          Enter your account email to request a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            className="field"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Email"
            aria-label="Email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          {message && <p className="text-sm text-cyan-400">{message}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-white py-3 font-semibold text-black disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-500">
          Remembered it?{" "}
          <Link className="text-cyan-400" to="/login">
            Log in
          </Link>
        </p>
      </div>
    </Layout>
  );
}
