
import {
  useState,
  useRef,
} from "react";

import {
  useEffect,
  useMemo,
} from "react";

import {
  Link,
  useParams,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  ExternalLink,
  FileCode2,
  FileText,
  GitBranch,
  GitCommit,
  Github,
  Layers3,
  ListChecks,
  Loader2,
  Network,
  RefreshCw,
  Search,
  Shield,
  Target,
  Workflow,
} from "lucide-react";

import Layout from "../components/Layout";

import CodeExplorer from "../components/CodeExplorer";
import ExecutionFlow from "../components/ExecutionFlow";
import ArchitecturePage from "./ArchitecturePage";
import ReportsPage from "./ReportsPage";

import {
  analysisAPI,
  repositoryAPI,
  isRequestCancelled,
} from "../services/api";

/* ========================================
   Workspace Configuration
   ======================================== */

const TABS = [
  {
    id: "overview",
    label: "Overview",
    icon: Activity,
  },
  {
    id: "code",
    label: "Code Explorer",
    icon: Code2,
  },
  {
    id: "findings",
    label: "Code Findings",
    icon: AlertTriangle,
  },
  {
    id: "security",
    label: "Security",
    icon: Shield,
  },
  {
    id: "execution",
    label: "Execution Flow",
    icon: Workflow,
  },
  {
    id: "architecture",
    label: "Architecture",
    icon: Network,
  },
  {
    id: "roadmap",
    label: "Fix Roadmap",
    icon: ListChecks,
  },
  {
    id: "reports",
    label: "Reports",
    icon: FileText,
  },
];

const SEVERITIES = [
  "ALL",
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
  "UNKNOWN",
];

const SEVERITY_COLORS = {
  CRITICAL: "#ef4444",
  HIGH: "#f87171",
  MEDIUM: "#fbbf24",
  LOW: "#60a5fa",
  INFO: "#94a3b8",
  UNKNOWN: "#94a3b8",
};

/* ========================================
   Utility Functions
   ======================================== */

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function getScore(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  )
    ? Math.round(value)
    : null;
}

function getAIAnalysisState(review) {
  const stats = review.analysisStats || {};

  const totalBatches =
    stats.aiTotalBatchCount;

  const completedBatches =
    stats.aiCompletedBatchCount;

  const staticOnly =
    review.analysisMethod === "static-only";

  const partial =
    review.status === "partial";

  let coverage = null;

  if (
    Number.isFinite(totalBatches) &&
    totalBatches > 0 &&
    Number.isFinite(completedBatches)
  ) {
    coverage = Math.max(
      0,
      Math.min(
        100,
        (completedBatches / totalBatches) * 100
      )
    );
  } else {
    coverage = getScore(
      stats.aiCoveragePercentage
    );
  }

  if (staticOnly) {
    coverage = 0;
  }

  return {
    staticOnly,
    partial,
    coverage,
    totalBatches,
    completedBatches,
    incomplete:
      staticOnly ||
      partial ||
      (coverage !== null && coverage < 100),

    methodLabel: staticOnly
      ? "Static analysis only"
      : review.analysisMethod ===
          "static-and-ai-assisted"
        ? "Static and AI-assisted analysis"
        : "Analysis method not recorded",
  };
}

function getPerformanceScoreLabel(review) {
  if (getScore(review.performanceScore) === null) {
    return "Score unavailable";
  }

  switch (review.performanceScoreMethod) {
    case "static-performance-risk-index":
      return "Static performance estimate";

    case "ai-estimate":
      return "AI-assisted estimate";

    default:
      return "Calculation method not recorded";
  }
}

function scoreColor(value) {
  const score = getScore(value);

  if (score === null) {
    return "var(--dl-text-muted)";
  }

  if (score >= 80) {
    return "var(--dl-success)";
  }

  if (score >= 60) {
    return "var(--dl-warning)";
  }

  return "var(--dl-error)";
}

function formatNumber(value) {
  return Number.isFinite(value)
    ? value.toLocaleString()
    : "—";
}

function formatDate(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString();
}

function normalizeSeverity(value) {
  const severity = String(
    value || "UNKNOWN"
  ).toUpperCase();

  return SEVERITIES.includes(severity) &&
    severity !== "ALL"
    ? severity
    : "UNKNOWN";
}

function getIssueFile(issue) {
  return issue.file || issue.filePath || "";
}

function getIssueLine(issue) {
  return issue.line ?? issue.lineNumber ?? null;
}

function isSecurityIssue(issue) {
  const category = String(
    issue.category || ""
  ).toLowerCase();

  return [
    "security",
    "vulnerability",
    "authentication",
    "authorization",
  ].some((item) => category.includes(item));
}

function getSafeGithubUrl(value) {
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
    // Invalid repository URL.
  }

  return null;
}

/* ========================================
   Backend Response Normalization
   ======================================== */

function normalizeReview(review) {
  const sourceFiles = asArray(
    review.sourceFiles
  ).map((file) => ({
    ...file,

    path: file.path || "",

    name:
      file.name ||
      file.path?.split("/").pop() ||
      "Unknown file",

    language: file.language || "Unknown",

    content:
      typeof file.content === "string"
        ? file.content
        : "",

    functions: asArray(file.functions),

    classes: asArray(file.classes),

    imports: asArray(file.imports),

    exports: asArray(file.exports),

    explanations: asArray(file.explanations),

    explanation: {
      beginner:
        file.explanation?.beginner ||
        file.beginnerExplanation ||
        "",

      intermediate:
        file.explanation?.intermediate ||
        file.intermediateExplanation ||
        "",

      advanced:
        file.explanation?.advanced ||
        file.advancedExplanation ||
        "",
    },
  }));

  const issues = asArray(review.issues).map(
    (issue) => ({
      ...issue,

      file: getIssueFile(issue),

      filePath: getIssueFile(issue),

      line: getIssueLine(issue),

      lineNumber: getIssueLine(issue),

      severity: normalizeSeverity(
        issue.severity
      ),

      suggestedCode:
        issue.suggestedCode ||
        issue.improvedCode ||
        "",

      improvedCode:
        issue.improvedCode ||
        issue.suggestedCode ||
        "",
    })
  );

  return {
    ...review,

    repository:
      review.repository &&
      typeof review.repository === "object"
        ? review.repository
        : {},

    sourceFiles,

    issues,

    recommendations:
      asArray(review.recommendations),

    strengths: asArray(review.strengths),

    suggestions: asArray(review.suggestions),

    analyzedFiles: asArray(review.analyzedFiles),

    executionFlows: asArray(
      review.executionFlows
    ),

    architecture: review.architecture || {},

    analysisStats: review.analysisStats || {},

    limitations: [
      ...new Set([
        ...asArray(review.limitations),

        ...asArray(
          review.analysisStats?.limitations
        ),

        ...asArray(
          review.analysisMetadata?.limitations
        ),
      ]),
    ],
  };
}

/* ========================================
   Loading State
   ======================================== */

function LoadingState() {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-4"
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={30}
        className="animate-spin text-[var(--dl-accent)]"
      />

      <h2 className="text-lg font-semibold">
        Loading analysis report
      </h2>

      <p className="text-sm text-[var(--dl-text-muted)]">
        Retrieving your saved repository analysis.
      </p>
    </div>
  );
}

/* ========================================
   Error State
   ======================================== */

function ErrorState({ message, onRetry }) {
  return (
    <div className="mx-auto max-w-lg py-20">
      <div className="dl-panel p-8 text-center">
        <AlertCircle
          size={36}
          className="mx-auto mb-5 text-[var(--dl-error)]"
        />

        <h2 className="text-xl font-semibold">
          Analysis unavailable
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="dl-button dl-button-primary"
          >
            <RefreshCw size={16} />
            Retry
          </button>

          <Link
            to="/repositories"
            className="dl-button dl-button-secondary"
          >
            <ArrowLeft size={16} />
            Repository history
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Empty State
   ======================================== */

function EmptyState({
  icon: Icon = FileCode2,
  title,
  description,
}) {
  return (
    <div className="dl-panel flex flex-col items-center px-6 py-14 text-center">
      <Icon
        size={34}
        className="mb-4 text-[var(--dl-text-muted)]"
      />

      <h3 className="font-semibold">
        {title}
      </h3>

      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--dl-text-muted)]">
        {description}
      </p>
    </div>
  );
}

/* ========================================
   Section Header
   ======================================== */

