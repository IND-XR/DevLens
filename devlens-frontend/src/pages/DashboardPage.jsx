import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  FileCode2,
  FolderGit2,
  ShieldAlert,
  Github,
  RefreshCw,
  GitBranch,
  Clock,
  ScanSearch,
  Layers,
  Info,
} from "lucide-react";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import {
  request,
  isRequestCancelled,
} from "../services/api";
/* ========================================
   Severity Configuration
   ======================================== */

const severityConfig = {
  CRITICAL: {
    label: "Critical",
    color: "#F87171",
  },
  HIGH: {
    label: "High",
    color: "#FB923C",
  },
  MEDIUM: {
    label: "Medium",
    color: "#FBBF24",
  },
  LOW: {
    label: "Low",
    color: "#60A5FA",
  },
  UNKNOWN: {
    label: "Unknown",
    color: "#8492A6",
  },
};

const severityOrder = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "UNKNOWN",
];

/* ========================================
   Utility Functions
   ======================================== */

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(
    Number(value) || 0
  );
}
function getValidScore(value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    return null;
  }

  return value;
}

function getAnalysisStatus(review = {}) {
  if (review.status === "failed") {
    return {
      label: "Failed",
      className: "dl-status-warning",
    };
  }

  if (review.analysisMethod === "static-only") {
    return {
      label: "Static only",
      className: "dl-status-neutral",
    };
  }

  if (review.status === "partial") {
    return {
      label: "Partial analysis",
      className: "dl-status-warning",
    };
  }

  if (review.status === "completed") {
    return {
      label: "Completed",
      className: "dl-status-neutral",
    };
  }

  return {
    label: review.status || "Unknown",
    className: "dl-status-neutral",
  };
}

function getScoreColor(score) {
  const validScore = getValidScore(score);

  if (validScore === null) {
    return "var(--dl-text-muted)";
  }

  if (validScore >= 80) {
    return "var(--dl-success)";
  }

  if (validScore >= 60) {
    return "var(--dl-warning)";
  }

  return "var(--dl-error)";
}

/* ========================================
   Panel Heading
   ======================================== */

function PanelHeading({
  title,
  description,
  icon: Icon,
  action,
}) {
  return (
    <div
      className="
        flex flex-wrap items-start
        justify-between gap-3
        border-b border-[var(--dl-border)]
        px-5 py-4
      "
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <div
            className="
              mt-0.5 flex h-8 w-8
              shrink-0 items-center
              justify-center rounded-md
              bg-[var(--dl-surface-hover)]
              text-[var(--dl-text-secondary)]
            "
          >
            <Icon size={17} strokeWidth={1.8} />
          </div>
        )}

        <div>
          <h2
            className="
              text-sm font-semibold
              text-[var(--dl-text)]
            "
          >
            {title}
          </h2>

          {description && (
            <p
              className="
                mt-1 text-xs
                text-[var(--dl-text-muted)]
              "
            >
              {description}
            </p>
          )}
        </div>
      </div>

      {action}
    </div>
  );
}

/* ========================================
   Empty State
   ======================================== */

function EmptyState({
  icon: Icon = FolderGit2,
  title,
  description,
  action,
}) {
  return (
    <div
      className="
        flex min-h-[200px] flex-col
        items-center justify-center
        px-6 py-10 text-center
      "
    >
      <div
        className="
          mb-4 flex h-12 w-12
          items-center justify-center
          rounded-lg border
          border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          text-[var(--dl-text-muted)]
        "
      >
        <Icon size={23} strokeWidth={1.6} />
      </div>

      <h3
        className="
          text-sm font-medium
          text-[var(--dl-text)]
        "
      >
        {title}
      </h3>

      <p
        className="
          mt-2 max-w-xs text-xs
          leading-relaxed
          text-[var(--dl-text-muted)]
        "
      >
        {description}
      </p>

      {action && (
        <div className="mt-5">
          {action}
        </div>
      )}
    </div>
  );
}

