
import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";
import { enqueueAnalysis } from "./analysisQueue.js";

import {
  withDistributedLock,
} from "./distributedLockService.js";
import * as github from "../lib/github.js";
import * as sourceEngine from "./sourceAnalysisService.js";

import {
  analyzeRepositoryArchitecture,
} from "./architectureService.js";

import {
  analyzeRepositoryPerformance,
  PERFORMANCE_ENGINE_VERSION,
} from "./performanceAnalysisService.js";

import {
  analyzeCodeFiles,
  explainCodeFiles,
  mergeSourceExplanations,
  explainArchitecture,
  mergeArchitectureExplanation,
  rateReadme,
  getAIProviderInfo,
} from "../lib/ai.js";

/* ========================================
   Analysis Configuration
   ======================================== */

const ANALYSIS_VERSION = "2.3.0";

const FETCH_CONCURRENCY = 5;

const MAX_SOURCE_BYTES = 50 * 1024;

const MAX_MANIFESTS = 20;

const MAX_REPORT_BYTES = 12 * 1024 * 1024;

/* ========================================
   Local Analysis Statistics
   ======================================== */

const activeAnalyses = new Map();

/* ========================================
   Utility Functions
   ======================================== */

function httpError(message, statusCode = 500) {
  return Object.assign(
    new Error(message),
    { statusCode }
  );
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function validScore(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  )
    ? Math.round(value)
    : null;
}

function safeMessage(error) {
  return String(
    error?.message || "Unknown analysis error"
  )
    .replace(/gsk_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .replace(/gh[pousr]_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .slice(0, 300);
}

function envEnabled(name, defaultValue = false) {
  const value = process.env[name];

  if (value === undefined) {
    return defaultValue;
  }

  return ["true", "1", "yes"].includes(
    value.trim().toLowerCase()
  );
}

/* ========================================
   Repository Access Control
   ======================================== */


/* ========================================
   Analysis Options
   ======================================== */

function getAnalysisOptions(options = {}) {
  return {
    forceRefresh: options.forceRefresh === true,
    resume: options.resume === true,

    detailed: false,
    explainSource: false,
    explainArchitecture: false,
    analyzeReadme: false,


    // detailed:
    //   options.detailed ??
    //   envEnabled("AI_DETAILED_ANALYSIS", false),

    // explainSource:
    //   options.explainSource ??
    //   envEnabled("AI_SOURCE_EXPLANATIONS", false),

    // explainArchitecture:
    //   options.explainArchitecture ??
    //   envEnabled("AI_ARCHITECTURE_EXPLANATION", false),

    // analyzeReadme:
    //   options.analyzeReadme ??
    //   envEnabled("AI_README_ANALYSIS", false),
  };
}

function createAnalysisProfile(options) {
  const provider = getAIProviderInfo();

  return JSON.stringify({
    version: ANALYSIS_VERSION,

    provider: provider.provider,

    model: provider.model,

    detailed: options.detailed,

    explainSource: options.explainSource,

    explainArchitecture: options.explainArchitecture,

    analyzeReadme: options.analyzeReadme,
  });
}

/* ========================================
   Analysis Stage Tracking
   ======================================== */

function createStageTracker() {
  const stages = [];

  async function run(name, operation, optional = false) {
    const startedAt = Date.now();

    const stage = {
      name,

      status: "processing",

      startedAt: new Date(startedAt),

      durationMs: 0,
    };

    stages.push(stage);

    console.info("[analysis] stage=%s started", name);

    try {
      const result = await operation();

      stage.status = "completed";

      stage.durationMs = Date.now() - startedAt;

      return result;
    } catch (error) {
      stage.status = "failed";

      stage.durationMs = Date.now() - startedAt;

      stage.error = safeMessage(error);

      console.warn(
        "[analysis] stage=%s failed status=%s",
        name,
        error?.statusCode || 500
      );

      if (!optional) {
        throw error;
      }

      return null;
    }
  }

  function skip(name, reason) {
    stages.push({
      name,

      status: "skipped",

      reason,

      durationMs: 0,
    });
  }

  return {
    stages,

    run,

    skip,
  };
}

/* ========================================
   Controlled Concurrent Requests
   ======================================== */

async function mapWithConcurrency(
  items,
  concurrency,
  handler
) {
  const results = new Array(items.length);

  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;

      try {
        results[index] = {
          status: "fulfilled",

          value: await handler(items[index], index),
        };
      } catch (error) {
        results[index] = {
          status: "rejected",

          reason: error,
        };
      }
    }
  }

  const workerCount = Math.min(
    Math.max(1, concurrency),
    items.length
  );

  await Promise.all(
    Array.from(
      { length: workerCount },
      () => worker()
    )
  );

  return results;
}

/* ========================================
   Sensitive File Protection
   ======================================== */

function isSensitiveFile(path) {
  const normalized = String(path || "")
    .replace(/\\/g, "/")
    .toLowerCase();

  const filename = normalized.split("/").pop();

  return (
    /^\.env(?:\.|$)/.test(filename) ||

    /\.(pem|key|p12|pfx|jks|keystore)$/.test(filename) ||

    /^(id_rsa|id_ed25519|id_ecdsa)$/.test(filename) ||

    /^(credentials|secrets|service-account|serviceaccount)\.(json|ya?ml|toml)$/
      .test(filename) ||

    /(?:^|\/)(\.ssh|\.aws|secrets)(?:\/|$)/
      .test(normalized)
  );
}

/* ========================================
   Source Content Redaction

   Best-effort protection before AI requests
   and database storage.
   ======================================== */

