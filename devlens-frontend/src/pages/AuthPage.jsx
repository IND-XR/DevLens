import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { request } from "../services/api";

export default function AuthPage({ register = false }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const { setUser } = useAuth();
  const navigate = useNavigate();

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const result = await request(
        `/auth/${register ? "register" : "login"}`,
        {
          method: "POST",
          body: JSON.stringify(form),
        }
      );

      localStorage.setItem("devlens_token", result.token);
      setUser(result.user);
      navigate("/dashboard");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-bold">
          {register ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mb-8 mt-2 text-zinc-500">
          {register
            ? "Start reviewing repositories with DevLens."
            : "Sign in to continue to your dashboard."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {register && (
            <input
              className="field"
              placeholder="Full name"
              required
              value={form.name}
              onChange={(event) =>
                updateField("name", event.target.value)
              }
            />
          )}
          <input
            className="field"
            type="email"
            placeholder="Email"
            required
            value={form.email}
            onChange={(event) =>
              updateField("email", event.target.value)
            }
          />
          <input
            className="field"
            type="password"
            placeholder="Password (8+ characters)"
            required
            minLength="8"
            value={form.password}
            onChange={(event) =>
              updateField("password", event.target.value)
            }
          />
          {!register && (
            <div className="text-right text-sm">
              <Link className="text-cyan-400" to="/forgot-password">
                Forgot password?
              </Link>
            </div>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-white py-3 font-semibold text-black"
          >
            {register ? "Create account" : "Log in"}
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-500">
          {register ? "Already have an account? " : "New to DevLens? "}
          <Link
            className="text-cyan-400"
            to={register ? "/login" : "/register"}
          >
            {register ? "Log in" : "Register"}
          </Link>
        </p>
      </div>
    </Layout>
  );
}