/* ========================================
   Dashboard Statistics
   ======================================== */

  function StatisticsOverview({ stats }) {
  const averageScore = getValidScore(
    stats.averageScore
  );

  const statistics = [
    {
      label: "Repositories",
      value: formatNumber(
        stats.repositoryCount
      ),
      description: "Tracked repositories",
      icon: FolderGit2,
      color: "var(--dl-info)",
    },
    {
      label: "Analysis runs",
      value: formatNumber(
        stats.reviewCount
      ),
      description: "Recorded analysis runs",
      icon: Activity,
      color: "var(--dl-syntax)",
    },
    {
  label: "Average quality score",

  value:
    averageScore !== null
      ? Math.round(averageScore)
      : "N/A",

  suffix:
    averageScore !== null
      ? "/100"
      : "",

  description:
    averageScore !== null
      ? "AI-estimated quality"
      : "AI score unavailable",

  icon: BarChart3,

  color: getScoreColor(averageScore),
},
    {
      label: "Potential findings",
      value: formatNumber(
        stats.totalIssues
      ),
      description: "Across all reviews",
      icon: ShieldAlert,
      color: "var(--dl-warning)",
    },
  ];

  return (
    <section
      aria-label="Workspace statistics"
      className="
        grid grid-cols-1 gap-px
        overflow-hidden rounded-lg
        border border-[var(--dl-border)]
        bg-[var(--dl-border)]
        sm:grid-cols-2 xl:grid-cols-4
      "
    >
      {statistics.map((stat) => {
        const Icon = stat.icon;

        return (
          <article
            key={stat.label}
            className="
              bg-[var(--dl-surface)]
              p-5
            "
          >
            <div
              className="
                flex items-center
                justify-between gap-3
              "
            >
              <p
                className="
                  text-xs font-medium
                  text-[var(--dl-text-secondary)]
                "
              >
                {stat.label}
              </p>

              <Icon
                size={18}
                strokeWidth={1.8}
                style={{
                  color: stat.color,
                }}
              />
            </div>

            <div
              className="
                mt-5 flex items-baseline
                gap-1
              "
            >
              <span
                className="
                  text-3xl font-semibold
                  tracking-tight tabular-nums
                "
              >
                {stat.value}
              </span>

              {stat.suffix && (
                <span
                  className="
                    text-xs
                    text-[var(--dl-text-muted)]
                  "
                >
                  {stat.suffix}
                </span>
              )}
            </div>

            <p
              className="
                mt-2 text-[11px]
                text-[var(--dl-text-muted)]
              "
            >
              {stat.description}
            </p>
          </article>
        );
      })}
    </section>
  );
}

/* ========================================
   Score History Chart
   ======================================== */

