import { useMemo, useState } from "react";

import {
  FileText,
  Download,
  Printer,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Code2,
  GitBranch,
  Github,
  Database,
  Layers,
  Workflow,
  Calendar,
  Target,
  Info,
  Search,
  ChevronRight,
  CheckCircle2,
  FileJson,
  ListChecks,
  Activity,
  ArrowUpRight,
} from "lucide-react";

/* ========================================
   Configuration
   ======================================== */

const SEVERITIES = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "UNKNOWN",
];

const SEVERITY_COLORS = {
  CRITICAL: "var(--dl-error)",
  HIGH: "var(--dl-error)",
  MEDIUM: "var(--dl-warning)",
  LOW: "var(--dl-info)",
  UNKNOWN: "var(--dl-text-muted)",
};

const REPORT_SECTIONS = [
  { id: "summary", label: "Executive summary", icon: FileText },
  { id: "repository", label: "Repository information", icon: Github },
  { id: "quality", label: "Quality assessment", icon: Activity },
  { id: "performance", label: "Performance assessment", icon: Activity },
  { id: "coverage", label: "Analysis coverage", icon: Target },
  { id: "findings", label: "Technical findings", icon: ShieldCheck },
  { id: "architecture", label: "Architecture", icon: Layers },
  { id: "execution", label: "Execution flows", icon: Workflow },
  { id: "roadmap", label: "Improvement roadmap", icon: ListChecks },
  { id: "recommendations", label: "Recommendations", icon: CheckCircle2 },
  { id: "limitations", label: "Analysis limitations", icon: Info },
];

/* ========================================
   Utility Functions
   ======================================== */

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function asText(value, fallback = "") {
  return typeof value === "string" && value.trim()
    ? value
    : fallback;
}

function asNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function formatNumber(value) {
  const number = asNumber(value);

  return number === null
    ? "Unavailable"
    : number.toLocaleString();
}

function formatDate(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleString();
}

