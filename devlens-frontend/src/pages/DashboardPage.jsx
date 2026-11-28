import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { request } from "../services/api";

export default function DashboardPage() {
  const { user } = useAuth();
  const [repositories, setRepositories] = useState([]);

  useEffect(() => {
    request("/repositories")
      .then((result) => setRepositories(result.repositories))
      .catch(() => {});
  }, []);

  const averageScore = repositories.length
    ? Math.round(
        repositories.reduce(
          (total, repository) => total + repository.latestScore,
          0
        ) / repositories.length
      )
    : 0;

  const cards = [
    ["Repositories", repositories.length],
    ["Reviews", repositories.length],
    ["Average score", averageScore ? `${averageScore}/100` : "—"],
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-10 flex items-start justify-between">
          <div>
            <p className="text-zinc-500">Overview</p>
            <h1 className="mt-1 text-3xl font-bold">
              Good to see you, {user.name}
            </h1>
          </div>
          <Link
            to="/analyze"
            className="rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-zinc-950"
          >
            Analyze repository
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {cards.map(([label, value]) => (
            <div className="card" key={label}>
              <p className="text-sm text-zinc-500">{label}</p>
              <p className="mt-3 text-3xl font-bold">{value}</p>
            </div>
          ))}
        </div>

        <div className="card mt-8">
          <h2 className="mb-5 font-semibold">Recent repositories</h2>
          {repositories.length ? (
            repositories.slice(0, 5).map((repository) => (
              <Link
                className="flex justify-between border-t border-zinc-800 py-4"
                to={`/analysis/${repository._id}`}
                key={repository._id}
              >
                <span>
                  {repository.owner}/{repository.repoName}
                </span>
                <span className="text-cyan-400">
                  {repository.latestScore}/100
                </span>
              </Link>
            ))
          ) : (
            <p className="text-zinc-500">
              No reviews yet. Analyze your first repository to populate
              your dashboard.
            </p>
          )}
        </div>
      </div>
    </Layout>
  );
}