function ScoreTrend({ points = [] }) {
  const validPoints = points.filter(
    (point) =>
      point.analysisMethod !== "static-only" &&
      getValidScore(point.score) !== null
  );

  if (!validPoints.length) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No score history"
        description="
  AI quality scores will appear here when
  available. Static-only reports do not
  receive an AI quality score.

        "
      />
    );
  }

  const width = 680;
  const height = 230;

  const padding = {
    top: 20,
    right: 24,
    bottom: 30,
    left: 42,
  };

  const chartWidth =
    width - padding.left - padding.right;

  const chartHeight =
    height - padding.top - padding.bottom;

  const chartPoints = validPoints.map(
    (point, index) => {
      const score = Math.max(
        0,
        Math.min(100, point.score)
      );

      return {
        ...point,

        x:
          validPoints.length === 1
            ? padding.left + chartWidth / 2
            : padding.left +
              (index * chartWidth) /
                (validPoints.length - 1),

        y:
          padding.top +
          chartHeight -
          (score / 100) * chartHeight,
      };
    }
  );

  const linePath = chartPoints
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${
          point.x
        } ${point.y}`
    )
    .join(" ");

  return (
    <div className="p-5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="Recent repository analysis scores"
      >
        {/* Chart Grid */}

        {[0, 25, 50, 75, 100].map(
          (score) => {
            const y =
              padding.top +
              chartHeight -
              (score / 100) * chartHeight;

            return (
              <g key={score}>
                <line
                  x1={padding.left}
                  x2={width - padding.right}
                  y1={y}
                  y2={y}
                  stroke="var(--dl-border)"
                  strokeDasharray="4 5"
                />

                <text
                  x={padding.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--dl-text-muted)"
                  fontSize="11"
                >
                  {score}
                </text>
              </g>
            );
          }
        )}

        {/* Score Line */}

        <path
          d={linePath}
          fill="none"
          stroke="var(--dl-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Score Points */}

        {chartPoints.map((point) => (
          <g key={point._id}>
            <circle
              cx={point.x}
              cy={point.y}
              r="5"
              fill="var(--dl-surface)"
              stroke="var(--dl-accent)"
              strokeWidth="2.5"
            >
              <title>
                {point.score}/100 ·{" "}
                {formatDate(point.createdAt)}
              </title>
            </circle>

            <text
              x={point.x}
              y={point.y - 12}
              textAnchor="middle"
              fontSize="11"
              fill="var(--dl-text-secondary)"
            >
              {point.score}
            </text>
          </g>
        ))}
      </svg>

      <div
        className="
          flex justify-between gap-3
          text-[11px]
          text-[var(--dl-text-muted)]
        "
      >
        <span>
          {formatDate(
            validPoints[0]?.createdAt
          )}
        </span>

        <span>
          {formatDate(
            validPoints[
              validPoints.length - 1
            ]?.createdAt
          )}
        </span>
      </div>

      <div
        className="
          mt-5 flex items-center gap-2
          border-t border-[var(--dl-border)]
          pt-4 text-[11px]
          text-[var(--dl-text-muted)]
        "
      >
        <Info size={14} className="shrink-0" />

        Scores may represent different
        repositories, not improvement within
        a single repository.
      </div>
    </div>
  );
}

/* ========================================
   Quality History Panel
   ======================================== */

function QualityHistory({ points = [] }) {
  const validScoreCount = points.filter(
    (point) =>
      point.analysisMethod !== "static-only" &&
      getValidScore(point.score) !== null
  ).length;
  return (
    <article className="dl-panel overflow-hidden">
      <PanelHeading
        title="Analysis score history"
        description={`${validScoreCount} available AI quality scores`}
        icon={Activity}
        action={
          <span
            className="
              dl-status dl-status-neutral
            "
          >
            0–100
          </span>
        }
      />

      <ScoreTrend points={points} />
    </article>
  );
}

/* ========================================
   Finding Severity Panel
   ======================================== */

function FindingSeverity({
  severities = [],
}) {
  const counts = Object.fromEntries(
    severityOrder.map((severity) => [
      severity,
      0,
    ])
  );

  severities.forEach((entry) => {
    const severity = String(
      entry._id || "UNKNOWN"
    ).toUpperCase();

    const key = severityOrder.includes(
      severity
    )
      ? severity
      : "UNKNOWN";

    counts[key] += Number(entry.count) || 0;
  });

  const entries = severityOrder.map(
    (severity) => ({
      severity,
      count: counts[severity],
      ...severityConfig[severity],
    })
  );

  const total = entries.reduce(
    (sum, entry) => sum + entry.count,
    0
  );

  return (
    <article className="dl-panel overflow-hidden">
      <PanelHeading
        title="Finding severity"
        description="Reported issue distribution"
        icon={AlertTriangle}
      />

      {total > 0 ? (
        <div className="p-5">
          <div className="mb-6">
            <p
              className="
                text-3xl font-semibold
                tabular-nums
              "
            >
              {formatNumber(total)}
            </p>

            <p
              className="
                mt-1 text-xs
                text-[var(--dl-text-muted)]
              "
            >
              Potential findings
            </p>
          </div>

          {/* Distribution Bar */}

          <div
            className="
              mb-6 flex h-2.5
              overflow-hidden rounded-sm
              bg-[var(--dl-surface-hover)]
            "
            aria-label="Severity distribution"
          >
            {entries.map((entry) => (
              <div
                key={entry.severity}
                style={{
                  width: `${
                    (entry.count / total) * 100
                  }%`,
                  backgroundColor: entry.color,
                }}
                title={`${entry.label}: ${entry.count}`}
              />
            ))}
          </div>

          {/* Severity Breakdown */}

          <div className="space-y-4">
            {entries.map((entry) => (
              <div
                key={entry.severity}
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div className="flex items-center gap-3">
                  <span
                    className="
                      h-2 w-2 rounded-sm
                    "
                    style={{
                      backgroundColor:
                        entry.color,
                    }}
                  />

                  <span
                    className="
                      text-xs
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {entry.label}
                  </span>
                </div>

                <div
                  className="
                    flex items-center gap-4
                  "
                >
                  <span
                    className="
                      text-[11px]
                      tabular-nums
                      text-[var(--dl-text-muted)]
                    "
                  >
                    {Math.round(
                      (entry.count / total) *
                        100
                    )}
                    %
                  </span>

                  <span
                    className="
                      min-w-[28px]
                      text-right text-sm
                      font-medium tabular-nums
                    "
                  >
                    {entry.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={ShieldAlert}
          title="No reported findings"
          description="
            No findings are currently recorded.
            This does not guarantee that your
            repositories are free of issues.
          "
        />
      )}
    </article>
  );
}

/* ========================================
   Finding Categories Panel
   ======================================== */

function FindingCategories({
  categories = [],
}) {
  const sortedCategories = [
    ...categories,
  ].sort(
    (first, second) =>
      second.count - first.count
  );

  const total = sortedCategories.reduce(
    (sum, entry) =>
      sum + (Number(entry.count) || 0),
    0
  );

  return (
    <article className="dl-panel overflow-hidden">
      <PanelHeading
        title="Finding categories"
        description="Distribution by issue type"
        icon={Layers}
      />

      {total > 0 ? (
        <div className="space-y-5 p-5">
          {sortedCategories.map((entry) => {
            const percentage =
              (entry.count / total) * 100;

            const label = String(
              entry._id || "uncategorized"
            )
              .replaceAll("-", " ")
              .replaceAll("_", " ");

            return (
              <div key={entry._id}>
                <div
                  className="
                    mb-2 flex items-center
                    justify-between gap-3
                  "
                >
                  <span
                    className="
                      text-xs capitalize
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {label}
                  </span>

                  <span
                    className="
                      text-xs tabular-nums
                      text-[var(--dl-text)]
                    "
                  >
                    {entry.count}
                  </span>
                </div>

                <div
                  className="
                    h-1.5 overflow-hidden
                    rounded-sm
                    bg-[var(--dl-surface-hover)]
                  "
                >
                  <div
                    className="
                      h-full rounded-sm
                      bg-[var(--dl-info)]
                    "
                    style={{
                      width: `${percentage}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Layers}
          title="No categorized findings"
          description="
            Issue categories will appear when
            analysis reports contain findings.
          "
        />
      )}
    </article>
  );
}

