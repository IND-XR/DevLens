import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import Layout from "../components/Layout";
import { request } from "../services/api";

export default function AnalysisPage() {
  const { id } = useParams();
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    setReview(null);
    setError("");
    setLoading(true);

    request(`/repositories/${id}`, { signal: controller.signal })
      .then((result) => {
        if (active) setReview(result.review);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.name === "AbortError"
            ? "Loading the report timed out. Check that the backend and database are running, then try again."
            : requestError.message
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [id, reloadCount]);

  if (loading) {
    return (
      <Layout>
        <div className="p-20 text-center text-zinc-500" aria-live="polite">
          Loading report…
        </div>
      </Layout>
    );
  }

  if (error || !review) {
    return (
      <Layout>
        <div className="mx-auto max-w-xl px-6 py-20 text-center">
          <h1 className="text-2xl font-bold">Report unavailable</h1>
          <p className="mt-3 text-red-400">
            {error || "No report data was returned."}
          </p>
          <div className="mt-6 flex justify-center gap-4">
            <button
              type="button"
              onClick={() => setReloadCount((count) => count + 1)}
              className="rounded-lg bg-white px-4 py-2 font-semibold text-black"
            >
              Retry
            </button>
            <Link
              to="/repositories"
              className="rounded-lg border border-zinc-700 px-4 py-2"
            >
              Back to history
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  const scoreCards = [
    ["Overall", review.overallScore],
    ["Quality", review.codeQualityScore],
    ["Security", review.securityScore],
    ["Maintainability", review.maintainabilityScore],
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-zinc-500">
          {review.repository.owner}/{review.repository.repoName}
        </p>
        <h1 className="mt-2 text-4xl font-bold">Analysis report</h1>
        <p className="mt-2 text-sm text-zinc-500">
          {review.analysisStats?.analyzedFileCount ??
            review.analyzedFiles?.length ??
            0}{" "}
          source files analyzed;{" "}
          {review.analysisStats?.treeTruncated ? "at least " : ""}
          {review.analysisStats?.skippedFileCount ?? "—"} files skipped
          {review.analysisStats?.treeTruncated
            ? " (GitHub returned a truncated file tree)"
            : ""}
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {scoreCards.map(([label, score]) => (
            <div className="card" key={label}>
              <p className="text-sm text-zinc-500">{label}</p>
              <p className="mt-2 text-3xl font-bold text-cyan-400">
                {score}/100
              </p>
            </div>
          ))}
        </div>

        <div className="card mt-8">
          <h2 className="mb-4 font-semibold">
            Potential findings ({review.issues.length})
          </h2>
          {review.issues.length ? (
            review.issues.map((issue, index) => (
              <article
                className="border-t border-zinc-800 py-5"
                key={index}
              >
                <div className="flex gap-3 text-xs uppercase">
                  <span className="text-red-400">{issue.severity}</span>
                  <span className="text-zinc-500">{issue.category}</span>
                </div>
                <h3 className="mt-2 font-semibold">{issue.title}</h3>
                <p className="mt-1 text-sm text-zinc-400">
                  {issue.description}
                </p>
                <p className="mt-2 text-xs text-zinc-600">
                  {issue.file}
                  {issue.line ? `:${issue.line}` : ""}
                </p>
                {issue.evidence && (
                  <pre className="mt-3 overflow-x-auto rounded bg-zinc-900 p-3 text-xs text-zinc-300">
                    <code>{issue.evidence}</code>
                  </pre>
                )}
              </article>
            ))
          ) : (
            <p className="text-zinc-500">No findings were returned.</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
