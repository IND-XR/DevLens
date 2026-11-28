import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Layout from "../components/Layout";
import { request } from "../services/api";

export default function RepositoriesPage() {
  const [repositories, setRepositories] = useState([]);

  useEffect(() => {
    request("/repositories").then((result) =>
      setRepositories(result.repositories)
    );
  }, []);

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-3xl font-bold">Repository history</h1>
        <div className="card mt-8">
          {repositories.map((repository) => (
            <Link
              to={`/analysis/${repository._id}`}
              className="flex justify-between border-b border-zinc-800 py-4"
              key={repository._id}
            >
              <span>{repository.githubUrl}</span>
              <span className="text-cyan-400">
                {repository.latestScore}/100
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