/* ========================================
   File Coverage Panel
   ======================================== */

function FileCoverage({ stats }) {
  const analyzed =
    Number(stats.analyzedFiles) || 0;

  const skipped =
    Number(stats.skippedFiles) || 0;

  const total = analyzed + skipped;

  const percentage = total
    ? Math.round((analyzed / total) * 100)
    : 0;

  return (
    <article className="dl-panel overflow-hidden">
      <PanelHeading
        title="Source file coverage"
        description="Recorded file processing"
        icon={FileCode2}
      />

      <div className="p-5">
        <div
          className="
            grid grid-cols-2 gap-4
          "
        >
          <div
            className="
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-surface-secondary)]
              p-4
            "
          >
            <p
              className="
                text-xs
                text-[var(--dl-text-muted)]
              "
            >
              Analyzed
            </p>

            <p
              className="
                mt-2 text-2xl
                font-semibold tabular-nums
                text-[var(--dl-accent)]
              "
            >
              {formatNumber(analyzed)}
            </p>
          </div>

          <div
            className="
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-surface-secondary)]
              p-4
            "
          >
            <p
              className="
                text-xs
                text-[var(--dl-text-muted)]
              "
            >
              Skipped
            </p>

            <p
              className="
                mt-2 text-2xl
                font-semibold tabular-nums
                text-[var(--dl-warning)]
              "
            >
              {formatNumber(skipped)}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <div
            className="
              mb-2 flex justify-between
              gap-3 text-xs
            "
          >
            <span
              className="
                text-[var(--dl-text-secondary)]
              "
            >
              Analyzed share
            </span>

            <span className="tabular-nums">
              {total ? `${percentage}%` : "—"}
            </span>
          </div>

          <div
            className="
              h-2 overflow-hidden rounded-sm
              bg-[var(--dl-surface-hover)]
            "
          >
            <div
              className="
                h-full rounded-sm
                bg-[var(--dl-accent)]
              "
              style={{
                width: `${percentage}%`,
              }}
            />
          </div>
        </div>

        <p
          className="
            mt-5 text-[11px]
            leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          Counts include repeated analysis
          runs. This percentage represents
          recorded analyzed and skipped files,
          not the entire repository coverage.
        </p>
      </div>
    </article>
  );
}

