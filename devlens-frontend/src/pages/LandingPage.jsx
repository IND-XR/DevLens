import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    title: "Security review",
    description: "Spot risky patterns before they reach production.",
    icon: ShieldCheck,
  },
  {
    title: "Quality scores",
    description: "Get measurable insight across every review.",
    icon: BarChart3,
  },
  {
    title: "Actionable findings",
    description: "Understand what to fix and why.",
    icon: TriangleAlert,
  },
];

export default function LandingPage() {
  const [url, setUrl] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();

  function handleSubmit(event) {
    event.preventDefault();

    if (user) {
      navigate(`/analyze?url=${encodeURIComponent(url)}`);
    } else {
      navigate("/login");
    }
  }

  return (
    <Layout>
      <section className="mx-auto max-w-6xl px-6 py-24 text-center">
        <p className="mb-5 text-sm font-medium text-cyan-400">
          AI-POWERED CODE REVIEW
        </p>
        <h1 className="text-5xl font-bold tracking-tight md:text-7xl">
          Ship better code,
          <br />
          <span className="text-zinc-500">with confidence.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-400">
          DevLens reviews public GitHub repositories for security risks,
          maintainability issues, performance problems, and improvements.
        </p>

        <form
          className="mx-auto mt-10 flex max-w-2xl gap-2"
          onSubmit={handleSubmit}
        >
          <input
            className="field"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com/owner/repository"
          />
          <button
            type="submit"
            className="rounded-lg bg-cyan-400 px-5 font-semibold text-zinc-950"
          >
            Analyze
          </button>
        </form>

        <div className="mt-24 grid gap-4 text-left md:grid-cols-3">
          {features.map(({ title, description, icon: Icon }) => (
            <article className="card" key={title}>
              <Icon className="mb-5 text-cyan-400" />
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-zinc-500">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </Layout>
  );
}