function formatBytes(value) {
  const number = asNumber(value);

  if (number === null || number < 0) {
    return "Unavailable";
  }

  if (number < 1024) return `${number} B`;

  if (number < 1024 * 1024) {
    return `${(number / 1024).toFixed(2)} KB`;
  }

  return `${(number / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeSeverity(value) {
  const severity = String(value || "").toUpperCase();

  return SEVERITIES.includes(severity)
    ? severity
    : "UNKNOWN";
}

function getScoreColor(value) {
  const score = asNumber(value);

  if (score === null) {
    return "var(--dl-text-muted)";
  }

  if (score >= 80) return "var(--dl-success)";
  if (score >= 60) return "var(--dl-warning)";

  return "var(--dl-error)";
}

function safeFilename(value) {
  return String(value || "repository")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(0, 100);
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/* ========================================
   Report Data Normalization
   ======================================== */

function normalizeReport(
  review,
  repository,
  architecture,
  executionFlows
) {
  if (!review || typeof review !== "object") {
    return null;
  }

  const repo =
    repository ||
    (
      typeof review.repository === "object"
        ? review.repository
        : {}
    ) ||
    {};

  const stats = review.analysisStats || {};
  const performance = review.performanceAnalysis;
  const performanceAnalysis = performance && typeof performance === "object"
    ? performance : null;
  const performanceScoreMethod = asText(review.performanceScoreMethod, "Not recorded");
  const aiCoverage = {
    status: asText(review.aiAnalysisStatus, "Not recorded"),
    percentage: asNumber(stats.aiCoveragePercentage),
    total: asNumber(stats.aiTotalBatchCount),
    completed: asNumber(stats.aiCompletedBatchCount),
    cached: asNumber(stats.aiCachedBatchCount),
    fresh: asNumber(stats.aiFreshBatchCount),
    remaining: asNumber(stats.aiUnreviewedBatchCount),
  };

  const issues = asArray(review.issues)
    .filter((issue) => typeof issue === "object")
    .map((issue, index) => ({
      id: `DL-${String(index + 1).padStart(3, "0")}`,

      title: asText(
        issue.title,
        "Untitled finding"
      ),

      category: asText(
        issue.category,
        "Unclassified"
      ),

      severity: normalizeSeverity(issue.severity),

      file: asText(issue.file),

      line:
        Number.isInteger(issue.lineNumber ?? issue.line) &&
        (issue.lineNumber ?? issue.line) > 0
          ? (issue.lineNumber ?? issue.line)
          : null,

      description: asText(issue.description),

      recommendation: asText(issue.recommendation),

      evidence: asText(issue.originalCode, asText(issue.evidence)),
    }))
    .sort(
      (a, b) =>
        SEVERITIES.indexOf(a.severity) -
        SEVERITIES.indexOf(b.severity)
    );

  const severityCounts = Object.fromEntries(
    SEVERITIES.map((severity) => [
      severity,
      issues.filter(
        (issue) => issue.severity === severity
      ).length,
    ])
  );

  const categoryCounts = new Map();

  issues.forEach((issue) => {
    categoryCounts.set(
      issue.category,
      (categoryCounts.get(issue.category) || 0) + 1
    );
  });

  const scores = [
    {
      label: "Overall score",
      value: asNumber(review.overallScore),
    },
    {
      label: "Code quality",
      value: asNumber(review.codeQualityScore),
    },
    {
      label: "Security",
      value: asNumber(review.securityScore),
    },
    {
      label: "Maintainability",
      value: asNumber(review.maintainabilityScore),
    },
    {
      label: "Performance",
      value: asNumber(review.performanceScore),
    },
  ];

  const recommendations = asArray(
    review.recommendations
  )
    .filter((item) => typeof item === "string")
    .filter((item) => item.trim());

  const analyzedFiles = asArray(review.analyzedFiles)
    .filter((file) => typeof file === "string");

  return {
    id: String(review._id || review.id || ""),

    repository: {
      name: asText(repo.repoName, "Repository"),
      owner: asText(repo.owner),
      description: asText(repo.description),
      githubUrl: asText(repo.githubUrl),
      language: asText(repo.language),
      defaultBranch: asText(repo.defaultBranch),
      stars: asNumber(repo.stars),
      forks: asNumber(repo.forks),
    },

    createdAt: review.createdAt || null,

    commitReference: asText(review.commitReference),

    status: asText(review.status, "Unknown"),

    summary: asText(
      review.summary,
      "No executive summary was provided."
    ),

    scores,
    performanceAnalysis,
    performanceScoreMethod,
    analysisMethod: asText(review.analysisMethod, "Not recorded"),
    aiCoverage,
    limitations: [...new Set([
      ...asArray(review.limitations),
      ...asArray(performanceAnalysis?.limitations),
    ].filter(item => typeof item === "string"))],

    issues,

    severityCounts,

    categories: [...categoryCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),

    recommendations,

    analyzedFiles,

    coverage: {
      analyzedFileCount:
        asNumber(stats.analyzedFileCount) ??
        analyzedFiles.length,

      skippedFileCount:
        asNumber(stats.skippedFileCount),

      totalRepositoryFiles:
        asNumber(stats.totalRepositoryFiles),

      sourceSizeBytes:
        asNumber(stats.sourceSizeBytes),

      batchCount:
        asNumber(stats.batchCount),

      treeTruncated:
        typeof stats.treeTruncated === "boolean"
          ? stats.treeTruncated
          : null,
    },

    architecture:
      architecture ||
      review.architecture ||
      null,

    executionFlows: asArray(
      executionFlows ?? review.executionFlows
    ),
  };
}

/* ========================================
   Markdown Report Generator
   ======================================== */

function performanceRows(report) {
  const p = report.performanceAnalysis;
  const m = p?.metrics || {};
  return [
    ["Final performance score", scoreText(report.scores.find(s => s.label === "Performance")?.value)],
    ["Final score method", report.performanceScoreMethod],
    ["Static performance estimate", scoreText(p?.performanceScore)],
    ["Static score method", p?.scoreMethod],
    ["Engine version", p?.engineVersion],
    ["Static assessment status", p?.status],
    ["Selected files", m.totalFiles],
    ["Scored files", m.scoredFiles],
    ["Skipped files", m.skippedFiles],
    ["Insufficient evidence files", m.insufficientEvidenceFiles],
    ["Performance coverage", percentText(m.coveragePercentage)],
    ["Reported risks", m.findingCount],
    ["Omitted findings", m.omittedFindingCount],
    ["Performance AI requests", m.aiRequests],
  ];
}

function scoreText(value) {
  const n = asNumber(value);
  return n === null || n < 0 || n > 100 ? "Unavailable" : `${n}/100`;
}

function percentText(value) {
  const n = asNumber(value);
  return n === null ? "Unavailable" : `${n}%`;
}

function aiRows(report) {
  const a = report.aiCoverage;
  return [["Analysis method", report.analysisMethod], ["AI status", a.status],
    ["AI batch coverage", percentText(a.percentage)], ["Total batches", a.total],
    ["Completed batches", a.completed], ["Cached batches", a.cached],
    ["Fresh batches", a.fresh], ["Remaining batches", a.remaining]];
}

function buildMarkdown(report) {
  const lines = [];

  const repositoryName = [
    report.repository.owner,
    report.repository.name,
  ].filter(Boolean).join("/");

  lines.push(
    "# DevLens — Technical Repository Report",
    "",
    `Repository: ${repositoryName}`,
    `Analysis date: ${formatDate(report.createdAt)}`,
    `Commit reference: ${report.commitReference || "Unavailable"}`,
    `Report ID: ${report.id || "Unavailable"}`,
    `Analysis status: ${report.status}`,
    "",
    "---",
    "",
    "## 1. Executive Summary",
    "",
    report.summary,
    "",
    "## 2. Repository Information",
    "",
    `- Repository: ${repositoryName}`,
    `- GitHub URL: ${report.repository.githubUrl || "Unavailable"}`,
    `- Primary language: ${report.repository.language || "Unavailable"}`,
    `- Default branch: ${report.repository.defaultBranch || "Unavailable"}`,
    `- Description: ${report.repository.description || "Unavailable"}`,
    "",
    "## 3. Quality Assessment",
    ""
  );

  report.scores.forEach((score) => {
    lines.push(
      `- ${score.label}: ${
        score.value === null
          ? "Unavailable"
          : `${score.value}/100`
      }`
    );
  });

  lines.push("", "## 4. Performance Assessment", "");
  performanceRows(report).forEach(([label, value]) => lines.push(`- ${label}: ${value ?? "Unavailable"}`));
  const p = report.performanceAnalysis;
  lines.push("", p?.summary || "Detailed static assessment unavailable.", "",
    "Static estimates are not measured runtime benchmarks.", "", "### File-level performance results");
  asArray(p?.files).forEach(file => lines.push(`- ${file.path || "Unknown file"}: ${scoreText(file.performanceScore)} (${file.status || "Unknown"})`));
  lines.push("", "### Performance findings");
  if (!asArray(p?.findings).length) lines.push(p ? "No risks reported by available rules; this is not proof of optimal performance." : "Unavailable.");
  asArray(p?.findings).forEach(f => {
    lines.push("", `- ${f.title || "Performance risk"} (${normalizeSeverity(f.severity)}) — ${f.file || f.path || "Unknown file"}:${f.lineNumber ?? f.line ?? "Unknown"}`, f.description || "", f.recommendation || "");
    if (f.originalCode || f.evidence) lines.push("", ...String(f.originalCode || f.evidence).split("\n").map(line => `    ${line}`), "");
  });
  lines.push("", "### Performance recommendations");
  asArray(p?.recommendations).filter(x => typeof x === "string").forEach(x => lines.push(`- ${x}`));
  lines.push("", "### AI batch statistics");
  aiRows(report).forEach(([label,value]) => lines.push(`- ${label}: ${value ?? "Unavailable"}`));
  lines.push(
    "",
    "Scores are analysis estimates, not independent security or performance test results.",
    "",
    "## 5. Analysis Coverage",
    "",
    `- Analyzed files: ${formatNumber(report.coverage.analyzedFileCount)}`,
    `- Skipped files: ${formatNumber(report.coverage.skippedFileCount)}`,
    `- Reported repository files: ${formatNumber(report.coverage.totalRepositoryFiles)}`,
    `- Source size: ${formatBytes(report.coverage.sourceSizeBytes)}`,
    `- Analysis batches: ${formatNumber(report.coverage.batchCount)}`,
    `- Tree truncated: ${
      report.coverage.treeTruncated === null
        ? "Unknown"
        : report.coverage.treeTruncated
          ? "Yes"
          : "No"
    }`,
    "",
    "### Analyzed Source Files",
    ""
  );

  report.analyzedFiles.forEach((file) => {
    lines.push(`- ${file}`);
  });

  lines.push(
    "",
    "## 6. Technical Findings",
    "",
    `Total reported findings: ${report.issues.length}`,
    ""
  );

  SEVERITIES.forEach((severity) => {
    lines.push(
      `- ${severity}: ${report.severityCounts[severity]}`
    );
  });

  report.issues.forEach((issue) => {
    lines.push(
      "",
      `### ${issue.id} — ${issue.title}`,
      "",
      `- Severity: ${issue.severity}`,
      `- Category: ${issue.category}`,
      `- Source: ${issue.file || "Unavailable"}${
        issue.line ? `:${issue.line}` : ""
      }`,
      "",
      "**Description**",
      "",
      issue.description || "Not documented.",
      "",
      "**Recommendation**",
      "",
      issue.recommendation || "Not documented."
    );

    if (issue.evidence) {
      lines.push(
        "",
        "**Reported source evidence**",
        "",
        ...issue.evidence
          .split("\n")
          .map((line) => `    ${line}`),
        ""
      );
    }
  });

  lines.push("", "## 7. Architecture", "");

  if (report.architecture) {
    const architecture = report.architecture;

    lines.push(
      architecture.summary || "No architecture summary provided.",
      "",
      `Architecture type: ${architecture.architectureType || "Unavailable"}`,
      "",
      "### Technology Stack",
      ""
    );

    asArray(architecture.technologies).forEach((item) => {
      if (typeof item === "string") {
        lines.push(`- ${item}`);
      } else {
        lines.push(
          `- ${item.name || "Unknown"} ${item.version || ""}: ${item.purpose || ""}`
        );
      }
    });

    lines.push("", "### Architecture Components", "");

    asArray(architecture.nodes).forEach((node) => {
      lines.push(
        `- ${node.title || node.name || node.id}: ${node.description || ""}`
      );
    });

    lines.push("", "### Module Relationships", "");

    asArray(architecture.connections).forEach((connection) => {
      lines.push(
        `- ${connection.source} → ${connection.target}: ${connection.label || connection.type || ""}`
      );
    });

    lines.push("", "### Database Architecture", "");

    const database = architecture.database || {};

    lines.push(
      `Database engine: ${database.engine || "Unavailable"}`,
      "",
      database.description || ""
    );

    asArray(database.entities).forEach((entity) => {
      lines.push("", `#### ${entity.name}`, "");

      asArray(entity.fields).forEach((field) => {
        lines.push(
          `- ${field.name}: ${field.type || "Unknown"}`
        );
      });
    });

    lines.push("", "### Architecture Recommendations", "");

    asArray(architecture.recommendations).forEach((item) => {
      lines.push(`- ${item}`);
    });
  } else {
    lines.push("Architecture analysis is unavailable.");
  }

  lines.push("", "## 8. Execution Flows", "");

  if (!report.executionFlows.length) {
    lines.push("Execution flow analysis is unavailable.");
  }

  report.executionFlows.forEach((flow) => {
    lines.push(
      "",
      `### ${flow.title || "Execution flow"}`,
      "",
      flow.description || "",
      ""
    );

    asArray(flow.steps).forEach((step, index) => {
      lines.push(
        `${index + 1}. **${step.title || "Execution step"}**`,
        `   - Description: ${step.description || "Unavailable"}`,
        `   - Source: ${step.file || "Unavailable"}${
          step.line ? `:${step.line}` : ""
        }`,
        `   - Function: ${step.functionName || "Unavailable"}`
      );
    });
  });

  lines.push("", "## 9. Improvement Roadmap", "");

  const roadmap = buildRoadmap(report.issues);

  roadmap.forEach((phase) => {
    lines.push(
      `### ${phase.title}`,
      "",
      phase.description,
      ""
    );

    phase.issues.forEach((issue) => {
      lines.push(
        `- [ ] ${issue.id}: ${issue.title}`
      );
    });

    lines.push("");
  });

  lines.push("## 10. Recommendations", "");

  report.recommendations.forEach((item, index) => {
    lines.push(`${index + 1}. ${item}`);
  });

  lines.push(
    "",
    "## 11. Analysis Limitations",
    "",
    ...report.limitations.map(item => `- ${item}`),
    "- Findings are generated from available repository source and require developer verification.",
    "- Analysis may cover only a subset of repository files.",
    "- A reported commit reference does not independently verify that every source file was fetched at that commit.",
    "- Execution flows describe inferred source behavior, not captured runtime traces.",
    "- Quality scores do not replace security audits, tests or performance benchmarks.",
    "- Missing findings do not establish that the repository is defect-free.",
    "",
    "---",
    "",
    "Generated using DevLens — Code Intelligence & Engineering."
  );

  return lines.join("\n");
}

