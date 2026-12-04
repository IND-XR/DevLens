
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Github,
  Search,
  Plus,
  RefreshCw,
  Trash2,
  ArrowUpRight,
  GitBranch,
  FolderGit2,
  FileText,
  History,
  AlertCircle,
  Loader2,
  X,
  ExternalLink,
  Clock,
  Code2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import Layout from "../components/Layout";

import {
  repositoryAPI,
  isRequestCancelled,
} from "../services/api";

const PAGE_SIZE = 10;

/* ========================================
   Utility Functions
   ======================================== */

function getScore(value) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
    ? Math.round(value)
    : null;
}

function getReviewScore(review) {
  if (review.analysisMethod === "static-only" ||
      ["failed", "pending", "processing"].includes(review.status)) {
    return null;
  }
  return getScore(review.overallScore);
}

function getRepositoryScore(repository) {
  if (repository.latestAnalysisMethod === "static-only" ||
      ["failed", "pending", "processing"].includes(repository.latestAnalysisStatus)) {
    return null;
  }
  return getScore(repository.latestScore);
}

function AnalysisStatus({ status, method, stats }) {
  const staticOnly = method === "static-only";
  const labels = {
    completed: "Completed",
    partial: "Partial analysis",
    failed: "Failed",
    pending: "Pending",
    processing: "Processing",
  };
  const label = staticOnly ? "Static analysis only" : labels[status];
  const coverage = staticOnly ? 0 : getScore(stats?.aiCoveragePercentage);
  if (!label && coverage === null) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--dl-text-muted)]">
      {label && <span>{label}</span>}
      {coverage !== null && <span>AI batch coverage: {coverage}%</span>}
    </div>
  );
}

function getScoreColor(value) {
  const score = getScore(value);

  if (score === null) return "var(--dl-text-muted)";
  if (score >= 80) return "var(--dl-success)";
  if (score >= 60) return "var(--dl-warning)";

  return "var(--dl-error)";
}

function formatDate(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function repositoryName(repository) {
  return repository.repoName ||
    repository.name ||
    repository.githubUrl?.split("/").filter(Boolean).pop() ||
    "Unknown repository";
}

function safeGithubUrl(value) {
  try {
    const url = new URL(value);

    if (
      url.protocol === "https:" &&
      url.hostname === "github.com" &&
      !url.username &&
      !url.password
    ) {
      return url.href;
    }
  } catch {
    return null;
  }

  return null;
}

function normalizeRepositories(result) {
  if (!Array.isArray(result?.repositories)) {
    throw new Error("Invalid repository list response.");
  }

  return result.repositories.filter(
    (repository) => repository?._id
  );
}

/* ========================================
   Score Indicator
   ======================================== */

function ScoreIndicator({ value }) {
  const score = getScore(value);
  const color = getScoreColor(score);

  return (
    <div className="min-w-[95px]">
      <div className="flex items-baseline gap-1">
        <span
          className="text-lg font-semibold tabular-nums"
          style={{ color }}
        >
          {score === null ? "N/A" : score}
        </span>

        {score !== null && (
          <span className="text-xs text-[var(--dl-text-muted)]">
            /100
          </span>
        )}
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--dl-border)]">
        {score !== null && (
          <div
            className="h-full rounded-full"
            style={{
              width: `${score}%`,
              backgroundColor: color,
            }}
          />
        )}
      </div>

      <p className="mt-1.5 text-[10px] text-[var(--dl-text-muted)]">
        {score === null ? "Not assessed" : "Latest estimate"}
      </p>
    </div>
  );
}

/* ========================================
   Page Header
   ======================================== */

function PageHeader({ loading, onRefresh }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="dl-section-label">
          Engineering workspace
        </p>

        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Repositories
        </h1>

        <p className="mt-2 text-sm text-[var(--dl-text-muted)]">
          Manage analyzed repositories and revisit your
          engineering reports.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="dl-button dl-button-secondary"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>

        <Link
          to="/analyze"
          className="dl-button dl-button-primary"
        >
          <Plus size={17} />
          New analysis
        </Link>
      </div>
    </header>
  );
}

/* ========================================
   Repository Statistics
   ======================================== */