function redactSensitiveContent(content) {
  let redactionCount = 0;

  let text = String(content || "");

  const patterns = [
    /\bgsk_[A-Za-z0-9_-]{15,}\b/g,

    /\bgh[pousr]_[A-Za-z0-9_-]{15,}\b/g,

    /\bgithub_pat_[A-Za-z0-9_]{15,}\b/g,

    /\bsk-[A-Za-z0-9_-]{15,}\b/g,

    /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,

    /\bAIza[A-Za-z0-9_-]{30,}\b/g,
  ];

  for (const pattern of patterns) {
    text = text.replace(pattern, () => {
      redactionCount++;

      return "[REDACTED_SECRET]";
    });
  }

  text = text.replace(
    /((?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/)([^/\s"'@]+)@/gi,

    (_, protocol) => {
      redactionCount++;

      return `${protocol}[REDACTED_CREDENTIALS]@`;
    }
  );

  text = text.replace(
    /((?:api[_-]?key|access[_-]?token|client[_-]?secret|password|passwd|secret[_-]?key)\s*[:=]\s*)(["'])([^"'\r\n]+)\2/gi,

    (_, prefix, quote) => {
      redactionCount++;

      return `${prefix}${quote}[REDACTED_SECRET]${quote}`;
    }
  );

  text = text.replace(
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,

    (match) => {
      redactionCount++;

      return match.replace(
        /[^\r\n]+/g,
        "[REDACTED_PRIVATE_KEY]"
      );
    }
  );

  return {
    content: text,

    redactionCount,
  };
}

/* ========================================
   Source File Retrieval
   ======================================== */

async function fetchSourceFiles(
  owner,
  repo,
  tree,
  commitReference
) {
  const selectedFiles = asArray(tree.files)
    .filter((file) =>
      file &&
      typeof file.path === "string" &&
      !isSensitiveFile(file.path)
    );

  const results = await mapWithConcurrency(
    selectedFiles,

    FETCH_CONCURRENCY,

    async (file) => {
      const response = await github.getFileContent(
        owner,
        repo,
        file.path,
        commitReference
      );

      const content =
        typeof response === "string"
          ? response
          : response?.content;

      if (
        typeof content !== "string" ||
        !content.trim()
      ) {
        throw httpError(
          "Source file is empty or unreadable",
          422
        );
      }

      const sizeBytes = Buffer.byteLength(
        content,
        "utf8"
      );

      if (sizeBytes > MAX_SOURCE_BYTES) {
        throw httpError(
          "Source file exceeds the size limit",
          413
        );
      }

      const sanitized =
        redactSensitiveContent(content);

      return {
        ...file,

        path: file.path,

        content: sanitized.content,

        language:
          file.language ||
          (
            typeof github.detectLanguage === "function"
              ? github.detectLanguage(file.path)
              : "Unknown"
          ),

        sizeBytes,

        redactionCount:
          sanitized.redactionCount,

        redacted:
          sanitized.redactionCount > 0,
      };
    }
  );

  const files = [];

  const failedFiles = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      files.push(result.value);
    } else {
      failedFiles.push({
        path: selectedFiles[index].path,

        reason: "Source could not be retrieved",
      });
    }
  });

  return {
    files,

    failedFiles,

    failedFetchCount: failedFiles.length,

    sensitiveFileCount:
      asArray(tree.files).length -
      selectedFiles.length,

    redactionCount: files.reduce(
      (total, file) =>
        total + file.redactionCount,
      0
    ),
  };
}

/* ========================================
   Dependency Manifest Detection
   ======================================== */

function isManifest(path) {
  const filename = String(path || "")
    .split("/")
    .pop()
    .toLowerCase();

  return (
    [
      "package.json",
      "composer.json",
      "pyproject.toml",
      "pom.xml",
      "build.gradle",
      "build.gradle.kts",
      "go.mod",
      "cargo.toml",
      "gemfile",
      "pubspec.yaml",
      "directory.packages.props",
      "docker-compose.yml",
      "docker-compose.yaml",
      "compose.yml",
      "compose.yaml",
    ].includes(filename) ||

    /^requirements.*\.txt$/.test(filename) ||

    /^dockerfile(?:\.|$)/.test(filename) ||

    /\.(csproj|fsproj|vbproj)$/.test(filename)
  );
}

function getPackageManager(path) {
  const filename = String(path)
    .split("/")
    .pop()
    .toLowerCase();

  if (filename === "package.json") {
    return "npm";
  }

  if (
    filename === "pyproject.toml" ||
    /^requirements.*\.txt$/.test(filename)
  ) {
    return "Python";
  }

  if (filename === "pom.xml") {
    return "Maven";
  }

  if (filename.startsWith("build.gradle")) {
    return "Gradle";
  }

  if (filename === "composer.json") {
    return "Composer";
  }

  if (filename === "go.mod") {
    return "Go Modules";
  }

  if (filename === "cargo.toml") {
    return "Cargo";
  }

  if (filename === "gemfile") {
    return "Bundler";
  }

  if (filename === "pubspec.yaml") {
    return "Pub";
  }

  if (
    /\.(csproj|fsproj|vbproj)$/.test(filename) ||
    filename === "directory.packages.props"
  ) {
    return "NuGet";
  }

  return "Configuration";
}

/* ========================================
   Dependency Manifest Retrieval
   ======================================== */

async function fetchManifests(
  owner,
  repo,
  tree,
  commitReference
) {
  const candidates = [
    ...asArray(tree.manifests),

    ...asArray(tree.allFiles),

    ...asArray(tree.files),
  ];

  const paths = unique(
    candidates.map((file) =>
      typeof file === "string"
        ? file
        : file?.path
    )
  )
    .filter((path) =>
      isManifest(path) &&
      !isSensitiveFile(path)
    )
    .slice(0, MAX_MANIFESTS);

  const results = await mapWithConcurrency(
    paths,

    FETCH_CONCURRENCY,

    async (path) => {
      const response = await github.getFileContent(
        owner,
        repo,
        path,
        commitReference
      );

      const content =
        typeof response === "string"
          ? response
          : response?.content;

      if (
        typeof content !== "string" ||
        Buffer.byteLength(content, "utf8") >
          MAX_SOURCE_BYTES
      ) {
        return null;
      }

      return {
        path,

        content:
          redactSensitiveContent(content).content,

        packageManager:
          getPackageManager(path),
      };
    }
  );

  return results
    .filter((result) =>
      result.status === "fulfilled" &&
      result.value
    )
    .map((result) => result.value);
}

/* ========================================
   README Retrieval
   ======================================== */

async function fetchReadme(
  owner,
  repo,
  commitReference
) {
  if (typeof github.getReadme !== "function") {
    return null;
  }

  try {
    const response = await github.getReadme(
      owner,
      repo,
      commitReference
    );

    const content =
      typeof response === "string"
        ? response
        : response?.content;

    if (typeof content !== "string") {
      return null;
    }

    return redactSensitiveContent(
      content.slice(0, 50000)
    ).content;
  } catch {
    return null;
  }
}

/* ========================================
   Multi-Language Static Source Analysis
   ======================================== */

async function runStaticSourceAnalysis(files) {
  const analyzer =
    sourceEngine.analyzeRepositorySource ||
    sourceEngine.analyzeSourceFiles ||
    sourceEngine.default;

  if (typeof analyzer !== "function") {
    throw httpError(
      "Source analysis engine export is not configured",
      500
    );
  }

  const result = await analyzer(files);

  if (
    !result ||
    !Array.isArray(result.sourceFiles)
  ) {
    throw httpError(
      "Source analysis engine returned an invalid result",
      500
    );
  }

  const originalFiles = new Map(
    files.map((file) => [file.path, file])
  );

  return {
    ...result,

    sourceFiles: result.sourceFiles
      .filter((file) =>
        originalFiles.has(file?.path)
      )
      .map((file) => {
        const original =
          originalFiles.get(file.path);

        return {
          ...original,

          ...file,

          content: original.content,

          redacted: original.redacted,

          redactionCount:
            original.redactionCount,
        };
      }),
  };
}

/* ========================================
   AI Finding Normalization
   ======================================== */

function normalizeIssues(issues, files) {
  const fileMap = new Map(
    files.map((file) => [file.path, file])
  );

  const seen = new Set();

  const normalized = [];

  for (const issue of asArray(issues)) {
    const path = issue?.filePath || issue?.file;

    const file = fileMap.get(path);

    if (!file || !issue.title) {
      continue;
    }

    const lines = file.content.split(/\r\n|\n|\r/);

    const line = Number(
      issue.lineNumber ?? issue.line
    );

    const validLine =
      Number.isInteger(line) &&
      line >= 1 &&
      line <= lines.length;

    const key = [
      path,
      validLine ? line : "unknown",
      issue.category,
      issue.title.toLowerCase(),
    ].join(":");

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    const evidence = validLine
      ? lines[line - 1].slice(0, 1000)
      : "";

    normalized.push({
      ...issue,

      file: path,

      filePath: path,

      line: validLine ? line : null,

      lineNumber: validLine ? line : null,

      evidence,

      originalCode: evidence,

      improvedCode:
        redactSensitiveContent(
          issue.improvedCode || ""
        ).content,

      rootCause: issue.rootCause || "",

      impact: issue.impact || "",

      fixExplanation:
        issue.fixExplanation || "",



      confidence:
        issue.confidence || "medium",

      status: "potential",
      severity: String(
  issue.severity || "INFO"
).toUpperCase(),

      fixVerified: false,

      analysisMethod:
  issue.analysisMethod === "heuristic-static"
    ? "heuristic-static"
    : "ai-assisted-static",

    });
  }

  return normalized;
}

/* ========================================
   Issue Statistics
   ======================================== */

function calculateIssueStatistics(issues) {
  const severity = {
    CRITICAL: 0,

    HIGH: 0,

    MEDIUM: 0,

    LOW: 0,

    INFO: 0,

    UNKNOWN: 0,
  };

  const categories = {};

  for (const issue of issues) {
    const level = String(
      issue.severity || "UNKNOWN"
    ).toUpperCase();

    const severityKey =
      Object.hasOwn(severity, level)
        ? level
        : "UNKNOWN";

    severity[severityKey]++;

    const category = String(
      issue.category || "code-quality"
    );

    categories[category] =
      (Object.hasOwn(categories, category)
        ? categories[category]
        : 0) + 1;
  }

  return {
    total: issues.length,

    severity,

    categories,
  };
}

/* ========================================
   Language Statistics
   ======================================== */

function calculateLanguageStatistics(files) {
  const languages = new Map();

  for (const file of files) {
    const language =
      file.language || "Unknown";

    if (!languages.has(language)) {
      languages.set(language, {
        language,

        fileCount: 0,

        lineCount: 0,

        sizeBytes: 0,
      });
    }

    const item = languages.get(language);

    item.fileCount++;

    item.lineCount +=
      file.content.split(/\r\n|\n|\r/).length;

    item.sizeBytes += Buffer.byteLength(
      file.content,
      "utf8"
    );
  }

  return [...languages.values()]
    .sort(
      (first, second) =>
        second.sizeBytes - first.sizeBytes
    );
}

/* ========================================
   Improvement Roadmap
   ======================================== */

function buildImprovementRoadmap(issues) {
  const groups = [
    {
      id: "critical",

      title: "Immediate attention",

      priority: "CRITICAL",

      severities: ["CRITICAL"],
    },

    {
      id: "high",

      title: "High-priority improvements",

      priority: "HIGH",

      severities: ["HIGH"],
    },

    {
      id: "medium",

      title: "Planned improvements",

      priority: "MEDIUM",

      severities: ["MEDIUM"],
    },

    {
      id: "low",

      title: "Code refinement",

      priority: "LOW",

      severities: ["LOW", "INFO"],
    },
  ];

  return groups.map((group) => {
    const findings = issues.filter((issue) =>
      group.severities.includes(issue.severity)
    );

    return {
      id: group.id,

      title: group.title,

      priority: group.priority,

      issueCount: findings.length,

      tasks: findings.map((issue) => ({
        title: issue.title,

        file: issue.file,

        line: issue.line,

        category: issue.category,

        description: issue.recommendation,

        impact: issue.impact,

        status: "pending-verification",
      })),
    };
  });
}

/* ========================================
   Repository Readiness Assessment
   ======================================== */

function buildReadinessAssessment(
  issues,
  architectureResult
) {
  const criticalIssues = issues.filter(
    (issue) => issue.severity === "CRITICAL"
  );

  const highIssues = issues.filter(
    (issue) => issue.severity === "HIGH"
  );

  return {
    status: "not_verified",

    productionReady: null,

    criticalFindingCount:
      criticalIssues.length,

    highFindingCount:
      highIssues.length,

    checklist: [
      {
        title: "Critical security findings",

        status:
          criticalIssues.length
            ? "review-required"
            : "not-verified",
      },

      {
        title: "High-priority findings",

        status:
          highIssues.length
            ? "review-required"
            : "not-verified",
      },

      {
        title: "Automated tests",

        status:
          architectureResult.testing?.testFileCount
            ? "tests-detected"
            : "not-detected-in-selection",
      },

      {
        title: "Test coverage",

        status: "not-measured",
      },

      {
        title: "Dependency vulnerability scan",

        status: "not-performed",
      },

      {
        title: "Deployment verification",

        status: "not-performed",
      },
    ],

    limitations: [
      "Static source analysis cannot certify production readiness.",

      "Repository code has not been executed.",

      "Detected findings require human verification.",
    ],
  };
}

/* ========================================
   Report Size Protection
   ======================================== */

function assertReportSize(report) {
  const sizeBytes = Buffer.byteLength(
    JSON.stringify(report),
    "utf8"
  );

  if (sizeBytes > MAX_REPORT_BYTES) {
    throw httpError(
      "Generated analysis report exceeds the storage budget. Reduce the number of analyzed files or disable optional AI explanations.",
      413
    );
  }

  return sizeBytes;
}

/* ========================================
   Cache Lookup
   ======================================== */


async function findCachedReview(
  repository,
  userId,
  commitReference,
  profile,
  options
) {
  if (
  !repository ||
  options.forceRefresh ||
  options.resume
) {
  return null;
}

  if (
    !CodeReview.schema.path("analysisVersion") ||
    !CodeReview.schema.path("analysisProfile")
  ) {
    return null;
  }

  const now = Date.now();

  const partialCacheTime =
    24 * 60 * 60 * 1000;

  const fallbackCacheTime =
    15 * 60 * 1000;

  const baseQuery = {
  user: userId,
  repository: repository._id,
  commitReference,
  analysisVersion: ANALYSIS_VERSION,
  analysisProfile: profile,

  "performanceAnalysis.engineVersion":
    PERFORMANCE_ENGINE_VERSION,
};

  // Priority 1: Completed analysis

  const completedReview =
    await CodeReview.findOne({
      ...baseQuery,

      status: "completed",

      aiAnalysisStatus: "completed",

      "analysisStats.failedStageCount": 0,
    }).sort({
      createdAt: -1,
    });

  if (completedReview) {
    console.info(
      "[cache] Completed report reused"
    );

    return completedReview;
  }

  // Priority 2: Partial AI analysis

  const partialReview =
    await CodeReview.findOne({
      ...baseQuery,

      status: "partial",

      aiAnalysisStatus: {
        $in: ["completed", "partial"],
      },

      createdAt: {
        $gte: new Date(
          now - partialCacheTime
        ),
      },
    }).sort({
      createdAt: -1,
    });

  if (partialReview) {
    console.info(
      "[cache] Partial report reused"
    );

    return partialReview;
  }

  // Priority 3: Temporary static fallback

  const fallbackReview =
    await CodeReview.findOne({
      ...baseQuery,

      status: "partial",

      aiAnalysisStatus: {
        $in: ["failed", "skipped"],
      },

      createdAt: {
        $gte: new Date(
          now - fallbackCacheTime
        ),
      },
    }).sort({
      createdAt: -1,
    });

  if (fallbackReview) {
    console.info(
      "[cache] Static fallback report reused"
    );

    return fallbackReview;
  }

  console.info(
    "[cache] No reusable report found"
  );

  return null;
}

/* ========================================
   Repository Persistence
   ======================================== */

async function saveRepository(
  userId,
  githubUrl,
  owner,
  repo,
  metadata
) {
  return Repository.findOneAndUpdate(
    {
      user: userId,

      githubUrl,
    },

    {
      $set: {
        owner,

        repoName: repo,

        description:
          metadata.description || "",

        language:
          metadata.primaryLanguage || "Unknown",

        stars:
          metadata.stars || 0,

        forks:
          metadata.forks || 0,

        defaultBranch:
          metadata.defaultBranch,
      },

      $setOnInsert: {
        user: userId,

        githubUrl,
      },
    },

    {
      new: true,

      upsert: true,

      runValidators: true,

      setDefaultsOnInsert: true,
    }
  );
}

/* ========================================
   Complete Analysis Pipeline
   ======================================== */

async function executeAnalysis(
  githubUrl,
  userId,
  owner,
  repo,
  options
) {
  const startedAt = Date.now();

  const tracker = createStageTracker();

  const profile =
    createAnalysisProfile(options);

  const limitations = [];

  /* ----------------------------------------
     Stage 1: Repository metadata
     ---------------------------------------- */

  const metadata = await tracker.run(
    "repository-metadata",

    () => github.getRepoMetadata(owner, repo)
  );

  /* ----------------------------------------
     Stage 2: Commit reference
     ---------------------------------------- */

  const commitReference = await tracker.run(
    "commit-reference",

    () => github.getLatestCommitSha(
      owner,
      repo,
      metadata.defaultBranch
    )
  );

  if (!commitReference) {
    throw httpError(
      "Repository commit reference is unavailable",
      422
    );
  }

  /* ----------------------------------------
     Stage 3: Cache verification
     ---------------------------------------- */

  const existing = await Repository.findOne({
    user: userId,

    githubUrl,
  });

  const cached = await findCachedReview(
    existing,

    userId,

    commitReference,

    profile,

    options
  );

  if (cached) {
    return {
      repository: existing,

      review: cached,

      cached: true,
    };
  }

  /* ----------------------------------------
     Stage 4: Repository file tree
     ---------------------------------------- */

  const tree = await tracker.run(
    "repository-tree",

    () => github.getFileTree(
      owner,
      repo,
      commitReference
    )
  );

  if (!asArray(tree?.files).length) {
    throw httpError(
      "No supported source files were found in the repository",
      422
    );
  }

  /* ----------------------------------------
     Stage 5: Source code retrieval
     ---------------------------------------- */

  const sourceResult = await tracker.run(
    "source-retrieval",

    () => fetchSourceFiles(
      owner,
      repo,
      tree,
      commitReference
    )
  );

  const files = sourceResult.files;

  if (!files.length) {
    throw httpError(
      "No readable source files could be fetched",
      422
    );
  }

  /* ----------------------------------------
     Stage 6: Dependency manifests
     ---------------------------------------- */

  const manifests =
    await tracker.run(
      "dependency-manifests",

      () => fetchManifests(
        owner,
        repo,
        tree,
        commitReference
      ),

      true
    ) || [];

  /* ----------------------------------------
     Stage 7: README retrieval
     ---------------------------------------- */

  const readme = await tracker.run(
    "readme-retrieval",

    () => fetchReadme(
      owner,
      repo,
      commitReference
    ),

    true
  );

  /* ----------------------------------------
     Stage 8: Static source analysis
     ---------------------------------------- */

  const sourceAnalysis = await tracker.run(
    "static-source-analysis",

    () => runStaticSourceAnalysis(files)
  );

  /* ----------------------------------------
   Static Performance Analysis
   ---------------------------------------- */

const performanceAnalysis = await tracker.run(
  "static-performance-analysis",
  () =>
    analyzeRepositoryPerformance(
      sourceAnalysis.sourceFiles
    ),
  true
);

if (performanceAnalysis) {
  console.info(
    "[performance] score=%s scored_files=%d findings=%d coverage=%s%%",
    performanceAnalysis.performanceScore ?? "N/A",
    performanceAnalysis.metrics.scoredFiles,
    performanceAnalysis.metrics.findingCount,
    performanceAnalysis.metrics.coveragePercentage
  );
} else {
  limitations.push(
    "Static performance analysis could not be completed."
  );
}

  /* ----------------------------------------
     Stage 9: Architecture analysis
     ---------------------------------------- */

  let architectureResult = await tracker.run(
    "architecture-analysis",

    () => analyzeRepositoryArchitecture(
      sourceAnalysis,
      manifests,
      readme
    )
  );

  /* ----------------------------------------
     Stage 10: AI code review
     ---------------------------------------- */


//   let aiReview = await (
//   "ai-code-review",
//   () =>
//     analyzeCodeFiles(
//       sourceAnalysis.sourceFiles,
//       {
//         detailed: false,
//       }
//     ),
//   true
// );
  

  /* ----------------------------------------
     AI Code Review
     Cache-first and quota-aware analysis
     ---------------------------------------- */

  let aiReview = await tracker.run(
    "ai-code-review",
    () =>
      analyzeCodeFiles(
        sourceAnalysis.sourceFiles,
        {
          detailed: false,

          cacheContext: {
            userId,
            repositoryUrl: githubUrl,
            commitReference,
            analysisVersion: ANALYSIS_VERSION,
            analysisProfile: profile,
          },
        }
      ),
    true
  );

  const overallScore = validScore(
    aiReview?.overallScore ??
    aiReview?.qualityScore
  );

  const aiAvailable =
    aiReview !== null &&
    overallScore !== null;


const aiAnalysisStatus = aiAvailable
  ? aiReview?.aiAnalysisStatus === "completed"
    ? "completed"
    : "partial"
  : aiReview?.aiAnalysisStatus === "skipped"
    ? "skipped"
    : "failed";


  
  const aiStage = tracker.stages.find(
    (stage) => stage.name === "ai-code-review"
  );

  if (aiStage) {
    aiStage.status = aiAnalysisStatus;
  }

  if (!aiAvailable) {
    console.warn(
      "[analysis] AI unavailable. Using static analysis fallback."
    );

    limitations.push(
      "AI code review was unavailable. Static analysis results were retained."
    );

    aiReview = {
      ...aiReview,

      overallScore: null,
      qualityScore: null,
      codeQualityScore: null,
      securityScore: null,
      maintainabilityScore: null,
      performanceScore: null,

      summary:
        "Static repository analysis completed. AI-enhanced review is currently unavailable.",

      issues: [],
      suggestions: [],
      recommendations: [],
      strengths: [],

      aiAnalysisStatus,
      scoreMethod: "not-calculated",

      analysisStats: aiReview?.analysisStats || {
        batchCount: 0,
        requestCount: 0,
        aiTotalBatchCount: null,
        aiSelectedBatchCount: null,
        aiCompletedBatchCount: 0,
        aiFailedBatchCount: null,
        aiUnreviewedBatchCount: null,
        aiCoveragePercentage: null,
      },

      limitations: unique([
        ...asArray(aiReview?.limitations),
        "No AI quality score has been calculated.",
      ]),
    };
  } else if (aiAnalysisStatus === "partial") {
    limitations.push(
      "AI review is partial. Scores and findings apply only to successfully reviewed source excerpts."
    );

    console.info(
      "[analysis] Partial AI coverage: %s%%",
      aiReview.analysisStats?.aiCoveragePercentage
    );
  }

  /* ----------------------------------------
     Stage 11: Detailed source explanations
     ---------------------------------------- */

  let sourceFiles =
    sourceAnalysis.sourceFiles;

  let sourceExplanation = null;

  if (options.explainSource) {
    sourceExplanation = await tracker.run(
      "ai-source-explanations",

      () => explainCodeFiles(sourceFiles),

      true
    );

    if (sourceExplanation) {
      sourceFiles = mergeSourceExplanations(
        sourceFiles,
        sourceExplanation
      );

      if (sourceExplanation.status !== "completed") {
        limitations.push(
          "Some AI source explanations could not be completed."
        );
      }
    } else {
      limitations.push(
        "AI source explanations were unavailable. Static source information was retained."
      );
    }
  } else {
    tracker.skip(
      "ai-source-explanations",

      "Disabled by analysis configuration"
    );
  }

  /* ----------------------------------------
     Stage 12: AI architecture explanation
     ---------------------------------------- */

  if (options.explainArchitecture) {
    const explanation = await tracker.run(
      "ai-architecture-explanation",

      () => explainArchitecture(
        architectureResult
      ),

      true
    );

    if (explanation) {
      architectureResult =
        mergeArchitectureExplanation(
          architectureResult,
          explanation
        );
    } else {
      limitations.push(
        "AI architecture explanation was unavailable. Static architecture information was retained."
      );
    }
  } else {
    tracker.skip(
      "ai-architecture-explanation",

      "Disabled by analysis configuration"
    );
  }

  /* ----------------------------------------
     Stage 13: README quality analysis
     ---------------------------------------- */

  let documentation =
    architectureResult.documentation || {};

  if (options.analyzeReadme && readme) {
    const readmeReview = await tracker.run(
      "ai-readme-analysis",

      () => rateReadme(readme),

      true
    );

    if (readmeReview) {
      documentation = {
        ...documentation,

        readmeScore:
          validScore(readmeReview.score),

        feedback:
          readmeReview.feedback,

        aiAnalysisStatus:
          readmeReview.status,

        strengths: unique([
          ...asArray(documentation.strengths),

          ...asArray(readmeReview.strengths),
        ]),

        recommendations: unique([
          ...asArray(documentation.recommendations),

          ...asArray(readmeReview.recommendations),
        ]),
      };

      if (readmeReview.status !== "completed") {
        limitations.push(
          "AI README analysis was incomplete."
        );
      }
    }
  } else {
    tracker.skip(
      "ai-readme-analysis",

      readme
        ? "Disabled by analysis configuration"
        : "README unavailable"
    );
  }


 /* ----------------------------------------
   Stage 14: Normalize analysis results
   ---------------------------------------- */

const issues = normalizeIssues(
  [
    ...asArray(aiReview.issues),
    ...asArray(performanceAnalysis?.findings),
  ],
  files
);

/* ========================================
   Resolve Performance Score
   ======================================== */

const aiPerformanceScore = validScore(
  aiReview.performanceScore
);

const staticPerformanceScore = validScore(
  performanceAnalysis?.performanceScore
);

const performanceScore =
  aiPerformanceScore ??
  staticPerformanceScore;

const performanceScoreMethod =
  aiPerformanceScore !== null
    ? "ai-estimate"
    : staticPerformanceScore !== null
      ? "static-performance-risk-index"
      : "not-calculated";

if (
  performanceScoreMethod ===
  "static-performance-risk-index"
) {
  limitations.push(
    "Performance score is a static risk estimate, not a measured runtime benchmark."
  );
}

console.info(
  "[performance] final_score=%s method=%s",
  performanceScore ?? "N/A",
  performanceScoreMethod
);

  const issueStatistics =
    calculateIssueStatistics(issues);

  const languageStatistics =
    calculateLanguageStatistics(sourceFiles);

  const improvementRoadmap =
    buildImprovementRoadmap(issues);

  const readiness =
    buildReadinessAssessment(
      issues,
      architectureResult
    );

  /* ----------------------------------------
     Stage 15: Analysis statistics
     ---------------------------------------- */

  const totalRepositoryFiles =
    Number.isFinite(tree.totalFiles)
      ? tree.totalFiles
      : asArray(tree.files).length;

  const analyzedFileCount = files.length;

  const failedStageCount =
    tracker.stages.filter(
      (stage) => stage.status === "failed"
    ).length +

    (
      sourceExplanation &&
      sourceExplanation.status !== "completed"
        ? 1
        : 0
    ) +

    (
      documentation.aiAnalysisStatus &&
      documentation.aiAnalysisStatus !== "completed"
        ? 1
        : 0
    );

  const analysisStats = {
    analyzedFileCount,

    skippedFileCount: Math.max(
      0,
      totalRepositoryFiles - analyzedFileCount
    ),

    totalRepositoryFiles,

    performanceAnalyzedFileCount:
  performanceAnalysis?.metrics?.analyzedFiles ?? 0,

performanceScoredFileCount:
  performanceAnalysis?.metrics?.scoredFiles ?? 0,

performanceFindingCount:
  performanceAnalysis?.metrics?.findingCount ?? 0,

performanceCoveragePercentage:
  performanceAnalysis?.metrics?.coveragePercentage ?? null,

performanceLoopCount:
  performanceAnalysis?.metrics?.loopCount ?? 0,

    failedFetchCount:
      sourceResult.failedFetchCount,

    sensitiveFileCount:
      sourceResult.sensitiveFileCount,

    redactionCount:
      sourceResult.redactionCount,

    sourceSizeBytes: files.reduce(
      (total, file) =>
        total + file.sizeBytes,
      0
    ),

    totalLines: languageStatistics.reduce(
      (total, language) =>
        total + language.lineCount,
      0
    ),

    batchCount:
      aiReview.analysisStats?.batchCount || 0,

    
    requestCount:
      aiReview.analysisStats?.requestCount ?? 0,

    aiTotalBatchCount:
      aiReview.analysisStats?.aiTotalBatchCount ?? null,

    aiSelectedBatchCount:
      aiReview.analysisStats?.aiSelectedBatchCount ?? null,

    aiCompletedBatchCount:
  aiReview.analysisStats?.aiCompletedBatchCount ?? 0,

aiCachedBatchCount:
  aiReview.analysisStats?.aiCachedBatchCount ?? 0,

aiFreshBatchCount:
  aiReview.analysisStats?.aiFreshBatchCount ?? 0,

    aiFailedBatchCount:
      aiReview.analysisStats?.aiFailedBatchCount ?? null,

    aiUnreviewedBatchCount:
      aiReview.analysisStats?.aiUnreviewedBatchCount ?? null,

    aiCoveragePercentage:
      aiReview.analysisStats?.aiCoveragePercentage ?? null,

    aiReviewedFileCount:
      aiReview.analysisStats?.analyzedFileCount ?? 0,


    manifestCount:
      manifests.length,

    languageCount:
      languageStatistics.length,

    functionCount: sourceFiles.reduce(
      (total, file) =>
        total + asArray(file.functions).length,
      0
    ),

    classCount: sourceFiles.reduce(
      (total, file) =>
        total + asArray(file.classes).length,
      0
    ),

    endpointCount:
      asArray(architectureResult.endpoints).length,

    architectureNodeCount:
      asArray(
        architectureResult.architecture?.nodes
      ).length,

    executionFlowCount:
      asArray(
        architectureResult.executionFlows
      ).length,

    dependencyCount:
      asArray(
        architectureResult.dependencies
      ).length,

    explainedFileCount:
      sourceExplanation?.analysisStats
        ?.explainedFileCount || 0,

    failedStageCount,

    treeTruncated:
      Boolean(tree.truncated),

    analysisDurationMs:
      Date.now() - startedAt,
  };

  /* ----------------------------------------
     Stage 16: Analysis limitations
     ---------------------------------------- */

  if (tree.truncated) {
    limitations.push(
      "GitHub returned a truncated repository tree. File counts may be incomplete."
    );
  }

  if (sourceResult.failedFetchCount > 0) {
    limitations.push(
      `${sourceResult.failedFetchCount} selected source files could not be retrieved.`
    );
  }

  if (sourceResult.redactionCount > 0) {
    limitations.push(
      "Potential credentials were redacted before analysis. Displayed source may differ from the original repository."
    );
  }

  if (sourceResult.sensitiveFileCount > 0) {
    limitations.push(
      "Potentially sensitive files were excluded from analysis."
    );
  }

  limitations.push(
    "Credential detection is best-effort and cannot guarantee that all secrets were removed.",

    "Only selected repository source files were analyzed.",

    "AI findings and quality scores are estimates.",

    "No repository code or suggested fixes were executed.",

    "Execution flows represent inferred static relationships.",

    "Dependency vulnerability status has not been verified."
  );

  /* ----------------------------------------
     Stage 17: Complete report preparation
     ---------------------------------------- */

  const report = {
    user: userId,

    analysisVersion: ANALYSIS_VERSION,

    analysisProfile: profile,

    commitReference,

    overallScore,

    codeQualityScore: validScore(
      aiReview.codeQualityScore
    ),

    securityScore: validScore(
      aiReview.securityScore
    ),

    maintainabilityScore: validScore(
      aiReview.maintainabilityScore
    ),

    performanceScore,

performanceScoreMethod,

performanceAnalysis:
  performanceAnalysis ?? null,

    summary: aiReview.summary || "",

    issues,

    suggestions:
      asArray(aiReview.suggestions),

    recommendations: unique([
  ...asArray(aiReview.recommendations),

  ...asArray(
    architectureResult.architecture?.recommendations
  ),

  ...asArray(
    performanceAnalysis?.recommendations
  ),
]),

    strengths: unique([
      ...asArray(aiReview.strengths),

      ...asArray(
        architectureResult.architecture?.strengths
      ),
    ]),

    analyzedFiles:
      files.map((file) => file.path),

    sourceFiles,

    fileRelationships:
      asArray(sourceAnalysis.fileRelationships),

    entryPoints:
      asArray(sourceAnalysis.entryPoints),

    architecture:
      architectureResult.architecture,

    executionFlows:
      asArray(architectureResult.executionFlows),

    endpoints:
      asArray(architectureResult.endpoints),

    technologies:
      asArray(architectureResult.technologies),

    dependencies:
      asArray(architectureResult.dependencies),

    testing:
      architectureResult.testing,

    documentation,

    issueStatistics,

    languageStatistics,

    improvementRoadmap,

    readiness,

    failedFiles:
      sourceResult.failedFiles,

    analysisStats,

    analysisStages:
      tracker.stages,

    aiProvider:
      getAIProviderInfo(),

    analysisMethod: aiAvailable
  ? "static-and-ai-assisted"
  : "static-only",

    scoreMethod:
      aiReview.scoreMethod ||
      "ai-estimate",

    limitations: unique([
  ...limitations,

  ...asArray(sourceAnalysis.limitations),

  ...asArray(architectureResult.limitations),

  ...asArray(aiReview.limitations),

  ...asArray(performanceAnalysis?.limitations),
]),

        aiAnalysisStatus,

    status:
      aiAnalysisStatus === "completed" &&
      failedStageCount === 0 &&
      sourceResult.failedFetchCount === 0 &&
      !tree.truncated
        ? "completed"
        : "partial",
  };


  /*
   * Prevent accidentally saving an oversized
   * MongoDB document.
   */

  assertReportSize(report);

  /* ----------------------------------------
     Stage 18: Save repository and report
     ---------------------------------------- */

  const repository = await saveRepository(
    userId,

    githubUrl,

    owner,

    repo,

    metadata
  );

  const review = await CodeReview.create({
    ...report,

    repository: repository._id,
  });

  /*
   * Update latest score only after the
   * analysis report has been saved.
   */

  await Repository.updateOne(
    {
      _id: repository._id,

      user: userId,
    },

    {
      $set: {
        latestScore: overallScore,

        lastAnalyzedAt: new Date(),
      },
    }
  );

  repository.latestScore = overallScore;

  repository.lastAnalyzedAt = new Date();

  console.info(
    "[analysis] completed repository=%s/%s files=%d issues=%d duration_ms=%d",

    owner,

    repo,

    analyzedFileCount,

    issues.length,

    Date.now() - startedAt
  );

  return {
    repository,

    review,

    cached: false,
  };
}


/* ========================================
   Repository Distributed Lock Key
   ======================================== */

function createRepositoryLockKey(
  userId,
  canonicalUrl
) {
  return [
    "devlens",
    "repository",
    String(userId),
    canonicalUrl,
  ].join(":");
}

/* ========================================
   Public Repository Analysis Function
   ======================================== */

export async function analyzeRepository(
  githubUrl,
  userId,
  requestedOptions = {}
) {
  if (!userId) {
    throw httpError(
      "Authentication is required",
      401
    );
  }

  if (
    typeof githubUrl !== "string" ||
    !githubUrl.trim()
  ) {
    throw httpError(
      "A valid GitHub repository URL is required",
      400
    );
  }

  const { owner, repo } =
    github.parseGithubUrl(githubUrl.trim());

  const canonicalUrl =
    `https://github.com/${owner.toLowerCase()}/${repo.toLowerCase()}`;

  const options =
    getAnalysisOptions(requestedOptions);

  const analysisKey =
    createRepositoryLockKey(
      userId,
      canonicalUrl
    );

  /* ========================================
     Distributed Repository Protection
     ======================================== */

  return withDistributedLock(
    analysisKey,
    "analysis",
    async () => {
      const operation = enqueueAnalysis(
        () =>
          executeAnalysis(
            canonicalUrl,
            userId,
            owner,
            repo,
            options
          )
      );

      activeAnalyses.set(
        analysisKey,
        operation
      );

      try {
        return await operation;
      } finally {
        activeAnalyses.delete(
          analysisKey
        );
      }
    }
  );
}

/* ========================================
   Local Active Analysis Information
   ======================================== */

export function getActiveAnalysisCount() {
  return activeAnalyses.size;
}

/* ========================================
   Distributed Repository Deletion Lock
   ======================================== */

export async function withRepositoryDeletionLock(
  githubUrl,
  userId,
  operation
) {
  if (!userId) {
    throw httpError(
      "Authentication is required",
      401
    );
  }

  if (
    typeof githubUrl !== "string" ||
    !githubUrl.trim()
  ) {
    throw httpError(
      "A valid GitHub repository URL is required",
      400
    );
  }

  if (typeof operation !== "function") {
    throw httpError(
      "Invalid repository deletion operation",
      500
    );
  }

  const { owner, repo } =
    github.parseGithubUrl(githubUrl.trim());

  const canonicalUrl =
    `https://github.com/${owner.toLowerCase()}/${repo.toLowerCase()}`;

  const analysisKey =
    createRepositoryLockKey(
      userId,
      canonicalUrl
    );

  return withDistributedLock(
    analysisKey,
    "deletion",
    async () => {
      return await operation();
    }
  );
}

/* ========================================
   Default Export
   ======================================== */

export default analyzeRepository;