/* ========================================
   Priority-Based Improvement Roadmap
   ======================================== */

function buildRoadmap(issues) {
  const phases = [
    {
      id: "urgent",
      title: "Phase 1 — Urgent verification",
      description:
        "Verify reported critical and high-severity findings first.",
      severities: ["CRITICAL", "HIGH"],
      color: "var(--dl-error)",
    },
    {
      id: "improvement",
      title: "Phase 2 — Engineering improvements",
      description:
        "Review medium-severity findings and improve reliability and maintainability.",
      severities: ["MEDIUM"],
      color: "var(--dl-warning)",
    },
    {
      id: "refinement",
      title: "Phase 3 — Refinement",
      description:
        "Review lower-severity findings and complete remaining improvements.",
      severities: ["LOW"],
      color: "var(--dl-info)",
    },
    {
      id: "classification",
      title: "Phase 4 — Unclassified findings",
      description:
        "Investigate findings whose severity has not been established.",
      severities: ["UNKNOWN"],
      color: "var(--dl-text-muted)",
    },
  ];

  return phases.map((phase) => ({
    ...phase,

    issues: issues.filter((issue) =>
      phase.severities.includes(issue.severity)
    ),
  }));
}

/* ========================================
   Reusable Report Section
   ======================================== */

function ReportSection({
  id,
  number,
  title,
  icon: Icon,
  children,
}) {
  return (
    <section
      id={`report-${id}`}
      className="
        scroll-mt-24 border-b
        border-[var(--dl-border)]
        p-5 sm:p-7
      "
    >
      <div className="mb-5 flex items-center gap-3">
        <span
          className="
            font-mono text-xs
            text-[var(--dl-text-muted)]
          "
        >
          {String(number).padStart(2, "0")}
        </span>

        <Icon
          size={19}
          className="text-[var(--dl-accent)]"
        />

        <h2 className="text-base font-semibold">
          {title}
        </h2>
      </div>

      {children}
    </section>
  );
}

function EmptyMessage({ children }) {
  return (
    <div
      className="
        rounded-md border
        border-[var(--dl-border)]
        bg-[var(--dl-bg)] p-4
        text-xs leading-6
        text-[var(--dl-text-muted)]
      "
    >
      {children}
    </div>
  );
}

function InformationRow({ label, value }) {
  return (
    <div
      className="
        grid gap-2 border-b
        border-[var(--dl-border)]
        py-3 sm:grid-cols-[170px_minmax(0,1fr)]
      "
    >
      <span className="dl-muted text-xs">
        {label}
      </span>

      <span
        className="
          break-all text-xs
          text-[var(--dl-text-secondary)]
        "
      >
        {value ?? "Unavailable"}
      </span>
    </div>
  );
}