function RepositoryStatistics({ repositories }) {
  const scores = repositories
    .map((repository) => getRepositoryScore(repository))
    .filter((score) => score !== null);

  const average = scores.length
    ? Math.round(
        scores.reduce((sum, score) => sum + score, 0) /
        scores.length
      )
    : null;

  const languages = new Set(
    repositories
      .map((repository) => repository.language)
      .filter(Boolean)
  );

  const items = [
    {
      label: "Saved repositories",
      value: repositories.length,
      description: "Repositories in your workspace",
      icon: FolderGit2,
    },
    {
      label: "Average latest score",
      value: average === null ? "N/A" : `${average}/100`,
      description: "Across scored repositories",
      icon: FileText,
      color: getScoreColor(average),
    },
    {
      label: "Primary languages",
      value: languages.size,
      description: "Distinct repository languages",
      icon: Code2,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;

        return (
          <div key={item.label} className="dl-panel p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--dl-text-secondary)]">
                {item.label}
              </span>

              <Icon
                size={18}
                className="text-[var(--dl-text-muted)]"
              />
            </div>

            <p
              className="mt-4 text-3xl font-semibold tabular-nums"
              style={{ color: item.color }}
            >
              {item.value}
            </p>

            <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
              {item.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}

/* ========================================
   Search and Filters
   ======================================== */

function RepositoryFilters({
  search,
  setSearch,
  language,
  setLanguage,
  sort,
  setSort,
  languages,
  onReset,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--dl-border)] p-4">
      <div className="relative min-w-[200px] flex-1">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
        />

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search repositories..."
          aria-label="Search repositories"
          className="field w-full pl-9"
        />
      </div>

      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
        className="field"
        aria-label="Filter by language"
      >
        <option value="ALL">All languages</option>

        {languages.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      <select
        value={sort}
        onChange={(event) => setSort(event.target.value)}
        className="field"
        aria-label="Sort repositories"
      >
        <option value="recent">Recently updated</option>
        <option value="oldest">Oldest updated</option>
        <option value="highest">Highest score</option>
        <option value="lowest">Lowest score</option>
        <option value="name">Name A–Z</option>
      </select>

      {(search || language !== "ALL" || sort !== "recent") && (
        <button
          type="button"
          onClick={onReset}
          className="dl-button dl-button-ghost"
        >
          <X size={14} />
          Reset
        </button>
      )}
    </div>
  );
}

/* ========================================
   Repository Analysis History
   ======================================== */

function RepositoryHistory({ repositoryId }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      try {
        setLoading(true);
        setError("");

        const result = await repositoryAPI.getHistory(
          repositoryId,
          {},
          { signal: controller.signal }
        );

        if (controller.signal.aborted) return;

        const items = result?.reviews ?? result?.history;

        if (!Array.isArray(items)) {
          throw new Error("Invalid analysis history response.");
        }

        setReviews(items);
      } catch (requestError) {
        if (
  !controller.signal.aborted &&
  !isRequestCancelled(requestError)
) {
  setError(
    requestError.message ||
    "Unable to load repositories."
  );
}
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadHistory();

    return () => controller.abort();
  }, [repositoryId]);

  return (
    <div className="border-t border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-5">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <History size={16} />
        Analysis history
      </h3>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-[var(--dl-text-muted)]">
          <Loader2 size={16} className="animate-spin" />
          Loading previous reports...
        </div>
      ) : error ? (
        <p role="alert" className="text-sm text-[var(--dl-error)]">
          {error}
        </p>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-[var(--dl-text-muted)]">
          No previous reports available.
        </p>
      ) : (
        <div className="divide-y divide-[var(--dl-border)]">
          {reviews.map((review) => (
            <Link
              key={review._id}
              to={`/analysis/${review._id}`}
              className="flex flex-wrap items-center justify-between gap-4 py-4 hover:text-[var(--dl-accent)]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  Analysis — {formatDate(review.createdAt)}
                </p>

                <p className="mt-1 text-xs text-[var(--dl-text-muted)]">
                  {review.commitReference
                    ? `Commit ${review.commitReference.slice(0, 8)}`
                    : "Commit unavailable"}

                </p>
                <AnalysisStatus status={review.status} method={review.analysisMethod} stats={review.analysisStats} />
              </div>

              <ScoreIndicator value={getReviewScore(review)} />

              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* ========================================
   Repository Row
   ======================================== */

function RepositoryRow({
  repository,
  busy,
  analyzing,
  expanded,
  onToggleHistory,
  onReanalyze,
  onDelete,
}) {
  const githubUrl = safeGithubUrl(repository.githubUrl);

  return (
    <article className="border-b border-[var(--dl-border)] last:border-b-0">
      <div className="flex flex-col gap-5 p-5 xl:flex-row xl:items-center">

        {/* Repository information */}

        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)]">
            <Github size={23} />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-[var(--dl-text-muted)]">
              {repository.owner || "GitHub repository"}
            </p>

            <Link
              to={`/analysis/${repository._id}`}
              className="mt-1 block break-all font-semibold hover:text-[var(--dl-accent)]"
            >
              {repositoryName(repository)}
            </Link>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--dl-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Code2 size={13} />
                {repository.language || "Unknown language"}
              </span>

              {repository.defaultBranch && (
                <span className="flex items-center gap-1.5">
                  <GitBranch size={13} />
                  {repository.defaultBranch}
                </span>
              )}

              {githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[var(--dl-accent)] hover:underline"
                >
                  GitHub
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Latest analysis score */}

        <div>
          <ScoreIndicator value={getRepositoryScore(repository)} />
          <AnalysisStatus status={repository.latestAnalysisStatus} method={repository.latestAnalysisMethod} stats={repository.latestAnalysisStats} />
        </div>

        {/* Last updated */}

        <div className="min-w-[120px]">
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--dl-text-muted)]">
            <Clock size={13} />
            Last updated
          </p>

          <p className="mt-2 text-sm">
            {formatDate(repository.updatedAt)}
          </p>
        </div>

        {/* Repository actions */}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/analysis/${repository._id}`}
            className="dl-button dl-button-secondary"
          >
            <FileText size={15} />
            Report
          </Link>

          <button
            type="button"
            onClick={onToggleHistory}
            aria-expanded={expanded}
            className="dl-button dl-button-secondary"
          >
            <History size={15} />
            History

            <ChevronDown
              size={13}
              className={expanded ? "rotate-180" : ""}
            />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onReanalyze}
            title="Re-analyze repository"
            aria-label={`Re-analyze ${repositoryName(repository)}`}
            className="dl-icon-button"
          >
            <RefreshCw
              size={17}
              className={analyzing ? "animate-spin" : ""}
            />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            title="Delete repository"
            aria-label={`Delete ${repositoryName(repository)}`}
            className="dl-icon-button text-[var(--dl-error)]"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>

      {expanded && (
        <RepositoryHistory repositoryId={repository._id} />
      )}
    </article>
  );
}

/* ========================================
   Loading State
   ======================================== */

function LoadingState() {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 py-20"
    >
      <Loader2
        size={28}
        className="animate-spin text-[var(--dl-accent)]"
      />

      <p className="text-sm text-[var(--dl-text-muted)]">
        Loading repositories...
      </p>
    </div>
  );
}

/* ========================================
   Empty State
   ======================================== */

function EmptyState({ filtered, onReset }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)]">
        {filtered ? (
          <Search size={28} />
        ) : (
          <FolderGit2 size={28} />
        )}
      </div>

      <h2 className="text-lg font-semibold">
        {filtered
          ? "No matching repositories"
          : "No repositories analyzed yet"}
      </h2>

      <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--dl-text-muted)]">
        {filtered
          ? "Try changing your search or language filter."
          : "Analyze a GitHub repository to start building your engineering analysis history."}
      </p>

      {filtered ? (
        <button
          type="button"
          onClick={onReset}
          className="dl-button dl-button-secondary mt-5"
        >
          Clear filters
        </button>
      ) : (
        <Link
          to="/analyze"
          className="dl-button dl-button-primary mt-5"
        >
          <Plus size={16} />
          Analyze repository
        </Link>
      )}
    </div>
  );
}

/* ========================================
   Error Banner
   ======================================== */

function ErrorBanner({ message, onDismiss, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[var(--dl-error)] bg-[var(--dl-error-bg)] p-4"
    >
      <div className="flex flex-1 items-start gap-2 text-sm text-[var(--dl-error)]">
        <AlertCircle size={18} className="shrink-0" />
        {message}
      </div>

      <div className="flex gap-3 text-xs">
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        )}

        {onDismiss && (
          <button type="button" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

/* ========================================
   Pagination
   ======================================== */

function Pagination({ page, totalPages, total, onChange }) {
  if (!total) return null;

  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--dl-border)] p-4">
      <p className="text-xs text-[var(--dl-text-muted)]">
        Showing {start}–{end} of {total} repositories
      </p>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="dl-icon-button"
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </button>

        <span className="text-xs">
          Page {page} of {totalPages}
        </span>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="dl-icon-button"
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

/* ========================================
   Main Repositories Page
   ======================================== */

export default function RepositoriesPage() {
  const navigate = useNavigate();

  const [repositories, setRepositories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("ALL");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);

  const [expandedId, setExpandedId] = useState(null);
  const [busyAction, setBusyAction] = useState(null);

  const actionLock = useRef(false);

  /* ========================================
     Load Repositories
     ======================================== */

  useEffect(() => {
    const controller = new AbortController();

    async function loadRepositories() {
      setLoading(true);
      setError("");

      try {
        const result = await repositoryAPI.getAll({
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        setRepositories(normalizeRepositories(result));
      } catch (requestError) {
        if (
          !controller.signal.aborted &&
          !isRequestCancelled(requestError)
        ) {
          setError(
  requestError.message ||
  "Unable to load analysis history."
);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRepositories();

    return () => controller.abort();
  }, [reloadCount]);

  /* ========================================
     Available Languages
     ======================================== */

  const languages = useMemo(
    () =>
      [...new Set(
        repositories
          .map((repository) => repository.language)
          .filter(Boolean)
      )].sort(),
    [repositories]
  );

  /* ========================================
     Search, Filter and Sort
     ======================================== */

  const filteredRepositories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return repositories
      .filter((repository) => {
        if (
          language !== "ALL" &&
          repository.language !== language
        ) {
          return false;
        }

        if (!query) return true;

        return [
          repository.owner,
          repositoryName(repository),
          repository.githubUrl,
          repository.language,
        ].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const dateA = Date.parse(a.updatedAt) || 0;
        const dateB = Date.parse(b.updatedAt) || 0;

        const scoreA = getRepositoryScore(a);
        const scoreB = getRepositoryScore(b);

        switch (sort) {
          case "oldest":
            return dateA - dateB;

          case "highest":
          case "lowest":
            if (scoreA === null && scoreB === null) return 0;
            if (scoreA === null) return 1;
            if (scoreB === null) return -1;

            return sort === "highest"
              ? scoreB - scoreA
              : scoreA - scoreB;

          case "name":
            return repositoryName(a).localeCompare(
              repositoryName(b)
            );

          default:
            return dateB - dateA;
        }
      });
  }, [repositories, search, language, sort]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRepositories.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleRepositories = filteredRepositories.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  /* ========================================
     Reset Filters
     ======================================== */

  function resetFilters() {
    setSearch("");
    setLanguage("ALL");
    setSort("recent");
    setPage(1);
  }

  function refreshRepositories() {
    setReloadCount((count) => count + 1);
  }

  /* ========================================
     Re-analyze Repository
     ======================================== */

  async function handleReanalyze(repository) {
    if (actionLock.current) return;

    const confirmed = window.confirm(
      `Start a new analysis of ${repositoryName(repository)}? ` +
      "This will consume an analysis request."
    );

    if (!confirmed) return;

    actionLock.current = true;

    setBusyAction({
      id: repository._id,
      type: "analyze",
    });

    setActionError("");

    try {
      const result = await repositoryAPI.reanalyze(
        repository._id
      );

      const reviewId = result?.review?._id;

      if (!reviewId) {
        throw new Error("No analysis report ID was returned.");
      }

      navigate(`/analysis/${reviewId}`);
    } catch (requestError) {
  if (isRequestCancelled(requestError)) {
    return;
  }

  setActionError(
    requestError.message || "Re-analysis failed."
  );
} finally {
  actionLock.current = false;
  setBusyAction(null);
}
  }

  /* ========================================
     Delete Repository
     ======================================== */

  async function handleDelete(repository) {
    if (actionLock.current) return;

    const confirmed = window.confirm(
      `Remove ${repositoryName(repository)} from DevLens? ` +
      "Associated analysis history may also be deleted. " +
      "Your original GitHub repository will not be affected."
    );

    if (!confirmed) return;

    actionLock.current = true;

    setBusyAction({
      id: repository._id,
      type: "delete",
    });

    setActionError("");

    try {
      await repositoryAPI.delete(repository._id);

      setRepositories((current) =>
        current.filter(
          (item) => item._id !== repository._id
        )
      );

      setExpandedId((current) =>
        current === repository._id ? null : current
      );
    } catch (requestError) {
  if (isRequestCancelled(requestError)) {
    return;
  }

  setActionError(
    requestError.message || "Repository deletion failed."
  );
} finally {
  actionLock.current = false;
  setBusyAction(null);
}
  }

  /* ========================================
     Main Rendering
     ======================================== */

  return (
    <Layout>
      <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 text-[var(--dl-text)] sm:px-6">

        <PageHeader
          loading={loading}
          onRefresh={refreshRepositories}
        />

        {error && (
          <ErrorBanner
            message={error}
            onRetry={refreshRepositories}
          />
        )}

        {actionError && (
          <ErrorBanner
            message={actionError}
            onDismiss={() => setActionError("")}
          />
        )}

        {busyAction && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface)] p-4"
          >
            <Loader2
              size={18}
              className="animate-spin text-[var(--dl-accent)]"
            />

            <p className="text-sm">
              {busyAction.type === "analyze"
                ? "Repository analysis is running. Please wait..."
                : "Removing repository..."}
            </p>
          </div>
        )}

        {!loading && !error && (
          <RepositoryStatistics
            repositories={repositories}
          />
        )}

        <section className="dl-panel overflow-hidden">

          <div className="flex items-center justify-between gap-3 border-b border-[var(--dl-border)] p-5">
            <div>
              <h2 className="font-semibold">
                Repository history
              </h2>

              <p className="mt-1 text-xs text-[var(--dl-text-muted)]">
                Browse saved repositories and their analysis reports.
              </p>
            </div>

            {!error && (
              <span className="rounded-md border border-[var(--dl-border)] px-2.5 py-1 text-xs">
                {repositories.length} repositories
              </span>
            )}
          </div>

          <RepositoryFilters
            search={search}
            setSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            language={language}
            setLanguage={(value) => {
              setLanguage(value);
              setPage(1);
            }}
            sort={sort}
            setSort={(value) => {
              setSort(value);
              setPage(1);
            }}
            languages={languages}
            onReset={resetFilters}
          />

          {loading ? (
            <LoadingState />
          ) : error ? (
            <div className="p-8 text-center text-sm text-[var(--dl-text-muted)]">
              Repository data is currently unavailable.
            </div>
          ) : visibleRepositories.length === 0 ? (
            <EmptyState
              filtered={repositories.length > 0}
              onReset={resetFilters}
            />
          ) : (
            <>
              {visibleRepositories.map((repository) => (
                <RepositoryRow
                  key={repository._id}
                  repository={repository}
                  busy={Boolean(busyAction)}
                  analyzing={
                    busyAction?.id === repository._id &&
                    busyAction?.type === "analyze"
                  }
                  expanded={expandedId === repository._id}
                  onToggleHistory={() =>
                    setExpandedId((current) =>
                      current === repository._id
                        ? null
                        : repository._id
                    )
                  }
                  onReanalyze={() =>
                    handleReanalyze(repository)
                  }
                  onDelete={() =>
                    handleDelete(repository)
                  }
                />
              ))}

              <Pagination
                page={currentPage}
                totalPages={totalPages}
                total={filteredRepositories.length}
                onChange={setPage}
              />
            </>
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--dl-border)] py-4 text-xs text-[var(--dl-text-muted)]">
          <span>
            DevLens — Repository Management
          </span>

          <span>
            Scores are AI-assisted estimates when available. Static-only reports are not scored.
          </span>
        </footer>

      </div>
    </Layout>
  );
}