/* ========================================
   Recent Analysis Reports
   ======================================== */

function RecentAnalyses({
  reviews = [],
}) {
  return (
    <article className="dl-panel overflow-hidden">
      <PanelHeading
        title="Recent analyses"
        description="Latest repository analysis reports"
        icon={Clock}
        action={
          <Link
            to="/repositories"
            className="
              dl-button dl-button-ghost
              text-xs
            "
          >
            View history
            <ArrowUpRight size={14} />
          </Link>
        }
      />

      {reviews.length > 0 ? (
        <div className="dl-table-wrapper">
          <table className="dl-table">
            <thead>
              <tr>
                <th>Repository</th>
<th>Language</th>
<th>Status</th>
<th>Quality score</th>
<th>Findings</th>
<th>Analyzed on</th>
<th>Report</th>
              </tr>
            </thead>

            <tbody>
              {reviews.map((review) => {
                const repository =
                  review.repository;

                const repositoryName =
                  repository
                    ? `${repository.owner}/${repository.repoName}`
                    : "Repository review";

                const analysisStatus =
  getAnalysisStatus(review);

const score =
  review.analysisMethod === "static-only"
    ? null
    : getValidScore(review.overallScore);

                return (
                  <tr key={review._id}>
                    {/* Repository */}

                    <td>
                      <Link
                        to={`/analysis/${review._id}`}
                        className="
                          flex items-center
                          gap-3
                        "
                      >
                        <div
                          className="
                            flex h-9 w-9
                            shrink-0 items-center
                            justify-center
                            rounded-md border
                            border-[var(--dl-border)]
                            bg-[var(--dl-surface-secondary)]
                          "
                        >
                          <Github size={17} />
                        </div>

                        <div className="min-w-0">
                          <p
                            className="
                              max-w-[220px]
                              truncate
                              text-xs font-medium
                              text-[var(--dl-text)]
                              hover:text-[var(--dl-accent)]
                            "
                            title={repositoryName}
                          >
                            {repositoryName}
                          </p>

                          <p
                            className="
                              mt-1 text-[10px]
                              text-[var(--dl-text-muted)]
                            "
                          >
                            Repository review
                          </p>
                        </div>
                      </Link>
                    </td>

                    {/* Language */}

                    <td>
                      <span
                        className="
                          dl-status
                          dl-status-neutral
                          whitespace-nowrap
                        "
                      >
                        {repository?.language ||
                          "Unknown"}
                      </span>
                    </td>

                    {/* Analysis Status */}

<td>
  <span
    className={`
      dl-status
      ${analysisStatus.className}
      whitespace-nowrap
    `}
  >
    {analysisStatus.label}
  </span>
</td>

                    {/* Quality Score */}

                    <td>
                      <div className="min-w-[90px]">
                        <span
                          className="
                            text-sm font-semibold
                            tabular-nums
                          "
                          style={{
                            color:
                              getScoreColor(score),
                          }}
                        >
                          {score ?? "N/A"}
                        </span>

                        {score !== undefined &&
                          score !== null && (
                            <span
                              className="
                                text-[10px]
                                text-[var(--dl-text-muted)]
                              "
                            >
                              /100
                            </span>
                          )}

                        {typeof score ===
                          "number" && (
                          <div
                            className="
                              mt-2 h-1
                              overflow-hidden
                              rounded-sm
                              bg-[var(--dl-surface-hover)]
                            "
                          >
                            <div
                              className="
                                h-full rounded-sm
                              "
                              style={{
                                width: `${
                                  Math.max(
                                    0,
                                    Math.min(
                                      100,
                                      score
                                    )
                                  )
                                }%`,
                                backgroundColor:
                                  getScoreColor(
                                    score
                                  ),
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Findings */}

                    <td>
                      <span
                        className={`
                          dl-status
                          ${
                            review.issueCount > 0
                              ? "dl-status-warning"
                              : "dl-status-neutral"
                          }
                        `}
                      >
                        {review.analysisMethod === "static-only" &&
 review.issueCount === 0
  ? "Not assessed"
  : review.issueCount ?? "N/A"}
                      </span>
                    </td>

                    {/* Analysis Date */}

                    <td>
                      <span
                        className="
                          whitespace-nowrap
                          text-xs
                        "
                      >
                        {formatDate(
                          review.createdAt
                        )}
                      </span>
                    </td>

                    {/* Report Action */}

                    <td>
                      <Link
                        to={`/analysis/${review._id}`}
                        aria-label={`Open report for ${repositoryName}`}
                        className="
                          dl-icon-button
                        "
                        title="Open analysis report"
                      >
                        <ArrowUpRight size={18} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={FolderGit2}
          title="No repository analyses yet"
          description="
            Connect your first GitHub repository
            to begin exploring code quality
            and potential issues.
          "
          action={
            <Link
              to="/analyze"
              className="
                dl-button dl-button-primary
              "
            >
              <ScanSearch size={16} />
              Start first analysis
            </Link>
          }
        />
      )}
    </article>
  );
}

/* ========================================
   Dashboard Loading State
   ======================================== */

function DashboardLoading() {
  return (
    <div
      aria-live="polite"
      aria-busy="true"
      className="space-y-6"
    >
      <div
        className="
          grid gap-4
          sm:grid-cols-2 xl:grid-cols-4
        "
      >
        {Array.from({ length: 4 }).map(
          (_, index) => (
            <div
              key={index}
              className="
                dl-panel animate-pulse p-5
              "
            >
              <div
                className="
                  h-3 w-24 rounded
                  bg-[var(--dl-surface-hover)]
                "
              />

              <div
                className="
                  mt-6 h-8 w-16 rounded
                  bg-[var(--dl-surface-hover)]
                "
              />

              <div
                className="
                  mt-4 h-2 w-32 rounded
                  bg-[var(--dl-surface-hover)]
                "
              />
            </div>
          )
        )}
      </div>

      <div
        className="
          dl-panel flex min-h-[280px]
          flex-col items-center
          justify-center gap-4
        "
      >
        <span
          className="dl-spinner"
          aria-hidden="true"
        />

        <p
          className="
            text-xs
            text-[var(--dl-text-muted)]
          "
        >
          Loading workspace data...
        </p>
      </div>
    </div>
  );
}

/* ========================================
   Dashboard Error State
   ======================================== */

function DashboardError({
  error,
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="
        rounded-lg border
        border-[var(--dl-error)]
        bg-[var(--dl-error-bg)]
        p-6
      "
    >
      <div className="flex items-start gap-4">
        <AlertTriangle
          size={22}
          className="
            shrink-0
            text-[var(--dl-error)]
          "
        />

        <div>
          <h2
            className="
              text-sm font-semibold
              text-[var(--dl-error)]
            "
          >
            Unable to load dashboard
          </h2>

          <p
            className="
              mt-2 break-words text-xs
              text-[var(--dl-text-secondary)]
            "
          >
            {error}
          </p>

          <button
            type="button"
            onClick={onRetry}
            className="
              dl-button dl-button-secondary
              mt-5
            "
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Main Dashboard Page
   ======================================== */

export default function DashboardPage() {
  const { user } = useAuth();

  const [dashboard, setDashboard] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);


  /* ========================================
     Fetch Dashboard Data
     ======================================== */

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const result = await request(
          "/repositories/dashboard",
          {
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) {
          return;
        }

        setDashboard(result);

      } catch (requestError) {
        // Ignore intentional request cancellations.
        if (
          controller.signal.aborted ||
          isRequestCancelled(requestError)
        ) {
          return;
        }

        // Display genuine API or network errors.
        setError(
          requestError.message ||
            "Unable to retrieve dashboard data."
        );

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      controller.abort();
    };

  }, [refreshKey]);

  /* Refresh Handler */

  function refreshDashboard() {
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  /* Normalize API Data */

  const stats = dashboard?.stats || {};

  const scoreHistory =
    dashboard?.scoreHistory || [];

  const severities =
    dashboard?.severities || [];

  const categories =
    dashboard?.categories || [];

  const recentReviews =
    dashboard?.recentReviews || [];

  return (
    <Layout>
      <div
        className="
          mx-auto max-w-[1600px]
          px-4 py-7
          sm:px-6 lg:px-8
        "
      >
        {/* Dashboard Heading */}

        <header
          className="
            mb-8 flex flex-col
            justify-between gap-5
            sm:flex-row sm:items-end
          "
        >
          <div>
            <div
              className="
                mb-3 flex items-center gap-2
              "
            >
              <GitBranch
                size={14}
                className="
                  text-[var(--dl-accent)]
                "
              />

              <span
                className="
                  dl-section-label
                  text-[var(--dl-accent)]
                "
              >
                Workspace overview
              </span>
            </div>

            <h1
              className="
                dl-heading text-3xl
                md:text-4xl
              "
            >
              Welcome back,{" "}
              {user?.name ||
                user?.username ||
                "Developer"}
            </h1>

            <p
              className="
                dl-description mt-3
                max-w-xl text-sm
              "
            >
              Monitor repository analysis,
              investigate potential findings
              and manage your engineering
              workspace.
            </p>
          </div>

          <div
            className="
              flex flex-wrap items-center
              gap-2
            "
          >
            <button
              type="button"
              onClick={refreshDashboard}
              disabled={loading}
              aria-label="Refresh dashboard"
              className="
                dl-button dl-button-secondary
              "
            >
              <RefreshCw
                size={15}
                className={
                  loading
                    ? "animate-spin"
                    : ""
                }
              />

              Refresh
            </button>

            <Link
              to="/analyze"
              className="
                dl-button dl-button-primary
              "
            >
              <ScanSearch size={17} />

              New analysis

              <ArrowRight size={15} />
            </Link>
          </div>
        </header>

        {/* Dashboard Content */}

        {loading ? (
          <DashboardLoading />
        ) : error ? (
          <DashboardError
            error={error}
            onRetry={refreshDashboard}
          />
        ) : (
          <div className="space-y-6">
            {/* Workspace Statistics */}

            <StatisticsOverview
              stats={stats}
            />

            {/* Quality and Severity */}

            <section
              className="
                grid gap-6
                xl:grid-cols-[1.6fr_1fr]
              "
            >
              <QualityHistory
                points={scoreHistory}
              />

              <FindingSeverity
                severities={severities}
              />
            </section>

            {/* Categories and Coverage */}

            <section
              className="
                grid gap-6
                lg:grid-cols-2
              "
            >
              <FindingCategories
                categories={categories}
              />

              <FileCoverage
                stats={stats}
              />
            </section>

            {/* Recent Analysis Reports */}

            <RecentAnalyses
              reviews={recentReviews}
            />

            {/* Analysis Disclaimer */}

            <div
              className="
                flex items-start gap-3
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-surface-secondary)]
                p-4
              "
            >
              <Info
                size={17}
                className="
                  mt-0.5 shrink-0
                  text-[var(--dl-info)]
                "
              />

              <div>
                <p
                  className="
                    text-xs font-medium
                    text-[var(--dl-text)]
                  "
                >
                  Understanding your analysis
                </p>

                <p
                  className="
                    mt-1 text-[11px]
                    leading-relaxed
                    text-[var(--dl-text-muted)]
                  "
                >
                  AI quality scores are estimates based on
the available analysis coverage.
Static-only reports do not receive AI
quality scores. Partial reports may contain
incomplete findings. A lack of reported
findings does not guarantee secure or
error-free code. Repeated repository reviews
contribute separately to dashboard totals.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}