/* ========================================
   Report Header
   ======================================== */

function ReportHeader({ report }) {
  return (
    <header
      className="
        border-b border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        p-6 sm:p-8
      "
    >
      <div className="flex items-center gap-2">
        <Code2
          size={24}
          className="text-[var(--dl-accent)]"
        />

        <span className="text-xl font-semibold">
          devlens
          <span className="text-[var(--dl-accent)]">
            .
          </span>
        </span>
      </div>

      <p className="dl-section-label mt-8">
        Repository engineering assessment
      </p>

      <h1
        className="
          mt-3 text-2xl font-semibold
          tracking-tight sm:text-3xl
        "
      >
        Technical Analysis Report
      </h1>

      <div
        className="
          mt-5 flex items-center gap-2
          text-sm text-[var(--dl-text-secondary)]
        "
      >
        <Github size={17} />

        <span className="break-all">
          {report.repository.owner
            ? `${report.repository.owner}/`
            : ""}
          {report.repository.name}
        </span>
      </div>

      <div
        className="
          mt-6 grid gap-4
          border-t border-[var(--dl-border)]
          pt-5 sm:grid-cols-2
        "
      >
        <div>
          <p className="dl-section-label">
            Analysis date
          </p>

          <p className="mt-2 text-xs">
            {formatDate(report.createdAt)}
          </p>
        </div>

        <div>
          <p className="dl-section-label">
            Commit reference
          </p>

          <p
            className="
              mt-2 break-all font-mono
              text-xs text-[var(--dl-info)]
            "
          >
            {report.commitReference || "Unavailable"}
          </p>
        </div>

        <div>
          <p className="dl-section-label">
            Report identifier
          </p>

          <p className="mt-2 break-all font-mono text-xs">
            {report.id || "Unavailable"}
          </p>
        </div>

        <div>
          <p className="dl-section-label">
            Analysis status
          </p>

          <p className="mt-2 text-xs capitalize">
            {report.status}
          </p>
        </div>
      </div>
    </header>
  );
}

/* ========================================
   Export Toolbar
   ======================================== */

function ExportToolbar({ report, markdown }) {
  const [copied, setCopied] = useState(false);
  const [exportError, setExportError] = useState("");

  const filename = safeFilename(
    `${report.repository.owner}-${report.repository.name}-devlens-report`
  );

  async function copyReport() {
    setExportError("");

    try {
      await navigator.clipboard.writeText(markdown);

      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setExportError(
        "Clipboard access is unavailable. Export Markdown instead."
      );
    }
  }

  function exportMarkdown() {
    downloadFile(
      markdown,
      `${filename}.md`,
      "text/markdown;charset=utf-8"
    );
  }

  function exportJSON() {
    downloadFile(
      JSON.stringify(report, null, 2),
      `${filename}.json`,
      "application/json;charset=utf-8"
    );
  }

  function printReport() {
    window.print();
  }

  return (
    <div className="dl-report-no-print">
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
          border-b border-[var(--dl-border)]
          p-4
        "
      >
        <div className="flex items-center gap-3">
          <FileText
            size={21}
            className="text-[var(--dl-accent)]"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Technical report
            </h2>

            <p className="dl-muted mt-1 text-[11px]">
              Review and export repository documentation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyReport}
            className="dl-button dl-button-secondary text-xs"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}

            {copied ? "Copied" : "Copy"}
          </button>

          <button
            type="button"
            onClick={exportMarkdown}
            className="dl-button dl-button-secondary text-xs"
          >
            <Download size={14} />

            Markdown
          </button>

          <button
            type="button"
            onClick={exportJSON}
            className="dl-button dl-button-secondary text-xs"
          >
            <FileJson size={14} />

            JSON
          </button>

          <button
            type="button"
            onClick={printReport}
            className="dl-button dl-button-primary text-xs"
          >
            <Printer size={14} />

            Save as PDF
          </button>
        </div>
      </div>

      {exportError && (
        <p
          role="alert"
          className="
            border-b border-[var(--dl-border)]
            bg-[var(--dl-error-bg)]
            p-3 text-xs
            text-[var(--dl-error)]
          "
        >
          {exportError}
        </p>
      )}
    </div>
  );
}

/* ========================================
   Table of Contents
   ======================================== */

