import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";

import Layout from "../components/Layout";
import { request } from "../services/api";

export default function AnalyzePage() {
  const searchParams = new URLSearchParams(location.search);
  const [url, setUrl] = useState(searchParams.get("url") || "");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function submitRepository(event) {
    event.preventDefault();
    setError("");

    try {
      const result = await request("/repositories/analyze", {
        method: "POST",
        body: JSON.stringify({ githubUrl: url }),
      });

      navigate(`/analysis/${result.review._id}`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="text-4xl font-bold">Analyze a repository</h1>
        <p className="mt-3 text-zinc-500">
          We inspect bounded source files and return potential findings
          with evidence.
        </p>
        <form onSubmit={submitRepository} className="mt-10 flex gap-2">
          <input
            className="field"
            required
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com/owner/repository"
          />
          <button
            type="submit"
            className="rounded-lg bg-cyan-400 px-5 font-semibold text-zinc-950"
          >
            <Search size={18} />
          </button>
        </form>
        {error && <p className="mt-4 text-red-400">{error}</p>}
      </div>
    </Layout>
  );
}
