import { useState } from "react";
import axios from "axios";

// Backend Express server yahan chal raha hoga (local dev mein)
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export default function App() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function handleAnalyze() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await axios.post(`${BACKEND_URL}/api/analyze`, { githubUrl: url });
      setResult(res.data);
    } catch (e) {
      // Rate limit lagne pe backend jo message bhejta hai wahi dikhao
      setError(e.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto py-16 px-4">
      <h1 className="text-3xl font-bold mb-2">DevLens</h1>
      <p className="text-gray-400 mb-8">AI-powered code review for any GitHub repo</p>

      <div className="flex gap-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          className="flex-1 bg-neutral-900 border border-neutral-700 rounded px-4 py-2 outline-none focus:border-neutral-400"
        />
        <button
          onClick={handleAnalyze}
          disabled={loading || !url}
          className="bg-white text-black px-5 py-2 rounded font-medium disabled:opacity-40"
        >
          {loading ? "Analyzing..." : "Analyze"}
        </button>
      </div>

      {error && <p className="text-red-400 mt-4">{error}</p>}

      {result && (
        <div className="mt-8 space-y-4">
          {result.cached && (
            <p className="text-xs text-yellow-400">
              ⚡ Ye result cache se aaya (24hr ke andar pehle analyze ho chuka hai) — koi AI call nahi hui
            </p>
          )}
          <div className="bg-neutral-900 rounded p-4">
            <p className="text-sm text-gray-400">Quality Score</p>
            <p className="text-4xl font-bold">{result.snapshot.qualityScore}/100</p>
          </div>
          <div className="bg-neutral-900 rounded p-4">
            <p className="text-sm text-gray-400 mb-2">
              Issues Found ({result.snapshot.issues.length})
            </p>
            {result.snapshot.issues.map((issue) => (
              <div key={issue.id} className="border-t border-neutral-800 py-2">
                <span className="text-xs uppercase text-red-400">{issue.severity}</span>
                <p className="font-medium">{issue.title}</p>
                <p className="text-sm text-gray-400">{issue.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