function ReportNavigation() {
  const [activeSection, setActiveSection] =
    useState("summary");

  function navigateToSection(id) {
    setActiveSection(id);

    document
      .getElementById(`report-${id}`)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  }

  return (
    <aside
      className="
        dl-report-no-print
        border-b border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        lg:border-b-0 lg:border-r
      "
    >
      <div className="p-4 lg:sticky lg:top-20">
        <p className="dl-section-label mb-4">
          Table of contents
        </p>

        <nav aria-label="Report sections">
          {REPORT_SECTIONS.map((section, index) => {
            const Icon = section.icon;

            return (
              <button
                key={section.id}
                type="button"
                onClick={() =>
                  navigateToSection(section.id)
                }
                className={`
                  mb-1 flex w-full items-center
                  gap-2 rounded-md px-3 py-3
                  text-left text-[11px]
                  ${
                    activeSection === section.id
                      ? "bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]"
                      : "text-[var(--dl-text-secondary)] hover:bg-[var(--dl-surface-hover)]"
                  }
                `}
              >
                <span className="font-mono opacity-60">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <Icon size={14} className="shrink-0" />

                <span className="flex-1">
                  {section.label}
                </span>

                <ChevronRight size={12} />
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

/* ========================================
   Executive Summary
   ======================================== */

function ExecutiveSummary({ report }) {
  return (
    <ReportSection
      id="summary"
      number={1}
      title="Executive summary"
      icon={FileText}
    >
      <p
        className="
          whitespace-pre-wrap break-words
          text-sm leading-7
          text-[var(--dl-text-secondary)]
        "
      >
        {report.summary}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            label: "Overall score",
            value: report.scores[0].value === null
              ? "N/A"
              : `${report.scores[0].value}/100`,
            color: getScoreColor(report.scores[0].value),
          },
          {
            label: "Reported findings",
            value: report.issues.length,
            color: "var(--dl-info)",
          },
          {
            label: "Critical & high",
            value:
              report.severityCounts.CRITICAL +
              report.severityCounts.HIGH,
            color: "var(--dl-error)",
          },
          {
            label: "Analyzed files",
            value: report.coverage.analyzedFileCount,
            color: "var(--dl-accent)",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-bg)] p-4
            "
          >
            <p
              className="font-mono text-xl font-semibold"
              style={{ color: item.color }}
            >
              {item.value}
            </p>

            <p className="dl-muted mt-3 text-[11px]">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </ReportSection>
  );
}

/* ========================================
   Repository Information
   ======================================== */

function RepositoryInformation({ report }) {
  const repo = report.repository;

  return (
    <ReportSection
      id="repository"
      number={2}
      title="Repository information"
      icon={Github}
    >
      <InformationRow
        label="Repository name"
        value={repo.name}
      />

      <InformationRow
        label="Repository owner"
        value={repo.owner || "Unavailable"}
      />

      <InformationRow
        label="GitHub URL"
        value={repo.githubUrl || "Unavailable"}
      />

      <InformationRow
        label="Primary language"
        value={repo.language || "Unavailable"}
      />

      <InformationRow
        label="Default branch"
        value={repo.defaultBranch || "Unavailable"}
      />

      <InformationRow
        label="GitHub stars"
        value={formatNumber(repo.stars)}
      />

      <InformationRow
        label="GitHub forks"
        value={formatNumber(repo.forks)}
      />

      <InformationRow
        label="Description"
        value={repo.description || "Unavailable"}
      />
    </ReportSection>
  );
}

/* ========================================
   Quality Assessment
   ======================================== */

function QualityAssessment({ report }) {
  return (
    <ReportSection
      id="quality"
      number={3}
      title="Quality assessment"
      icon={Activity}
    >
      <div className="space-y-5">
        {report.scores.map((score) => {
          const color = getScoreColor(score.value);

          const width = Math.max(
            0,
            Math.min(100, score.value ?? 0)
          );

          return (
            <div key={score.label}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium">
                  {score.label}
                </span>

                <span
                  className="font-mono text-xs"
                  style={{ color }}
                >
                  {score.value === null
                    ? "Unavailable"
                    : `${score.value}/100`}
                </span>
              </div>

              <div
                className="
                  h-2 overflow-hidden rounded-sm
                  bg-[var(--dl-surface-hover)]
                "
              >
                <div
                  className="h-full rounded-sm"
                  style={{
                    width: `${width}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="dl-muted mt-5 text-[11px] leading-6">
        Scores are reported analysis estimates.
        Green represents 80–100, amber represents
        60–79, and red represents below 60.
        These are presentation thresholds, not
        formal certification standards. Individual
        scores may share the same underlying estimate. Performance method: {report.performanceScoreMethod}.
      </p>
    </ReportSection>
  );
}

/* ========================================
   Analysis Coverage
   ======================================== */

function PerformanceAssessment({ report, onOpenFile }) {
  const p = report.performanceAnalysis;
  return (
    <ReportSection id="performance" number={4} title="Performance assessment" icon={Activity}>
      {performanceRows(report).map(([label, value]) => <InformationRow key={label} label={label} value={value} />)}
      <p className="dl-muted my-4 text-xs leading-6">{p?.summary || "Detailed static assessment unavailable for this report."} Static estimates are not measured runtime benchmarks.</p>
      <h3 className="my-4 text-sm font-semibold">File-level performance results</h3>
      {asArray(p?.files).map((file, index) => <InformationRow key={index} label={file.path || "Unknown file"} value={`${scoreText(file.performanceScore)} — ${file.status || "Unknown"}`} />)}
      {!asArray(p?.files).length && <EmptyMessage>No file-level results available.</EmptyMessage>}
      <h3 className="my-4 text-sm font-semibold">Potential performance risks</h3>
      {!asArray(p?.findings).length && <EmptyMessage>{p ? "No risks reported by available rules. This does not establish optimal performance." : "Performance findings unavailable."}</EmptyMessage>}
      <div className="space-y-3">
        {asArray(p?.findings).map((f, index) => (
          <article key={index} className="dl-report-finding rounded-md border border-[var(--dl-border)] p-4 space-y-3">
            <p className="text-xs font-semibold" style={{color: SEVERITY_COLORS[normalizeSeverity(f.severity)]}}>{normalizeSeverity(f.severity)} — {f.title || "Performance risk"}</p>
            <p className="break-all font-mono text-xs">{f.file || f.path || "Unknown file"}:{f.lineNumber ?? f.line ?? "Unknown"}</p>
            <p className="text-xs leading-6">{f.description}</p>
            {(f.originalCode || f.evidence) && <pre className="whitespace-pre-wrap break-all text-xs"><code>{f.originalCode || f.evidence}</code></pre>}
            <p className="text-xs leading-6">{f.recommendation}</p>
            {(f.file || f.path) && typeof onOpenFile === "function" && <button type="button" className="dl-report-no-print dl-button dl-button-secondary" onClick={() => onOpenFile(f.file || f.path, f.lineNumber ?? f.line)}>Inspect source code</button>}
          </article>
        ))}
      </div>
      <h3 className="my-4 text-sm font-semibold">Performance recommendations</h3>
      {asArray(p?.recommendations).filter(x => typeof x === "string").map((item, index) => <p key={index} className="mb-2 text-xs leading-6">{item}</p>)}
    </ReportSection>
  );
}

function AnalysisCoverage({ report }) {
  const coverage = report.coverage;

  return (
    <ReportSection
      id="coverage"
      number={5}
      title="Analysis coverage"
      icon={Target}
    >
      <InformationRow
        label="Analyzed files"
        value={formatNumber(coverage.analyzedFileCount)}
      />

      <InformationRow
        label="Skipped files"
        value={formatNumber(coverage.skippedFileCount)}
      />

      <InformationRow
        label="Reported repository files"
        value={formatNumber(coverage.totalRepositoryFiles)}
      />

      <InformationRow
        label="Source size"
        value={formatBytes(coverage.sourceSizeBytes)}
      />

      <InformationRow
        label="Analysis batches"
        value={formatNumber(coverage.batchCount)}
      />

      <InformationRow
        label="Repository tree truncated"
        value={
          coverage.treeTruncated === null
            ? "Unknown"
            : coverage.treeTruncated
              ? "Yes"
              : "No"
        }
      />

      <h3 className="my-4 text-sm font-semibold">AI batch statistics</h3>
      {aiRows(report).map(([label,value]) => <InformationRow key={label} label={label} value={value} />)}
      <p className="dl-muted mt-3 text-xs">AI batch coverage refers to selected source batches, not the entire repository.</p>
      <h3 className="mb-3 mt-6 text-xs font-semibold">
        Analyzed source files
      </h3>

      {report.analyzedFiles.length ? (
        <div className="space-y-2">
          {report.analyzedFiles.map((file, index) => (
            <div
              key={index}
              className="
                flex items-start gap-2
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-3
              "
            >
              <Code2
                size={14}
                className="
                  mt-0.5 shrink-0
                  text-[var(--dl-info)]
                "
              />

              <span className="break-all font-mono text-[11px]">
                {file}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <EmptyMessage>
          No analyzed file list was provided.
        </EmptyMessage>
      )}
    </ReportSection>
  );
}

/* ========================================
   Technical Findings
   ======================================== */

function TechnicalFindings({
  report,
  onOpenFile,
}) {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("all");

  const filteredIssues = useMemo(() => {
    const query = search.trim().toLowerCase();

    return report.issues.filter((issue) => {
      const matchesSeverity =
        severity === "all" ||
        issue.severity === severity;

      const matchesSearch = [
        issue.title,
        issue.category,
        issue.description,
        issue.file,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);

      return matchesSeverity && matchesSearch;
    });
  }, [report.issues, search, severity]);

  function renderIssue(issue) {
    return (
      <article
        key={issue.id}
        className="
          dl-report-finding
          overflow-hidden rounded-md
          border border-[var(--dl-border)]
          bg-[var(--dl-bg)]
        "
      >
        <div
          className="
            border-b border-[var(--dl-border)]
            p-4
          "
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="dl-muted font-mono text-[10px]">
              {issue.id}
            </span>

            <span
              className="font-mono text-[10px] font-semibold"
              style={{
                color: SEVERITY_COLORS[issue.severity],
              }}
            >
              {issue.severity}
            </span>

            <span className="dl-muted text-[11px]">
              {issue.category}
            </span>
          </div>

          <h3 className="mt-3 break-words text-sm font-semibold">
            {issue.title}
          </h3>

          {issue.file && (
            <p
              className="
                mt-3 break-all font-mono
                text-[11px] text-[var(--dl-info)]
              "
            >
              {issue.file}
              {issue.line ? `:${issue.line}` : ""}
            </p>
          )}
        </div>

        <div className="space-y-5 p-4">
          <div>
            <p className="dl-section-label mb-2">
              Problem description
            </p>

            <p
              className="
                whitespace-pre-wrap break-words
                text-xs leading-6
                text-[var(--dl-text-secondary)]
              "
            >
              {issue.description || "Not documented."}
            </p>
          </div>

          {issue.evidence && (
            <div>
              <p className="dl-section-label mb-2">
                Reported source evidence
              </p>

              <pre
                className="
                  overflow-x-auto rounded-md
                  border border-[var(--dl-border)]
                  bg-[var(--dl-editor-bg)]
                  p-3 text-[11px] leading-6
                "
              >
                <code>{issue.evidence}</code>
              </pre>
            </div>
          )}

          <div>
            <p
              className="
                mb-2 text-xs font-medium
                text-[var(--dl-success)]
              "
            >
              Recommended improvement
            </p>

            <p
              className="
                whitespace-pre-wrap break-words
                text-xs leading-6
                text-[var(--dl-text-secondary)]
              "
            >
              {issue.recommendation || "Not documented."}
            </p>
          </div>

          {issue.file &&
            typeof onOpenFile === "function" && (
              <button
                type="button"
                onClick={() =>
                  onOpenFile(issue.file, issue.line)
                }
                className="
                  dl-report-no-print
                  dl-button dl-button-secondary text-xs
                "
              >
                <Code2 size={14} />

                Inspect source code

                <ArrowUpRight size={13} />
              </button>
            )}
        </div>
      </article>
    );
  }

  return (
    <ReportSection
      id="findings"
      number={6}
      title="Technical findings"
      icon={ShieldCheck}
    >
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {SEVERITIES.map((item) => (
          <div
            key={item}
            className="
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-bg)] p-3
            "
          >
            <p
              className="font-mono text-xl font-semibold"
              style={{ color: SEVERITY_COLORS[item] }}
            >
              {report.severityCounts[item]}
            </p>

            <p className="dl-muted mt-2 text-[10px]">
              {item}
            </p>
          </div>
        ))}
      </div>

      {report.categories.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-3 text-xs font-semibold">
            Finding categories
          </h3>

          {report.categories.map((category) => (
            <InformationRow
              key={category.name}
              label={category.name}
              value={category.count}
            />
          ))}
        </div>
      )}

      <div className="dl-report-no-print">
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative min-w-[180px] flex-1">
            <Search
              size={15}
              className="
                absolute left-3 top-1/2
                -translate-y-1/2
                text-[var(--dl-text-muted)]
              "
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search findings..."
              aria-label="Search technical findings"
              className="field w-full pl-9"
            />
          </div>

          <select
            value={severity}
            onChange={(event) =>
              setSeverity(event.target.value)
            }
            aria-label="Filter findings by severity"
            className="field"
          >
            <option value="all">
              All severities
            </option>

            {SEVERITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <p className="dl-muted mb-4 text-[11px]">
          Showing {filteredIssues.length} of{" "}
          {report.issues.length} findings.
        </p>
      </div>

      <div className="dl-report-screen-findings space-y-4">
        {filteredIssues.map(renderIssue)}

        {!filteredIssues.length && (
          <EmptyMessage>
            {report.issues.length
              ? "No findings match the selected filters."
              : "No findings were reported. This does not establish that the repository is defect-free."}
          </EmptyMessage>
        )}
      </div>

      {/* Printed report always includes all findings */}

      <div className="dl-report-print-only space-y-4">
        {report.issues.map(renderIssue)}

        {!report.issues.length && (
          <EmptyMessage>
            No findings were reported.
          </EmptyMessage>
        )}
      </div>
    </ReportSection>
  );
}

/* ========================================
   Architecture Report
   ======================================== */

function ArchitectureReport({ architecture }) {
  return (
    <ReportSection
      id="architecture"
      number={7}
      title="Architecture"
      icon={Layers}
    >
      {!architecture ? (
        <EmptyMessage>
          Architecture analysis is unavailable
          for this report.
        </EmptyMessage>
      ) : (
        <div className="space-y-6">
          <InformationRow
            label="Architecture type"
            value={
              architecture.architectureType ||
              "Unavailable"
            }
          />

          <p
            className="
              whitespace-pre-wrap text-sm
              leading-7 text-[var(--dl-text-secondary)]
            "
          >
            {architecture.summary}
          </p>

          <div>
            <h3 className="mb-3 text-sm font-semibold">
              Technology stack
            </h3>

            {asArray(architecture.technologies).map(
              (technology, index) => (
                <InformationRow
                  key={index}
                  label={
                    typeof technology === "string"
                      ? technology
                      : technology.name || "Unknown"
                  }
                  value={
                    typeof technology === "string"
                      ? "Detected technology"
                      : [
                          technology.version,
                          technology.purpose,
                        ].filter(Boolean).join(" — ") ||
                        "Not documented"
                  }
                />
              )
            )}
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">
              Architecture components
            </h3>

            <div className="space-y-3">
              {asArray(architecture.nodes).map(
                (node, index) => (
                  <article
                    key={index}
                    className="
                      rounded-md border
                      border-[var(--dl-border)]
                      bg-[var(--dl-bg)] p-4
                    "
                  >
                    <p className="text-xs font-semibold">
                      {node.title || node.name || node.id}
                    </p>

                    <p className="dl-muted mt-3 text-xs leading-6">
                      {node.description || "Not documented."}
                    </p>

                    {asArray(node.responsibilities).map(
                      (item, itemIndex) => (
                        <p
                          key={itemIndex}
                          className="mt-2 text-xs leading-6"
                        >
                          • {item}
                        </p>
                      )
                    )}
                  </article>
                )
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">
              Component relationships
            </h3>

            {asArray(architecture.connections).map(
              (connection, index) => (
                <InformationRow
                  key={index}
                  label={`${connection.source} → ${connection.target}`}
                  value={
                    connection.description ||
                    connection.label ||
                    connection.type ||
                    "Not documented"
                  }
                />
              )
            )}
          </div>

          {architecture.database && (
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Database
                  size={17}
                  className="text-[var(--dl-success)]"
                />

                Database architecture
              </h3>

              <InformationRow
                label="Database engine"
                value={
                  architecture.database.engine ||
                  "Unavailable"
                }
              />

              <p className="dl-muted my-3 text-xs leading-6">
                {architecture.database.description}
              </p>

              {asArray(architecture.database.entities).map(
                (entity, index) => (
                  <article
                    key={index}
                    className="
                      mb-3 rounded-md border
                      border-[var(--dl-border)]
                      p-4
                    "
                  >
                    <h4 className="font-mono text-xs font-semibold">
                      {entity.name}
                    </h4>

                    {asArray(entity.fields).map(
                      (field, fieldIndex) => (
                        <InformationRow
                          key={fieldIndex}
                          label={field.name}
                          value={field.type || "Unknown"}
                        />
                      )
                    )}
                  </article>
                )
              )}
            </div>
          )}
        </div>
      )}
    </ReportSection>
  );
}

/* ========================================
   Execution Flow Report
   ======================================== */

function ExecutionFlowReport({ flows }) {
  return (
    <ReportSection
      id="execution"
      number={8}
      title="Execution flows"
      icon={Workflow}
    >
      {!flows.length ? (
        <EmptyMessage>
          Execution flow analysis is unavailable
          for this report.
        </EmptyMessage>
      ) : (
        <div className="space-y-6">
          {flows.map((flow, index) => (
            <article
              key={index}
              className="
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-4
              "
            >
              <h3 className="text-sm font-semibold">
                {flow.title || `Execution flow ${index + 1}`}
              </h3>

              <p className="dl-muted mt-3 text-xs leading-6">
                {flow.description}
              </p>

              {flow.entryPoint && (
                <InformationRow
                  label="Entry point"
                  value={flow.entryPoint}
                />
              )}

              <div className="mt-5 space-y-4">
                {asArray(flow.steps).map(
                  (step, stepIndex) => (
                    <div
                      key={stepIndex}
                      className="flex items-start gap-3"
                    >
                      <span
                        className="
                          flex h-7 w-7 shrink-0
                          items-center justify-center
                          rounded-md border
                          border-[var(--dl-border)]
                          font-mono text-[10px]
                          text-[var(--dl-accent)]
                        "
                      >
                        {String(stepIndex + 1).padStart(2, "0")}
                      </span>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-semibold">
                          {step.title || "Execution step"}
                        </h4>

                        <p className="dl-muted mt-2 text-xs leading-6">
                          {step.description}
                        </p>

                        {step.functionName && (
                          <p
                            className="
                              mt-2 break-all font-mono
                              text-[11px]
                              text-[var(--dl-syntax)]
                            "
                          >
                            {step.functionName}
                          </p>
                        )}

                        {step.file && (
                          <p
                            className="
                              mt-2 break-all font-mono
                              text-[10px]
                              text-[var(--dl-info)]
                            "
                          >
                            {step.file}
                            {step.line ? `:${step.line}` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </ReportSection>
  );
}

/* ========================================
   Improvement Roadmap
   ======================================== */

function ImprovementRoadmap({ issues }) {
  const roadmap = useMemo(
    () => buildRoadmap(issues),
    [issues]
  );

  return (
    <ReportSection
      id="roadmap"
      number={9}
      title="Improvement roadmap"
      icon={ListChecks}
    >
      <p className="dl-muted mb-5 text-xs leading-6">
        Suggested work order based on reported
        severity. Verify findings before making
        production code changes.
      </p>

      <div className="space-y-4">
        {roadmap.map((phase) => (
          <article
            key={phase.id}
            className="
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-bg)] p-4
            "
          >
            <div className="flex items-center justify-between gap-3">
              <h3
                className="text-xs font-semibold"
                style={{ color: phase.color }}
              >
                {phase.title}
              </h3>

              <span className="dl-muted font-mono text-[10px]">
                {phase.issues.length} tasks
              </span>
            </div>

            <p className="dl-muted mt-3 text-xs leading-6">
              {phase.description}
            </p>

            <div className="mt-4 space-y-3">
              {phase.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="flex items-start gap-2"
                >
                  <span
                    className="
                      mt-1 h-3 w-3 shrink-0
                      rounded-sm border
                      border-[var(--dl-text-muted)]
                    "
                  />

                  <div>
                    <p className="text-xs leading-5">
                      {issue.title}
                    </p>

                    <p className="dl-muted mt-1 font-mono text-[10px]">
                      {issue.id} · {issue.severity}
                    </p>
                  </div>
                </div>
              ))}

              {!phase.issues.length && (
                <p className="dl-muted text-[11px]">
                  No reported findings in this phase.
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </ReportSection>
  );
}

/* ========================================
   Engineering Recommendations
   ======================================== */

function Recommendations({ report }) {
  const recommendations = [
    ...report.recommendations,

    ...asArray(report.architecture?.recommendations)
      .filter((item) => typeof item === "string"),
  ];

  const uniqueRecommendations = [
    ...new Set(recommendations),
  ];

  return (
    <ReportSection
      id="recommendations"
      number={10}
      title="Engineering recommendations"
      icon={CheckCircle2}
    >
      {uniqueRecommendations.length ? (
        <div className="space-y-4">
          {uniqueRecommendations.map((item, index) => (
            <div
              key={index}
              className="
                flex items-start gap-3
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-4
              "
            >
              <span
                className="
                  shrink-0 font-mono text-xs
                  text-[var(--dl-accent)]
                "
              >
                {String(index + 1).padStart(2, "0")}
              </span>

              <p
                className="
                  whitespace-pre-wrap break-words
                  text-xs leading-6
                  text-[var(--dl-text-secondary)]
                "
              >
                {item}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <EmptyMessage>
          No general recommendations were provided.
          Review individual technical findings.
        </EmptyMessage>
      )}
    </ReportSection>
  );
}

/* ========================================
   Analysis Limitations
   ======================================== */

function AnalysisLimitations({ report }) {
  const limitations = [...new Set([
    ...report.limitations,
    "Repository analysis may cover only a subset of source files.",

    "AI-generated findings can contain false positives and require manual verification.",

    "Quality and security scores are estimates, not formal certification results.",

    "Performance findings are not equivalent to measured performance benchmarks.",

    "Execution flows are source-derived descriptions, not recorded runtime traces.",

    "Architecture diagrams do not establish actual deployment infrastructure.",

    "A stored commit reference does not independently guarantee that all analyzed files were fetched at that exact commit.",

    "Missing findings do not establish that a repository is secure or defect-free.",
  ])];

  return (
    <ReportSection
      id="limitations"
      number={11}
      title="Analysis limitations"
      icon={Info}
    >
      <div className="space-y-4">
        {limitations.map((item, index) => (
          <div
            key={index}
            className="flex items-start gap-3"
          >
            <Info
              size={15}
              className="
                mt-0.5 shrink-0
                text-[var(--dl-info)]
              "
            />

            <p className="dl-muted text-xs leading-6">
              {item}
            </p>
          </div>
        ))}
      </div>
    </ReportSection>
  );
}

/* ========================================
   Print Styles
   ======================================== */

const PRINT_STYLES = `
  .dl-report-print-only {
    display: none;
  }

  @media print {
    @page {
      size: A4;
      margin: 15mm;
    }

    html,
    body {
      background: white !important;
      color: #111827 !important;
      height: auto !important;
      overflow: visible !important;
    }

    body * {
      visibility: hidden !important;
    }

    #devlens-print-report,
    #devlens-print-report * {
      visibility: visible !important;
    }

    #devlens-print-report {
      --dl-bg: #ffffff;
      --dl-surface: #ffffff;
      --dl-surface-secondary: #f8fafc;
      --dl-surface-hover: #e2e8f0;
      --dl-border: #d1d5db;
      --dl-text: #111827;
      --dl-text-secondary: #374151;
      --dl-text-muted: #64748b;
      --dl-accent: #047857;
      --dl-info: #1d4ed8;
      --dl-syntax: #6d28d9;
      --dl-success: #15803d;
      --dl-warning: #92400e;
      --dl-error: #b91c1c;
      --dl-editor-bg: #f8fafc;

      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      max-width: none !important;
      height: auto !important;
      overflow: visible !important;
      color: #111827 !important;
      background: white !important;
      border: none !important;
      box-shadow: none !important;
      font-size: 11pt !important;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .dl-report-no-print,
    .dl-report-screen-findings {
      display: none !important;
    }

    .dl-report-print-only {
      display: block !important;
    }

    #devlens-print-report h1,
    #devlens-print-report h2,
    #devlens-print-report h3 {
      break-after: avoid;
    }

    #devlens-print-report pre {
      white-space: pre-wrap !important;
      overflow-wrap: anywhere !important;
      overflow: visible !important;
    }

    #devlens-print-report .grid {
      display: block !important;
    }

    #devlens-print-report article {
      break-inside: auto;
    }

    #devlens-print-report .dl-report-finding {
      margin-bottom: 12px;
    }

    #devlens-print-report a {
      color: #1d4ed8 !important;
      text-decoration: none !important;
    }
  }
`;

/* ========================================
   Main Reports Page
   ======================================== */

export default function ReportsPage({
  review,
  repository,
  architecture,
  executionFlows,
  onOpenFile,
}) {
  const report = useMemo(
    () =>
      normalizeReport(
        review,
        repository,
        architecture,
        executionFlows
      ),
    [
      review,
      repository,
      architecture,
      executionFlows,
    ]
  );

  const markdown = useMemo(
    () => report ? buildMarkdown(report) : "",
    [report]
  );

  if (!report) {
    return (
      <section
        className="
          dl-panel flex min-h-[400px]
          flex-col items-center
          justify-center p-8 text-center
        "
      >
        <FileText
          size={44}
          strokeWidth={1.4}
          className="text-[var(--dl-text-muted)]"
        />

        <h2 className="mt-5 text-lg font-semibold">
          Technical report unavailable
        </h2>

        <p className="dl-muted mt-3 max-w-md text-sm leading-6">
          Complete a repository analysis before
          generating a technical report.
        </p>
      </section>
    );
  }

  return (
    <section
      className="
        overflow-hidden rounded-lg
        border border-[var(--dl-border)]
        bg-[var(--dl-surface)]
        text-[var(--dl-text)]
      "
    >
      <style>{PRINT_STYLES}</style>

      {/* Export controls */}

      <ExportToolbar
        report={report}
        markdown={markdown}
      />

      {/* Report workspace */}

      <div
        className="
          grid grid-cols-1
          lg:grid-cols-[220px_minmax(0,1fr)]
        "
      >
        {/* Left navigation */}

        <ReportNavigation />

        {/* Printable document */}

        <article
          id="devlens-print-report"
          className="min-w-0"
        >
          <ReportHeader report={report} />

          <ExecutiveSummary report={report} />

          <RepositoryInformation report={report} />

          <QualityAssessment report={report} />

          <PerformanceAssessment report={report} onOpenFile={onOpenFile} />

          <AnalysisCoverage report={report} />

          <TechnicalFindings
            report={report}
            onOpenFile={onOpenFile}
          />

          <ArchitectureReport
            architecture={report.architecture}
          />

          <ExecutionFlowReport
            flows={report.executionFlows}
          />

          <ImprovementRoadmap
            issues={report.issues}
          />

          <Recommendations report={report} />

          <AnalysisLimitations report={report} />

          {/* Report footer */}

          <footer
            className="
              border-t border-[var(--dl-border)]
              bg-[var(--dl-surface-secondary)]
              p-6
            "
          >
            <div className="flex items-center gap-2">
              <Code2
                size={18}
                className="text-[var(--dl-accent)]"
              />

              <span className="text-sm font-semibold">
                DevLens
              </span>
            </div>

            <p className="dl-muted mt-3 text-[11px] leading-6">
              Code Intelligence & Engineering
            </p>

            <p className="dl-muted mt-2 text-[10px]">
              End of technical repository report.
            </p>
          </footer>
        </article>
      </div>
    </section>
  );
}