function SectionHeader({
  title,
  description,
  action,
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">
          {title}
        </h2>

        {description && (
          <p className="mt-1 text-sm text-[var(--dl-text-muted)]">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  );
}

/* ========================================
   Severity Badge
   ======================================== */

function SeverityBadge({ severity }) {
  const level = normalizeSeverity(severity);

  const color = SEVERITY_COLORS[level];

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold"
      style={{
        color,
        borderColor: `${color}40`,
        backgroundColor: `${color}12`,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
      />

      {level}
    </span>
  );
}

/* ========================================
   Score Card
   ======================================== */


function ScoreCard({
  label,
  value,
  icon: Icon,
  methodLabel = "AI-assisted estimate",
}) {
  const score = getScore(value);
  const color = scoreColor(score);

  return (
    <div className="dl-panel p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--dl-text-secondary)]">
          {label}
        </span>

        <Icon
          size={17}
          className="text-[var(--dl-text-muted)]"
        />
      </div>

      <div className="mt-4 flex items-baseline gap-1">
        <span
          className="text-3xl font-semibold tabular-nums"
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

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--dl-border)]">
        {score !== null && (
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${score}%`,
              backgroundColor: color,
            }}
          />
        )}
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-[var(--dl-text-muted)]">
        {score === null
          ? "Score unavailable"
          : methodLabel}
      </p>
    </div>
  );
}

/* ========================================
   Workspace Header
   ======================================== */

function WorkspaceHeader({
  review,
  reanalyzing,
  onReanalyze,
  onOpenReport,
}) {
  const repository = review.repository;

  const githubUrl = getSafeGithubUrl(
    repository.githubUrl
  );

  return (
    <div className="space-y-5">
      <Link
        to="/repositories"
        className="inline-flex items-center gap-2 text-sm text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
      >
        <ArrowLeft size={15} />
        Repository history
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface)]">
            <Github size={25} />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-[var(--dl-text-muted)]">
              Repository analysis
            </p>

            <h1 className="mt-1 break-all text-2xl font-semibold tracking-tight">
              {repository.owner
                ? `${repository.owner}/`
                : ""}

              {repository.repoName ||
                repository.name ||
                "Repository"}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--dl-text-muted)]">
              <span className="flex items-center gap-1.5">
                <GitBranch size={14} />

                {review.branch ||
                  repository.defaultBranch ||
                  "Branch unavailable"}
              </span>

              <span className="flex items-center gap-1.5">
                <GitCommit size={14} />

                {review.commitReference
                  ? review.commitReference.slice(0, 8)
                  : "Commit unavailable"}
              </span>

              <span>
                {formatDate(review.createdAt)}
              </span>

              <span>
                {repository.language ||
                  review.primaryLanguage ||
                  "Unknown language"}
              </span>
            </div>

            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-[var(--dl-accent)] hover:underline"
              >
                View on GitHub
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReanalyze}
            disabled={
              reanalyzing ||
              !repository._id
            }
            className="dl-button dl-button-secondary"
          >
            <RefreshCw
              size={15}
              className={
                reanalyzing
                  ? "animate-spin"
                  : ""
              }
            />

            {reanalyzing
  ? "Analyzing..."
  : "Analyze Latest Version"}
          </button>

          <button
            type="button"
            onClick={onOpenReport}
            className="dl-button dl-button-primary"
          >
            <FileText size={15} />
            Technical report
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span
          className="rounded-md border border-[var(--dl-border)] bg-[var(--dl-surface)] px-2.5 py-1 text-xs capitalize"
        >
          {review.status || "Unknown status"}
        </span>

        <span className="text-xs text-[var(--dl-text-muted)]">
  {getAIAnalysisState(review).methodLabel}
</span>
      </div>
    </div>
  );
}

/* ========================================
   Workspace Tabs
   ======================================== */

function WorkspaceTabs({
  activeTab,
  onChange,
  issueCount,
}) {
  return (
    <nav
      aria-label="Analysis workspace"
      className="overflow-x-auto border-b border-[var(--dl-border)]"
    >
      <div className="flex min-w-max items-center gap-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;

          const active =
            activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={
                active ? "page" : undefined
              }
              className={[
                "flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3.5 text-sm transition-colors",

                active
                  ? "border-[var(--dl-accent)] text-[var(--dl-accent)]"
                  : "border-transparent text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]",
              ].join(" ")}
            >
              <Icon size={16} />

              {tab.label}

              {tab.id === "findings" && (
                <span className="rounded bg-[var(--dl-surface-hover)] px-1.5 py-0.5 text-[10px]">
                  {issueCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ========================================
   Repository Metrics
   ======================================== */

function RepositoryMetrics({ review }) {
  const stats = review.analysisStats;

  const items = [
    {
      label: "Analyzed files",

      value:
        stats.analyzedFileCount ??
        review.analyzedFiles.length,
    },
    {
      label: "Skipped files",

      value: stats.skippedFileCount,
    },
    {
      label: "Lines of code",

      value: stats.codeLines,
    },
    {
      label: "Functions detected",

      value: stats.functionCount,
    },
    {
      label: "Classes detected",

      value: stats.classCount,
    },
    {
      label: "API endpoints",

      value: stats.endpointCount,
    },
    {
      label: "Execution flows",

      value: review.executionFlows.length,
    },
    {
      label: "Total findings",

      value: review.issues.length,
    },
  ];

  return (
    <div className="dl-panel p-5">
      <SectionHeader
        title="Repository metrics"
        description="Measurements from the analyzed source selection."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-[var(--dl-border-subtle)] bg-[var(--dl-surface-secondary)] p-4"
          >
            <p className="text-xs text-[var(--dl-text-muted)]">
              {item.label}
            </p>

            <p className="mt-2 text-xl font-semibold tabular-nums">
              {formatNumber(item.value)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================
   Severity Distribution
   ======================================== */

function SeverityDistribution({
  issues,
  onViewFindings,
}) {
  const counts = SEVERITIES
    .filter((severity) => severity !== "ALL")
    .map((severity) => ({
      severity,

      count: issues.filter(
        (issue) => issue.severity === severity
      ).length,
    }));

  return (
    <div className="dl-panel p-5">
      <SectionHeader
        title="Finding distribution"
        description="Potential issues grouped by severity."
      />

      <div className="space-y-4">
        {counts.map(({ severity, count }) => (
          <div key={severity}>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span
                style={{
                  color:
                    SEVERITY_COLORS[severity],
                }}
              >
                {severity}
              </span>

              <span className="tabular-nums">
                {count}
              </span>
            </div>

            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--dl-border)]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${
                    issues.length
                      ? count / issues.length * 100
                      : 0
                  }%`,

                  backgroundColor:
                    SEVERITY_COLORS[severity],
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onViewFindings}
        className="dl-button dl-button-secondary mt-5 w-full"
      >
        Explore findings
        <ArrowRight size={15} />
      </button>
    </div>
  );
}

/* ========================================
   Programming Language Distribution
   ======================================== */

function LanguageDistribution({ review }) {
  const languages = useMemo(() => {
    const map = new Map();

    for (const file of review.sourceFiles) {
      const language =
        file.language || "Unknown";

      map.set(
        language,
        (map.get(language) || 0) + 1
      );
    }

    return [...map.entries()]
      .map(([name, count]) => ({
        name,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [review.sourceFiles]);

  const colors = [
    "#83d6b0",
    "#60a5fa",
    "#c4b5fd",
    "#fbbf24",
    "#f87171",
    "#94a3b8",
  ];

  return (
    <div className="dl-panel p-5">
      <SectionHeader
        title="Programming languages"
        description="Distribution by analyzed file count."
      />

      {!languages.length ? (
        <p className="py-6 text-sm text-[var(--dl-text-muted)]">
          Language details are unavailable in
          this report.
        </p>
      ) : (
        <>
          <div className="mb-6 flex h-3 overflow-hidden rounded-full bg-[var(--dl-border)]">
            {languages.map((language, index) => (
              <div
                key={language.name}
                title={`${language.name}: ${language.count} files`}
                style={{
                  width: `${
                    language.count /
                    review.sourceFiles.length *
                    100
                  }%`,

                  backgroundColor:
                    colors[index % colors.length],
                }}
              />
            ))}
          </div>

          <div className="space-y-4">
            {languages.map((language, index) => (
              <div
                key={language.name}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        colors[index % colors.length],
                    }}
                  />

                  {language.name}
                </div>

                <span className="text-xs text-[var(--dl-text-muted)]">
                  {language.count} files
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ========================================
   Analysis Coverage
   ======================================== */
function AIAnalysisStatus({ review }) {
  const {
    staticOnly,
    partial,
    coverage,
    totalBatches,
    completedBatches,
    incomplete,
    methodLabel,
  } = getAIAnalysisState(review);

  const Icon = incomplete
    ? AlertTriangle
    : Activity;

  const color = incomplete
    ? "var(--dl-warning)"
    : "var(--dl-accent)";

  const statusLabel = staticOnly
    ? "Static-only analysis"
    : partial
      ? "Partial analysis"
      : incomplete
        ? "Limited AI coverage"
        : "Analysis status";

  const description = staticOnly
    ? "AI review is currently unavailable or its usage limit has been reached. Available static analysis results have been retained."
    : incomplete
      ? "This report contains incomplete analysis results. Findings and scores represent only the reviewed source selection."
      : "This report contains the available repository analysis results. Findings require developer verification.";

  const features = [
    {
      label: "Source code explorer",
      available: review.sourceFiles.length > 0,
    },
    {
      label: "Architecture analysis",
      available:
        asArray(review.architecture?.nodes)
          .length > 0,
    },
    {
      label: "Execution flow",
      available:
        review.executionFlows.length > 0,
    },
    {
      label: "AI quality score",
      available:
        !staticOnly &&
        getScore(review.overallScore) !== null,
    },
  ];

  return (
    <section className="dl-panel space-y-5 p-5">

      <div className="flex items-start gap-3">

        <Icon
          size={22}
          className="mt-0.5 shrink-0"
          style={{ color }}
        />

        <div className="min-w-0 flex-1">

          <div className="flex flex-wrap items-center gap-3">

            <h2 className="font-semibold">
              {statusLabel}
            </h2>

            <span
              className="rounded-md border px-2.5 py-1 text-xs"
              style={{ color, borderColor: color }}
            >
              {methodLabel}
            </span>

          </div>

          <p className="mt-2 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
            {description}
          </p>

        </div>

      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

        {features.map((feature) => (
          <div
            key={feature.label}
            className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4"
          >

            <p className="text-xs text-[var(--dl-text-muted)]">
              {feature.label}
            </p>

            <div className="mt-3 flex items-center gap-2">

              {feature.available ? (
                <CheckCircle2
                  size={16}
                  className="text-[var(--dl-success)]"
                />
              ) : (
                <AlertCircle
                  size={16}
                  className="text-[var(--dl-text-muted)]"
                />
              )}

              <span
                className="text-sm font-medium"
                style={{
                  color: feature.available
                    ? "var(--dl-success)"
                    : "var(--dl-text-muted)",
                }}
              >
                {feature.available
                  ? "Available"
                  : "Unavailable"}
              </span>

            </div>

          </div>
        ))}

      </div>

      <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">

        <div className="flex items-center justify-between gap-3">

          <p className="text-sm font-medium">
            AI review batch coverage
          </p>

          <span
            className="text-xl font-semibold tabular-nums"
            style={{ color }}
          >
            {coverage === null
              ? "N/A"
              : `${Number(coverage.toFixed(1))}%`}
          </span>

        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--dl-border)]">

          {coverage !== null && (
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${coverage}%`,
                backgroundColor: color,
              }}
            />
          )}

        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">

          {Number.isFinite(totalBatches) &&
          Number.isFinite(completedBatches)
            ? `${completedBatches} of ${totalBatches} AI review batches completed.`
            : "AI batch statistics are unavailable."}

        </p>

        <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
          Batch coverage is not repository-wide
          code coverage or automated test coverage.
        </p>

      </div>

      {incomplete && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--dl-border)] p-3 text-xs leading-relaxed text-[var(--dl-warning)]">

          <AlertCircle
            size={16}
            className="shrink-0"
          />

          Missing findings or scores do not
          establish that the repository is secure,
          defect-free or production-ready.

        </div>
      )}

    </section>
  );
}

function useAIAvailability(enabled, refreshKey = 0) {
  const [availability, setAvailability] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [deadline, setDeadline] =
    useState(null);

  const [now, setNow] =
    useState(Date.now());

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let refreshTimer;

    const controller = new AbortController();

    async function checkAvailability() {
      try {
        const result =
          await repositoryAPI.getAIAvailability({
            signal: controller.signal,
          });

        if (!active) return;

        if (typeof result?.canResume !== "boolean") {
          throw new Error(
            "Invalid AI availability response."
          );
        }

        const receivedAt = Date.now();

        const retryAfterMs = Math.max(
          0,
          Number(result.retryAfterMs) || 0
        );

        setAvailability(result);
        setError("");
        setNow(receivedAt);

        setDeadline(
          retryAfterMs > 0
            ? receivedAt + retryAfterMs
            : null
        );

        const refreshDelay =
          retryAfterMs > 0
            ? Math.max(
                1000,
                Math.min(retryAfterMs, 15000)
              )
            : 15000;

        refreshTimer = setTimeout(
          checkAvailability,
          refreshDelay
        );
      } catch (requestError) {
        if (
          !active ||
          isRequestCancelled(requestError)
        ) {
          return;
        }

        setAvailability(null);
        setDeadline(null);

        setError(
          "Unable to verify AI provider availability."
        );

        refreshTimer = setTimeout(
          checkAvailability,
          15000
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    setLoading(true);
    setAvailability(null);
    setDeadline(null);
    setError("");

    checkAvailability();

    const countdownTimer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      active = false;

      controller.abort();

      clearTimeout(refreshTimer);
      clearInterval(countdownTimer);
    };
  }, [enabled, refreshKey]);

  const remainingSeconds =
    deadline === null
      ? 0
      : Math.max(
          0,
          Math.ceil((deadline - now) / 1000)
        );

  const hours = Math.floor(
    remainingSeconds / 3600
  );

  const minutes = Math.floor(
    (remainingSeconds % 3600) / 60
  );

  const seconds = remainingSeconds % 60;

  const pad = (value) =>
    String(value).padStart(2, "0");

  const countdown =
    hours > 0
      ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(minutes)}:${pad(seconds)}`;

  return {
    availability,
    loading,
    error,
    remainingSeconds,
    countdown,

    canResume:
      enabled &&
      !loading &&
      !error &&
      availability?.canResume === true,
  };
}


/* ========================================
   Resume AI Analysis
   ======================================== */

function ResumeAnalysisPanel({
  review,
  resuming,
  reanalyzing,
  onResume,
  availabilityRefreshKey = 0,
}) {
  const stats = review.analysisStats || {};

  const {
    coverage,
    totalBatches,
    completedBatches,
    staticOnly,
  } = getAIAnalysisState(review);

  const hasBatchStats =
    Number.isInteger(totalBatches) &&
    totalBatches > 0 &&
    Number.isInteger(completedBatches) &&
    completedBatches >= 0;

  const remainingBatches = hasBatchStats
    ? Math.max(0, totalBatches - completedBatches)
    : null;

  const cachedBatches =
    stats.aiCachedBatchCount ?? null;

  const freshBatches =
    stats.aiFreshBatchCount ?? null;

  const completed =
    review.aiAnalysisStatus === "completed" ||
    (
      hasBatchStats &&
      completedBatches >= totalBatches
    );

  const canResume =
    Boolean(review._id) &&
    !completed &&
    (
      staticOnly ||
      review.status === "partial" ||
      ["partial", "failed", "skipped"].includes(
        review.aiAnalysisStatus
      ) ||
      remainingBatches > 0
    );

  /* ========================================
     Live AI Availability
     ======================================== */

  const {
    availability,
    loading: availabilityLoading,
    error: availabilityError,
    remainingSeconds,
    countdown,
    canResume: providerCanResume,
  } = useAIAvailability(
    canResume && !resuming && !reanalyzing,
    `${review._id}:${availabilityRefreshKey}`
  );

  const providers = asArray(
    availability?.providers
  );

  const busy = resuming || reanalyzing;

  const resumeDisabled =
    busy ||
    availabilityLoading ||
    Boolean(availabilityError) ||
    !providerCanResume;

  const metrics = [
    {
      label: "Completed",
      value: completedBatches,
      color: "var(--dl-success)",
    },
    {
      label: "Cached",
      value: cachedBatches,
      color: "var(--dl-accent)",
    },
    {
      label: "Newly analyzed",
      value: freshBatches,
      color: "var(--dl-info)",
    },
    {
      label: "Remaining",
      value: remainingBatches,
      color: "var(--dl-warning)",
    },
  ];

  function getProviderName(provider) {
    switch (provider) {
      case "gemini":
        return "Google Gemini";

      case "groq":
        return "Groq";

      default:
        return provider || "Unknown provider";
    }
  }

  function getProviderStatus(provider) {
    if (!provider.configured) {
      return {
        label: "Not configured",
        color: "var(--dl-text-muted)",
      };
    }

    if (provider.available) {
      return {
        label: "Available",
        color: "var(--dl-success)",
      };
    }

    if (provider.status === "cooldown") {
      return {
        label: "Cooldown",
        color: "var(--dl-warning)",
      };
    }

    return {
      label: "Unavailable",
      color: "var(--dl-error)",
    };
  }

  function getResumeButtonLabel() {
    if (resuming) {
      return "Resuming analysis...";
    }

    if (reanalyzing) {
      return "Analysis in progress...";
    }

    if (availabilityLoading) {
      return "Checking AI availability...";
    }

    if (availabilityError) {
      return "Availability check failed";
    }

    if (!providerCanResume) {
      return remainingSeconds > 0
        ? `Available to retry in ${countdown}`
        : "Resume temporarily unavailable";
    }

    return "Resume Analysis";
  }

  return (
    <section className="dl-panel space-y-5 p-5">

      {/* ========================================
          Header
          ======================================== */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div className="flex items-start gap-3">

          {completed ? (
            <CheckCircle2
              size={23}
              className="shrink-0 text-[var(--dl-success)]"
            />
          ) : (
            <Activity
              size={23}
              className="shrink-0 text-[var(--dl-accent)]"
            />
          )}

          <div>
            <h2 className="font-semibold">
              AI Analysis Progress
            </h2>

            <p className="mt-1 text-xs text-[var(--dl-text-muted)]">
              Incremental repository code review
            </p>
          </div>

        </div>

        <span
          className="rounded-md border border-[var(--dl-border)] px-3 py-1 text-xs font-medium"
          style={{
            color: completed
              ? "var(--dl-success)"
              : "var(--dl-warning)",
          }}
        >
          {completed
            ? "AI review completed"
            : busy
              ? "Analysis in progress"
              : staticOnly
                ? "AI review unavailable"
                : "Incomplete AI review"}
        </span>

      </div>

      {/* ========================================
          Progress Bar
          ======================================== */}

      <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">

        <div className="flex flex-wrap items-end justify-between gap-3">

          <div>
            <p className="text-3xl font-semibold tabular-nums text-[var(--dl-accent)]">
              {coverage === null
                ? "N/A"
                : `${Number(coverage.toFixed(1))}%`}
            </p>

            <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
              AI batch coverage
            </p>
          </div>

          <p className="text-xs text-[var(--dl-text-secondary)]">
            {hasBatchStats
              ? `${completedBatches} of ${totalBatches} batches completed`
              : "Batch statistics unavailable"}
          </p>

        </div>

        <div
          className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--dl-border)]"
          role="progressbar"
          aria-label="AI batch coverage"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={coverage ?? undefined}
        >
          <div
            className="h-full rounded-full bg-[var(--dl-accent)] transition-all duration-500"
            style={{
              width: `${coverage ?? 0}%`,
            }}
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
          Coverage represents AI review batches
          from selected source files, not the
          entire repository or automated tests.
        </p>

      </div>

      {/* ========================================
          Batch Statistics
          ======================================== */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4"
          >
            <p className="text-xs text-[var(--dl-text-muted)]">
              {metric.label}
            </p>

            <p
              className="mt-2 text-2xl font-semibold tabular-nums"
              style={{
                color: metric.color,
              }}
            >
              {formatNumber(metric.value)}
            </p>

          </div>
        ))}

      </div>

      {/* ========================================
          Completed State
          ======================================== */}

      {completed ? (

        <div className="flex items-start gap-3 rounded-lg border border-[var(--dl-border)] p-4">

          <CheckCircle2
            size={19}
            className="shrink-0 text-[var(--dl-success)]"
          />

          <div>

            <p className="text-sm font-medium">
              Selected AI review batches completed
            </p>

            <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              All planned AI review batches for
              this source selection are complete.
              Findings and scores still require
              developer verification.
            </p>

          </div>

        </div>

      ) : (

        <div className="space-y-4 rounded-lg border border-[var(--dl-border)] p-4">

          {/* Resume Explanation */}

          <div className="flex items-start gap-3">

            <AlertCircle
              size={19}
              className="shrink-0 text-[var(--dl-warning)]"
            />

            <div>

              <h3 className="text-sm font-semibold">
                {staticOnly
                  ? "AI review is currently incomplete"
                  : "Continue your repository analysis"}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
                Resume analysis to process the
                remaining AI review batches.
              </p>

              <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
                Previously completed AI results
                will be reused when their cache
                is valid and the repository commit
                and analysis configuration have
                not changed.
              </p>

            </div>

          </div>

          {/* ========================================
              AI Provider Availability
              ======================================== */}

          {canResume && (

            <div className="space-y-4 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">

              <div className="flex items-center justify-between gap-3">

                <div className="flex items-center gap-2">

                  <Activity
                    size={17}
                    className="text-[var(--dl-accent)]"
                  />

                  <h4 className="text-sm font-semibold">
                    AI Provider Availability
                  </h4>

                </div>

                {!busy &&
                  !availabilityLoading &&
                  !availabilityError &&
                  availability && (

                  <span
                    className="text-xs font-medium"
                    style={{
                      color: providerCanResume
                        ? "var(--dl-success)"
                        : "var(--dl-warning)",
                    }}
                  >
                    {providerCanResume
                      ? "Ready"
                      : "Waiting"}
                  </span>

                )}

              </div>

              {/* Active Analysis */}

              {busy && (

                <div
                  role="status"
                  className="flex items-center gap-2 py-3 text-xs text-[var(--dl-accent)]"
                >

                  <Loader2
                    size={16}
                    className="animate-spin"
                  />

                  Analysis is currently running.

                </div>

              )}

              {/* Loading */}

              {!busy && availabilityLoading && (

                <div
                  role="status"
                  className="flex items-center gap-2 py-3 text-xs text-[var(--dl-text-muted)]"
                >

                  <Loader2
                    size={16}
                    className="animate-spin"
                  />

                  Checking AI provider availability...

                </div>

              )}

              {/* Availability Error */}

              {!busy && availabilityError && (

                <div
                  role="alert"
                  className="rounded-md border border-[var(--dl-warning)] p-3 text-xs leading-relaxed text-[var(--dl-warning)]"
                >

                  {availabilityError}

                  <p className="mt-2">
                    Availability will be checked
                    again automatically.
                  </p>

                </div>

              )}

              {/* Provider Status */}

              {!busy &&
                !availabilityLoading &&
                !availabilityError &&
                providers.length > 0 && (

                <div className="space-y-2">

                  {providers.map((provider) => {

                    const status =
                      getProviderStatus(provider);

                    return (

                      <div
                        key={provider.provider}
                        className="flex items-center justify-between gap-3 rounded-md border border-[var(--dl-border)] p-3"
                      >

                        <div className="flex min-w-0 items-center gap-2">

                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                status.color,
                            }}
                          />

                          <span className="text-xs font-medium">
                            {getProviderName(
                              provider.provider
                            )}
                          </span>

                        </div>

                        <span
                          className="text-xs font-medium"
                          style={{
                            color: status.color,
                          }}
                        >
                          {status.label}
                        </span>

                      </div>

                    );

                  })}

                </div>

              )}

              {/* Ready Message */}

              {!busy &&
                !availabilityLoading &&
                !availabilityError &&
                providerCanResume && (

                <div className="flex items-start gap-2 rounded-md border border-[var(--dl-border)] p-3">

                  <CheckCircle2
                    size={17}
                    className="shrink-0 text-[var(--dl-success)]"
                  />

                  <div>

                    <p className="text-xs font-medium text-[var(--dl-success)]">
                      AI provider ready
                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-[var(--dl-text-muted)]">
                      At least one AI provider is
                      eligible to process pending
                      batches.
                    </p>

                  </div>

                </div>

              )}

              {/* Live Cooldown Countdown */}

              {!busy &&
                !availabilityLoading &&
                !availabilityError &&
                !providerCanResume &&
                remainingSeconds > 0 && (

                <div className="rounded-lg border border-[var(--dl-border)] p-5 text-center">

                  <p className="text-xs text-[var(--dl-text-muted)]">
                    Next availability check in
                  </p>

                  <p className="mt-3 text-3xl font-semibold tabular-nums text-[var(--dl-warning)]">
                    {countdown}
                  </p>

                  <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
                    AI providers are temporarily
                    rate-limited or unavailable.
                    Your completed batches remain
                    preserved while their cache
                    is valid.
                  </p>

                </div>

              )}

              {/* General Unavailability */}

              {!busy &&
                !availabilityLoading &&
                !availabilityError &&
                availability &&
                !providerCanResume &&
                remainingSeconds === 0 && (

                <div className="rounded-md border border-[var(--dl-border)] p-3 text-xs leading-relaxed text-[var(--dl-warning)]">

                  {availability.message ||
                    "AI review is temporarily unavailable."}

                </div>

              )}

            </div>

          )}

          {/* ========================================
              Resume Action
              ======================================== */}

          {canResume && (

            <button
              type="button"
              onClick={onResume}
              disabled={resumeDisabled}
              className="dl-button dl-button-primary w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-60"
            >

              {busy || availabilityLoading ? (

                <Loader2
                  size={16}
                  className="animate-spin"
                />

              ) : (

                <RefreshCw size={16} />

              )}

              {getResumeButtonLabel()}

            </button>

          )}

          <p className="text-xs leading-relaxed text-[var(--dl-text-muted)]">
            Additional AI batches are processed
            subject to configured limits and
            provider availability. If the GitHub
            commit changes, a new analysis may
            be generated.
          </p>

        </div>

      )}

    </section>
  );
}

function AnalysisCoverage({ review }) {
  const stats = review.analysisStats;

  const analyzed =
    stats.analyzedFileCount ??
    review.analyzedFiles.length;

  const total = stats.totalRepositoryFiles;

  const percentage =
    Number.isFinite(total) && total > 0
      ? Math.min(
          100,
          Math.round(analyzed / total * 100)
        )
      : null;

  return (
    <div className="dl-panel p-5">
      <SectionHeader
        title="Static source coverage"
description="Selected source files compared with the reported repository file count."
      />

      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-semibold text-[var(--dl-accent)]">
            {percentage === null
              ? "—"
              : `${percentage}%`}
          </p>

          <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
            {analyzed} analyzed files
            {" / "}
            {formatNumber(total)} repository files
          </p>
        </div>

        <FileCode2
          size={28}
          className="text-[var(--dl-text-muted)]"
        />
      </div>

      <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--dl-border)]">
        {percentage !== null && (
          <div
            className="h-full rounded-full bg-[var(--dl-accent)]"
            style={{
              width: `${percentage}%`,
            }}
          />
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
        File coverage is not automated test
        coverage. Large repositories may contain
        files that were not selected for analysis.
      </p>

      {stats.treeTruncated && (
        <p className="mt-3 text-xs text-[var(--dl-warning)]">
          GitHub returned an incomplete file tree.
          Coverage may be inaccurate.
        </p>
      )}
    </div>
  );
}

/* ========================================
   Analysis Limitations
   ======================================== */

function AnalysisLimitations({ review }) {
  const [expanded, setExpanded] =
    useState(false);

  const limitations = [
    ...new Set([
      ...review.limitations,

      "AI-generated findings and scores require developer verification.",

      "Only selected repository files were analyzed.",

      "Repository code and suggested fixes were not executed.",

      "Execution flows are inferred from static source relationships.",
    ]),
  ];

  return (
    <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)]">
      <button
        type="button"
        onClick={() =>
          setExpanded((value) => !value)
        }
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 p-4 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <AlertCircle
            size={17}
            className="text-[var(--dl-warning)]"
          />

          Analysis scope and limitations
        </span>

        <ChevronDown
          size={17}
          className={[
            "transition-transform",

            expanded ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {expanded && (
        <ul className="space-y-2 border-t border-[var(--dl-border)] px-5 py-4">
          {limitations.map((item, index) => (
            <li
              key={index}
              className="flex gap-2 text-xs leading-relaxed text-[var(--dl-text-secondary)]"
            >
              <span className="text-[var(--dl-warning)]">
                •
              </span>

              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


/* ========================================
   Static Performance Analysis Panel
   ======================================== */

function PerformanceAnalysisPanel({ review }) {
  const [expanded, setExpanded] = useState(false);

  const analysis = review.performanceAnalysis;

  if (!analysis) {
    return (
      <section className="dl-panel p-5">
        <SectionHeader
          title="Performance analysis"
          description="Static source performance assessment."
        />

        <div className="flex items-start gap-3 rounded-lg border border-[var(--dl-border)] p-4">
          <AlertCircle
            size={19}
            className="shrink-0 text-[var(--dl-warning)]"
          />

          <div>
            <p className="text-sm font-medium">
              Detailed performance analysis unavailable
            </p>

            <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              This report does not contain static
              performance analysis data. Analyze the
              latest repository version to generate
              an updated report.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const metrics = analysis.metrics || {};

  const findings = asArray(analysis.findings);

  const recommendations = asArray(
    analysis.recommendations
  );

  const files = asArray(analysis.files);

  const limitations = asArray(
    analysis.limitations
  );

  const score = getScore(
    analysis.performanceScore
  );

  const coverage = getScore(
    metrics.coveragePercentage
  );

  const color = scoreColor(score);

  const visibleFindings = expanded
    ? findings
    : findings.slice(0, 5);

  const metricItems = [
    {
      label: "Files scored",
      value: `${formatNumber(
        metrics.scoredFiles
      )} / ${formatNumber(metrics.totalFiles)}`,
    },
    {
      label: "Selected file coverage",
      value:
        coverage === null
          ? "N/A"
          : `${coverage}%`,
    },
    {
      label: "Potential risks",
      value: formatNumber(metrics.findingCount),
    },
    {
      label: "Loops detected",
      value: formatNumber(metrics.loopCount),
    },
    {
      label: "Code lines analyzed",
      value: formatNumber(
        metrics.analyzedCodeLines
      ),
    },
    {
      label: "Additional AI requests",
      value: formatNumber(metrics.aiRequests),
    },
  ];

  return (
    <section className="dl-panel space-y-5 p-5">

      {/* Header */}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Target
            size={23}
            className="shrink-0 text-[var(--dl-accent)]"
          />

          <div>
            <h2 className="font-semibold">
              Performance analysis
            </h2>

            <p className="mt-1 text-xs text-[var(--dl-text-muted)]">
              Static source performance risk assessment
            </p>
          </div>
        </div>

        <span className="rounded-md border border-[var(--dl-border)] px-3 py-1 text-xs text-[var(--dl-text-secondary)]">
          Engine {analysis.engineVersion || "Unknown"}
        </span>
      </div>

      {/* Static Performance Score */}

      <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--dl-text-secondary)]">
              Static performance risk index
            </p>

            <div className="mt-3 flex items-baseline gap-1">
              <span
                className="text-4xl font-semibold tabular-nums"
                style={{ color }}
              >
                {score === null ? "N/A" : score}
              </span>

              {score !== null && (
                <span className="text-sm text-[var(--dl-text-muted)]">
                  /100
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              {score === null
                ? "Insufficient evidence to calculate a static performance score."
                : "Calculated from detected source code risk patterns."}
            </p>

            <p className="mt-2 text-xs capitalize text-[var(--dl-text-secondary)]">
              Status: {String(
                analysis.status || "Unknown"
              ).replace(/-/g, " ")}
            </p>
          </div>

          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 100 100"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="var(--dl-border)"
                strokeWidth="7"
              />

              {score !== null && (
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke={color}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 2 * Math.PI * 42} ${2 * Math.PI * 42}`}
                />
              )}
            </svg>

            <span
              className="absolute text-2xl font-semibold tabular-nums"
              style={{ color }}
            >
              {score === null ? "N/A" : score}
            </span>
          </div>
        </div>

        {analysis.summary && (
          <p className="mt-5 border-t border-[var(--dl-border)] pt-4 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
            {analysis.summary}
          </p>
        )}

        {review.performanceScoreMethod ===
          "ai-estimate" && (
          <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
            The overview performance score uses
            an AI estimate. This panel displays
            the independent static assessment.
          </p>
        )}
      </div>

      {/* Performance Metrics */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {metricItems.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4"
          >
            <p className="text-xs text-[var(--dl-text-muted)]">
              {item.label}
            </p>

            <p className="mt-2 text-xl font-semibold tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Coverage */}

      <div className="rounded-lg border border-[var(--dl-border)] p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium">
            Performance analysis coverage
          </p>

          <span className="text-sm font-semibold text-[var(--dl-accent)]">
            {coverage === null
              ? "N/A"
              : `${coverage}%`}
          </span>
        </div>

        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--dl-border)]"
          role="progressbar"
          aria-label="Performance analysis coverage"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={coverage ?? undefined}
        >
          <div
            className="h-full rounded-full bg-[var(--dl-accent)]"
            style={{
              width: `${coverage ?? 0}%`,
            }}
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
          Coverage represents scored files within
          the selected source files, not the
          entire GitHub repository.
        </p>
      </div>

      {/* Performance Findings */}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle
              size={17}
              className="text-[var(--dl-warning)]"
            />

            Potential performance risks
          </h3>

          <span className="text-xs text-[var(--dl-text-muted)]">
            {findings.length} findings
          </span>
        </div>

        {findings.length === 0 ? (
          <div className="rounded-lg border border-[var(--dl-border)] p-4">
            <p className="text-sm text-[var(--dl-text-secondary)]">
              No performance risk patterns were
              reported by the available static
              analysis.
            </p>

            <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
              This does not guarantee optimal
              runtime performance.
            </p>
          </div>
        ) : (
          visibleFindings.map((finding, index) => (
            <article
              key={`${finding.ruleId || "risk"}-${getIssueFile(finding)}-${getIssueLine(finding)}-${index}`}
              className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge
                  severity={finding.severity}
                />

                {finding.ruleId && (
                  <span className="font-mono text-[11px] text-[var(--dl-text-muted)]">
                    {finding.ruleId}
                  </span>
                )}

                <span className="text-[11px] text-[var(--dl-text-muted)]">
                  Static analysis
                </span>
              </div>

              <h4 className="mt-3 text-sm font-semibold">
                {finding.title || "Performance risk"}
              </h4>

              {getIssueFile(finding) && (
                <div className="mt-2 flex items-center gap-2 break-all font-mono text-xs text-[var(--dl-accent)]">
                  <FileCode2
                    size={14}
                    className="shrink-0"
                  />

                  {getIssueFile(finding)}
                  {getIssueLine(finding)
                    ? `:${getIssueLine(finding)}`
                    : ""}
                </div>
              )}

              {finding.description && (
                <p className="mt-3 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
                  {finding.description}
                </p>
              )}

              {finding.impact && (
                <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-muted)]">
                  <strong>Potential impact: </strong>
                  {finding.impact}
                </p>
              )}

              {finding.originalCode && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium text-[var(--dl-text-muted)]">
                    Source evidence
                  </p>

                  <pre className="overflow-x-auto rounded-md border border-[var(--dl-border)] bg-[var(--dl-bg)] p-3 text-xs leading-relaxed">
                    <code>
                      {finding.originalCode}
                    </code>
                  </pre>
                </div>
              )}

              {finding.fixExplanation && (
                <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-secondary)]">
                  <strong>Recommendation: </strong>
                  {finding.fixExplanation}
                </p>
              )}
            </article>
          ))
        )}

        {findings.length > 5 && (
          <button
            type="button"
            onClick={() =>
              setExpanded((value) => !value)
            }
            aria-expanded={expanded}
            className="dl-button dl-button-secondary w-full"
          >
            {expanded
              ? "Show fewer findings"
              : `Show all ${findings.length} findings`}

            <ChevronDown
              size={16}
              className={
                expanded ? "rotate-180" : ""
              }
            />
          </button>
        )}
      </div>

      {/* File-Level Performance */}

      {files.length > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileCode2 size={17} />
            File-level performance
          </h3>

          <div className="overflow-x-auto rounded-lg border border-[var(--dl-border)]">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-[var(--dl-surface-secondary)] text-[var(--dl-text-muted)]">
                <tr>
                  <th className="p-3 font-medium">
                    Source file
                  </th>
                  <th className="p-3 font-medium">
                    Score
                  </th>
                  <th className="p-3 font-medium">
                    Risks
                  </th>
                  <th className="p-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody>
                {files.map((file, index) => {
                  const fileScore = getScore(
                    file.performanceScore
                  );

                  return (
                    <tr
                      key={`${file.path}-${index}`}
                      className="border-t border-[var(--dl-border)]"
                    >
                      <td className="max-w-xs break-all p-3 font-mono text-[var(--dl-text-secondary)]">
                        {file.path || "Unknown file"}
                      </td>

                      <td
                        className="p-3 font-semibold tabular-nums"
                        style={{
                          color: scoreColor(fileScore),
                        }}
                      >
                        {fileScore === null
                          ? "N/A"
                          : `${fileScore}/100`}
                      </td>

                      <td className="p-3">
                        {formatNumber(
                          file.metrics?.findingCount ??
                            asArray(file.findings).length
                        )}
                      </td>

                      <td className="p-3 capitalize text-[var(--dl-text-muted)]">
                        {String(
                          file.status || "Unknown"
                        ).replace(/-/g, " ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Optimization Recommendations */}

      {recommendations.length > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ListChecks
              size={17}
              className="text-[var(--dl-accent)]"
            />

            Optimization recommendations
          </h3>

          {recommendations.map((item, index) => (
            <div
              key={index}
              className="flex items-start gap-3 rounded-lg border border-[var(--dl-border)] p-4"
            >
              <ArrowRight
                size={15}
                className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
              />

              <p className="text-sm leading-relaxed text-[var(--dl-text-secondary)]">
                {item}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Limitations */}

      <div className="rounded-lg border border-[var(--dl-border)] p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium text-[var(--dl-warning)]">
          <AlertCircle size={17} />
          Performance analysis limitations
        </h3>

        <p className="mt-3 text-xs leading-relaxed text-[var(--dl-text-secondary)]">
          This is a heuristic static performance
          assessment, not a measured runtime
          benchmark. Execution time, memory
          consumption and actual throughput have
          not been measured.
        </p>

        {limitations.length > 0 && (
          <ul className="mt-3 space-y-2">
            {limitations.map((item, index) => (
              <li
                key={index}
                className="flex gap-2 text-xs leading-relaxed text-[var(--dl-text-muted)]"
              >
                <span>•</span>
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>

    </section>
  );
}


/* ========================================
   Overview Workspace
   ======================================== */

function OverviewWorkspace({
  review,
  onChangeTab,
}) {
  const scores = [
    {
      label: "Overall score",
      value: review.overallScore,
      icon: Activity,
    },
    {
      label: "Code quality",
      value: review.codeQualityScore,
      icon: Code2,
    },
    {
      label: "Security",
      value: review.securityScore,
      icon: Shield,
    },
    {
      label: "Maintainability",
      value: review.maintainabilityScore,
      icon: Layers3,
    },
    {
  label: "Performance",
  value: review.performanceScore,
  icon: Target,
  methodLabel: getPerformanceScoreLabel(review),
},
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        {scores.map((score) => (
          <ScoreCard
            key={score.label}
            {...score}
          />
        ))}
      </div>

      <div className="dl-panel p-5">
        <SectionHeader
          title="Engineering summary"
          description={
  getAIAnalysisState(review).staticOnly
    ? "Static assessment of the selected repository source."
    : "Available engineering assessment of the selected repository source."
}
        />

        <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--dl-text-secondary)]">
          {review.detailedSummary ||
            review.summary ||
            "No summary is available for this analysis."}
        </p>
      </div>

      <RepositoryMetrics review={review} />

<PerformanceAnalysisPanel review={review} />

<div className="grid gap-5 lg:grid-cols-2">
        <SeverityDistribution
          issues={review.issues}
          onViewFindings={() =>
            onChangeTab("findings")
          }
        />

        <LanguageDistribution review={review} />
      </div>

      <AnalysisCoverage review={review} />

      {review.strengths.length > 0 && (
        <div className="dl-panel p-5">
          <SectionHeader
            title="Detected strengths"
            description="Positive engineering observations."
          />

          <div className="space-y-3">
            {review.strengths.map(
              (strength, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 text-sm leading-relaxed"
                >
                  <CheckCircle2
                    size={17}
                    className="mt-0.5 shrink-0 text-[var(--dl-success)]"
                  />

                  <span>
                    {strength}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Explore source code",
            icon: Code2,
            tab: "code",
          },
          {
            title: "Understand execution",
            icon: Workflow,
            tab: "execution",
          },
          {
            title: "Inspect architecture",
            icon: Network,
            tab: "architecture",
          },
          {
            title: "Generate report",
            icon: FileText,
            tab: "reports",
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.tab}
              type="button"
              onClick={() =>
                onChangeTab(item.tab)
              }
              className="dl-panel flex items-center justify-between gap-3 p-4 text-left hover:border-[var(--dl-accent)]"
            >
              <Icon
                size={20}
                className="shrink-0 text-[var(--dl-accent)]"
              />

              <span className="flex-1 text-sm">
                {item.title}
              </span>

              <ArrowRight size={14} />
            </button>
          );
        })}
      </div>

      <AnalysisLimitations review={review} />
    </div>
  );
}

/* ========================================
   Finding Card
   ======================================== */

function FindingCard({
  issue,
  onOpenFile,
  sourceAvailable,
}) {
  const [expanded, setExpanded] =
    useState(false);

  const file = getIssueFile(issue);

  const line = getIssueLine(issue);

  return (
    <article className="dl-panel overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge
                severity={issue.severity}
              />

              <span className="text-xs text-[var(--dl-text-muted)]">
                {issue.category || "Code quality"}
              </span>
            </div>

            <h3 className="mt-3 font-semibold leading-relaxed">
              {issue.title || "Untitled finding"}
            </h3>
          </div>

          <button
            type="button"
            onClick={() =>
              setExpanded((value) => !value)
            }
            aria-expanded={expanded}
            className="dl-button dl-button-secondary"
          >
            {expanded ? "Hide details" : "Details"}

            <ChevronDown
              size={15}
              className={
                expanded ? "rotate-180" : ""
              }
            />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {file && (
            <button
              type="button"
              disabled={!sourceAvailable}
              onClick={() =>
                onOpenFile(file, line)
              }
              className="flex max-w-full items-center gap-2 break-all text-left text-xs text-[var(--dl-accent)] disabled:cursor-default disabled:text-[var(--dl-text-muted)]"
            >
              <FileCode2
                size={14}
                className="shrink-0"
              />

              {file}
              {line ? `:${line}` : ""}
            </button>
          )}
        </div>

        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dl-text-secondary)]">
          {issue.description ||
            "No detailed description available."}
        </p>
      </div>

      {expanded && (
        <div className="space-y-5 border-t border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-5">
          {[
            ["Root cause", issue.rootCause],

            ["Potential impact", issue.impact],

            ["Explanation", issue.explanation],

            ["Recommended fix", issue.recommendation],

            ["Fix explanation", issue.fixExplanation],
          ]
            .filter(([, value]) => Boolean(value))
            .map(([label, value]) => (
              <div key={label}>
                <h4 className="mb-2 text-sm font-semibold">
                  {label}
                </h4>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--dl-text-secondary)]">
                  {value}
                </p>
              </div>
            ))}

          {(issue.originalCode ||
            issue.evidence) && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-[var(--dl-error)]">
                Source evidence
              </h4>

              <pre className="overflow-x-auto rounded-lg border border-[var(--dl-border)] bg-[var(--dl-editor-bg)] p-4 text-xs leading-6">
                <code>
                  {issue.originalCode ||
                    issue.evidence}
                </code>
              </pre>
            </div>
          )}

          {issue.suggestedCode && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-[var(--dl-success)]">
                Suggested code
              </h4>

              <pre className="overflow-x-auto rounded-lg border border-[var(--dl-border)] bg-[var(--dl-editor-bg)] p-4 text-xs leading-6">
                <code>
                  {issue.suggestedCode}
                </code>
              </pre>
            </div>
          )}

          {asArray(issue.verificationSteps)
            .length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">
                Verification steps
              </h4>

              <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--dl-text-secondary)]">
                {issue.verificationSteps.map(
                  (step, index) => (
                    <li key={index}>
                      {step}
                    </li>
                  )
                )}
              </ol>
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-[var(--dl-warning)]">
            <AlertCircle
              size={14}
              className="shrink-0"
            />

            Potential finding. Suggested fixes
            have not been executed or verified.
          </p>
        </div>
      )}
    </article>
  );
}

/* ========================================
   Findings Workspace
   ======================================== */

function FindingsWorkspace({
  review,
  securityOnly = false,
  onOpenFile,
}) {
  const [severity, setSeverity] =
    useState("ALL");

  const [search, setSearch] =
    useState("");

  const [category, setCategory] =
    useState("ALL");

  const allIssues = useMemo(
    () =>
      securityOnly
        ? review.issues.filter(isSecurityIssue)
        : review.issues,
    [review.issues, securityOnly]
  );

  const categories = [
    "ALL",

    ...new Set(
      allIssues
        .map((issue) => issue.category)
        .filter(Boolean)
    ),
  ];

  const filteredIssues = useMemo(() => {
    const query = search.trim().toLowerCase();

    return allIssues
      .filter((issue) => {
        if (
          severity !== "ALL" &&
          issue.severity !== severity
        ) {
          return false;
        }

        if (
          category !== "ALL" &&
          issue.category !== category
        ) {
          return false;
        }

        if (!query) return true;

        return [
          issue.title,
          issue.description,
          issue.file,
          issue.category,
          issue.recommendation,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(query)
        );
      })
      .sort(
        (a, b) =>
          SEVERITIES.indexOf(a.severity) -
          SEVERITIES.indexOf(b.severity)
      );
  }, [
    allIssues,
    severity,
    category,
    search,
  ]);

  const availablePaths = new Set(
    review.sourceFiles.map((file) => file.path)
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          securityOnly
            ? "Security inspection"
            : "Code findings"
        }
        description={
          securityOnly
            ? "Potential security weaknesses detected in the analyzed source."
            : "Inspect code quality, performance, maintainability and security findings."
        }
      />

      {securityOnly && (
        <div className="grid gap-4 sm:grid-cols-2">
          <ScoreCard
            label="Security score"
            value={review.securityScore}
            icon={Shield}
          />

          <div className="dl-panel p-5">
            <p className="text-sm text-[var(--dl-text-muted)]">
              Security findings
            </p>

            <p className="mt-3 text-3xl font-semibold">
              {allIssues.length}
            </p>

            <p className="mt-2 text-xs text-[var(--dl-warning)]">
              Runtime security not verified
            </p>
          </div>
        </div>
      )}

      <div className="dl-panel flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[180px] flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search findings..."
            aria-label="Search findings"
            className="field w-full pl-9"
          />
        </div>

        <select
          value={severity}
          onChange={(event) =>
            setSeverity(event.target.value)
          }
          aria-label="Filter by severity"
          className="field"
        >
          {SEVERITIES.map((item) => (
            <option
              key={item}
              value={item}
            >
              {item === "ALL"
                ? "All severities"
                : item}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(event) =>
            setCategory(event.target.value)
          }
          aria-label="Filter by category"
          className="field"
        >
          {categories.map((item) => (
            <option
              key={item}
              value={item}
            >
              {item === "ALL"
                ? "All categories"
                : item}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs text-[var(--dl-text-muted)]">
        Showing {filteredIssues.length} of{" "}
        {allIssues.length} findings
      </p>

      {filteredIssues.length ? (
        <div className="space-y-3">
          {filteredIssues.map((issue, index) => (
            <FindingCard
              key={[
                issue.file,
                issue.line,
                issue.title,
                index,
              ].join(":")}
              issue={issue}
              onOpenFile={onOpenFile}
              sourceAvailable={
                availablePaths.has(issue.file)
              }
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={securityOnly ? Shield : Search}
          title={
  !allIssues.length &&
  getAIAnalysisState(review).incomplete
    ? "Findings unavailable or incomplete"
    : "No matching findings"
}

description={
  !allIssues.length &&
  getAIAnalysisState(review).incomplete
    ? "The available analysis contains no findings. AI review coverage is incomplete, so additional issues may remain undetected."
    : "No findings match the current filters. This does not guarantee that the repository is free from defects or security vulnerabilities."
}
        />
      )}

      <AnalysisLimitations review={review} />
    </div>
  );
}

/* ========================================
   Improvement Roadmap
   ======================================== */

function RoadmapWorkspace({
  review,
  onOpenFile,
}) {
  const groups = [
    {
      title: "Immediate attention",
      description: "Review critical findings first.",
      severity: "CRITICAL",
    },
    {
      title: "High-priority improvements",
      description: "Address significant engineering risks.",
      severity: "HIGH",
    },
    {
      title: "Planned improvements",
      description: "Improve maintainability and reliability.",
      severity: "MEDIUM",
    },
    {
      title: "Code refinement",
      description: "Review lower-priority observations.",
      severity: "LOW",
    },
    {
      title: "Additional observations",
      description: "Review informational findings.",
      severity: "INFO",
    },
    {
      title: "Unclassified findings",
      description: "Determine the appropriate priority.",
      severity: "UNKNOWN",
    },
  ];

  const availablePaths = new Set(
    review.sourceFiles.map((file) => file.path)
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Engineering improvement roadmap"
        description="Prioritized tasks derived from detected findings."
      />

      {groups.map((group) => {
        const issues = review.issues.filter(
          (issue) =>
            issue.severity === group.severity
        );

        if (!issues.length) return null;

        return (
          <section
            key={group.severity}
            className="dl-panel overflow-hidden"
          >
            <div className="border-b border-[var(--dl-border)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold">
                  {group.title}
                </h3>

                <SeverityBadge
                  severity={group.severity}
                />
              </div>

              <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
                {group.description}
                {" "}
                {issues.length} tasks.
              </p>
            </div>

            <div className="divide-y divide-[var(--dl-border)]">
              {issues.map((issue, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 p-5"
                >
                  <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--dl-border)] text-xs">
                    {index + 1}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-medium">
                      {issue.title}
                    </h4>

                    <p className="mt-2 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
                      {issue.recommendation ||
                        issue.description}
                    </p>

                    {issue.file && (
                      <button
                        type="button"
                        disabled={
                          !availablePaths.has(
                            issue.file
                          )
                        }
                        onClick={() =>
                          onOpenFile(
                            issue.file,
                            issue.line
                          )
                        }
                        className="mt-3 break-all text-left text-xs text-[var(--dl-accent)] disabled:text-[var(--dl-text-muted)]"
                      >
                        {issue.file}
                        {issue.line
                          ? `:${issue.line}`
                          : ""}
                      </button>
                    )}

                    <p className="mt-3 text-xs text-[var(--dl-text-muted)]">
                      Pending developer verification
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {review.recommendations.length > 0 && (
        <div className="dl-panel p-5">
          <SectionHeader
            title="General recommendations"
            description="Additional engineering improvements."
          />

          <div className="space-y-4">
            {review.recommendations.map(
              (recommendation, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 text-sm leading-relaxed"
                >
                  <ArrowRight
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
                  />

                  {recommendation}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {!review.issues.length &&
        !review.recommendations.length && (
          <EmptyState
            icon={ListChecks}
            title="No improvement tasks available"
            description="This report does not contain findings or recommendations."
          />
        )}

      <AnalysisLimitations review={review} />
    </div>
  );
}

/* ========================================
   Main Analysis Page
   ======================================== */

export default function AnalysisPage() {
  const { id } = useParams();

  const navigate = useNavigate();

  const analysisActionLock = useRef(false);

const [
  availabilityRefreshKey,
  setAvailabilityRefreshKey,
] = useState(0);

  const [searchParams, setSearchParams] =
    useSearchParams();

  const [review, setReview] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [actionError, setActionError] =
    useState("");

  const [reloadCount, setReloadCount] =
    useState(0);

  const [reanalyzing, setReanalyzing] =
  useState(false);

const [resuming, setResuming] =
  useState(false);

const [actionMessage, setActionMessage] =
  useState("");

  const [selectedFile, setSelectedFile] =
    useState("");

  const [selectedLine, setSelectedLine] =
    useState(null);

  const requestedTab =
    searchParams.get("tab") || "overview";

  const activeTab = TABS.some(
    (tab) => tab.id === requestedTab
  )
    ? requestedTab
    : "overview";

  /* ========================================
     Retrieve Actual Backend Report
     ======================================== */

  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    setLoading(true);
    setError("");
    setActionError("");
    setReview(null);
    setSelectedFile("");
    setSelectedLine(null);

    async function loadReport() {
      try {
        const result =
          await analysisAPI.getById(id, {
            signal: controller.signal,
          });

        if (!active) return;

        if (!result?.review) {
          throw new Error(
            "The server returned no analysis report."
          );
        }

        setReview(
          normalizeReview(result.review)
        );
      } catch (requestError) {
        if (
          !active ||
          isRequestCancelled(requestError)
        ) {
          return;
        }

        setError(
          requestError.message ||
          "Unable to load analysis report."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadReport();

    return () => {
      active = false;

      controller.abort();
    };
  }, [id, reloadCount]);

  /* ========================================
     Workspace Tab Navigation
     ======================================== */

  function changeTab(tab) {
    if (!TABS.some((item) => item.id === tab)) {
      return;
    }

    setSearchParams((current) => {
      const next = new URLSearchParams(current);

      if (tab === "overview") {
        next.delete("tab");
      } else {
        next.set("tab", tab);
      }

      return next;
    });
  }

  /* ========================================
     Open Source File From Other Workspaces
     ======================================== */

  function openSourceFile(file, line = null) {
    const path =
      typeof file === "string"
        ? file
        : file?.path || file?.file;

    if (!path) return;

    const exists = review?.sourceFiles.some(
      (item) => item.path === path
    );

    if (!exists) {
      setActionError(
        "This file is not available in the saved source selection."
      );

      return;
    }

    setActionError("");

    setSelectedFile(path);

    setSelectedLine(
      Number.isInteger(line) && line > 0
        ? line
        : null
    );

    changeTab("code");
  }

  /* ========================================
     Force Repository Re-analysis
     ======================================== */



async function handleResumeAnalysis() {
  if (
    analysisActionLock.current ||
    resuming ||
    reanalyzing ||
    !review?._id ||
    review.aiAnalysisStatus === "completed"
  ) {
    return;
  }

  analysisActionLock.current = true;

  setResuming(true);
  setActionError("");
  setActionMessage("");

  try {
    // Verify current provider availability.
    const availability =
      await repositoryAPI.getAIAvailability();

    if (availability?.canResume !== true) {
      setActionError(
        availability?.message ||
          "AI providers are temporarily unavailable. Please wait and try again."
      );

      return;
    }

    const result = await repositoryAPI.resume(
      review._id
    );

    const updatedReview = result?.review;

    if (!updatedReview?._id) {
      throw new Error(
        "The server did not return an updated analysis report."
      );
    }

    const progress = result.progress;

    let message =
      result.message ||
      "Analysis report updated.";

    if (
      progress &&
      !progress.commitChanged &&
      !progress.profileChanged
    ) {
      message +=
        ` Completed: ${progress.completedBatches}` +
        `/${progress.totalBatches} batches.`;

      message +=
        ` Cached: ${progress.cachedBatches}.` +
        ` Newly analyzed: ${progress.freshBatches}.`;
    }

    setActionMessage(message);

    if (updatedReview._id === id) {
      setReloadCount((count) => count + 1);
    } else {
      navigate(`/analysis/${updatedReview._id}`);
    }
  } catch (requestError) {
    if (isRequestCancelled(requestError)) {
      return;
    }

    setActionError(
      requestError.message ||
        "Unable to resume analysis. Please try again later."
    );
  } finally {
    analysisActionLock.current = false;

    setResuming(false);

    setAvailabilityRefreshKey(
      (current) => current + 1
    );
  }
}

async function handleReanalyze() {
  if (
    analysisActionLock.current ||
    reanalyzing ||
    resuming ||
    !review?.repository?.githubUrl
  ) {
    return;
  }

  const confirmed = window.confirm(
    "Analyze the latest repository version? This will consume an analysis request. Valid cached results may be reused."
  );

  if (!confirmed) return;

  analysisActionLock.current = true;

  setReanalyzing(true);
  setActionError("");
  setActionMessage("");

  try {
    const result = await repositoryAPI.analyze(
      review.repository.githubUrl,
      {
        forceRefresh: true,
      }
    );

    const reviewId = result?.review?._id;

    if (!reviewId) {
      throw new Error(
        "The server did not return a report ID."
      );
    }

    setActionMessage(
      result.cached
        ? "Available cached report retrieved."
        : "Latest repository analysis is available."
    );

    if (reviewId === id) {
      setReloadCount((count) => count + 1);
    } else {
      navigate(`/analysis/${reviewId}`);
    }

  } catch (requestError) {
    if (isRequestCancelled(requestError)) {
      return;
    }

    setActionError(
      requestError.message ||
        "Repository analysis failed."
    );

  } finally {
    analysisActionLock.current = false;

    setReanalyzing(false);

    setAvailabilityRefreshKey(
      (current) => current + 1
    );
  }
}
  



  /* ========================================
     Loading and Error Rendering
     ======================================== */

  if (loading) {
    return (
      <Layout>
        <LoadingState />
      </Layout>
    );
  }

  if (error || !review) {
    return (
      <Layout>
        <ErrorState
          message={
            error || "No analysis data available."
          }
          onRetry={() =>
            setReloadCount((count) => count + 1)
          }
        />
      </Layout>
    );
  }

  /* ========================================
     Shared Component Data
     ======================================== */

  const repository = review.repository;

  const architecture = review.architecture;

  const executionFlows = review.executionFlows;

  const sharedProps = {
    review,

    repository,

    sourceFiles: review.sourceFiles,

    issues: review.issues,

    architecture,

    executionFlows,

    flows: executionFlows,

    onOpenFile: openSourceFile,
  };

  /* ========================================
     Main Workspace Rendering
     ======================================== */

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 text-[var(--dl-text)] sm:px-6">

        <WorkspaceHeader
          review={review}
          reanalyzing={reanalyzing || resuming}
          onReanalyze={handleReanalyze}
          onOpenReport={() =>
            changeTab("reports")
          }
        />

  
{actionError && (
  <div
    role="alert"
    className="flex items-start justify-between gap-4 rounded-lg border border-[var(--dl-error)] bg-[var(--dl-surface)] p-4"
  >
    <div className="flex min-w-0 items-start gap-3">
      <AlertCircle
        size={20}
        className="mt-0.5 shrink-0 text-[var(--dl-error)]"
      />

      <div>
        <p className="text-sm font-semibold text-[var(--dl-error)]">
          Analysis request unsuccessful
        </p>

        <p className="mt-2 break-words text-sm leading-relaxed text-[var(--dl-text-secondary)]">
          {actionError}
        </p>
      </div>
    </div>

    <button
      type="button"
      onClick={() => setActionError("")}
      className="shrink-0 text-xs text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
    >
      Dismiss
    </button>
  </div>
)}


        
{actionMessage && (
  <div
    role="status"
    aria-live="polite"
    className="flex items-start justify-between gap-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface)] p-4 text-sm"
  >
    <div className="flex items-start gap-2">

      <Activity
        size={18}
        className="shrink-0 text-[var(--dl-accent)]"
      />

      <span>{actionMessage}</span>

    </div>

    <button
      type="button"
      onClick={() => setActionMessage("")}
      className="text-xs underline"
    >
      Dismiss
    </button>
  </div>
)}


        {reanalyzing && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface)] p-4"
          >
            <Loader2
              size={18}
              className="shrink-0 animate-spin text-[var(--dl-accent)]"
            />

            <div>
              <p className="text-sm font-medium">
                Repository analysis is running
              </p>

              <p className="mt-1 text-xs text-[var(--dl-text-muted)]">
                Your current report remains available.
                A new report will open when the
                backend finishes processing.
              </p>
            </div>
          </div>
        )}


        <AIAnalysisStatus review={review} />

<ResumeAnalysisPanel
  review={review}
  resuming={resuming}
  reanalyzing={reanalyzing}
  onResume={handleResumeAnalysis}
  availabilityRefreshKey={availabilityRefreshKey}
/>


        <WorkspaceTabs
        
          activeTab={activeTab}
          onChange={changeTab}
          issueCount={review.issues.length}
        />


        <main className="min-w-0 pb-8">

          {/* Overview */}

          {activeTab === "overview" && (
            <OverviewWorkspace
              review={review}
              onChangeTab={changeTab}
            />
          )}

          {/* Source Code Explorer */}

          {/* Source Code Explorer */}
          {/* Source Code Explorer */}

{activeTab === "code" && (
  review.sourceFiles.length ? (
    <CodeExplorer
      key={`${review._id || id}:${selectedFile || ""}:${selectedLine || ""}`}

      {...sharedProps}

      reviewId={review._id || id}

      files={review.sourceFiles.map((file) =>
        typeof file === "string"
          ? { path: file }
          : {
              path: file.path,
              name: file.name,
              language: file.language,
              extension: file.extension,
              role: file.role,
              size: file.size,
              lineCount: file.lineCount,
              description: file.description,
              analysisStatus: file.analysisStatus,
            }
      )}

      issues={review.issues}

      initialFile={selectedFile}

      initialLine={selectedLine}
    />
  ) : (
    <EmptyState
      icon={Code2}
      title="Source code unavailable"
      description="This report does not contain saved source files. Run a new analysis using the updated backend to populate the Code Explorer."
    />
  )
)}

          {/* Code Findings */}

          {activeTab === "findings" && (
            <FindingsWorkspace
              key="findings"
              review={review}
              onOpenFile={openSourceFile}
            />
          )}

          {/* Security */}

          {activeTab === "security" && (
            <FindingsWorkspace
              key="security"
              review={review}
              securityOnly
              onOpenFile={openSourceFile}
            />
          )}

          {/* Execution Flow */}

          {activeTab === "execution" && (
            executionFlows.length ? (
              <ExecutionFlow
                {...sharedProps}
              />
            ) : (
              <EmptyState
                icon={Workflow}
                title="Execution flows unavailable"
                description="No execution flows were stored in this report. Static flow detection may be incomplete for some languages or repository structures."
              />
            )
          )}

          {/* Architecture */}

          {activeTab === "architecture" && (
            asArray(architecture.nodes).length ? (
              <ArchitecturePage
                {...sharedProps}
                technologies={
                  asArray(
                    architecture.technologies
                  )
                }
                dependencies={
                  asArray(
                    architecture.dependencies
                  )
                }
                endpoints={
                  asArray(review.endpoints)
                }
              />
            ) : (
              <EmptyState
                icon={Network}
                title="Architecture unavailable"
                description="This report does not contain a detected architecture. Re-analyze the repository using the updated analysis engine."
              />
            )
          )}

          {/* Improvement Roadmap */}

          {activeTab === "roadmap" && (
            <RoadmapWorkspace
              review={review}
              onOpenFile={openSourceFile}
            />
          )}

          {/* Technical Reports */}

          {activeTab === "reports" && (
            <ReportsPage
              {...sharedProps}
            />
          )}

        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--dl-border)] py-4 text-xs text-[var(--dl-text-muted)]">
          <span className="flex items-center gap-2">
            <BookOpen size={14} />

            DevLens Engineering Analysis
          </span>

          <span>
            Report ID: {review._id || id}
          </span>
        </footer>

      </div>
    </Layout>
  );
}
