
import { maskSource } from "./sourceAnalysisService.js";

/* ========================================
   DevLens Static Performance Engine
   ======================================== */

export const PERFORMANCE_ENGINE_VERSION = "1.0.0";

const SUPPORTED_LANGUAGES = new Set([
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C",
  "C++",
  "C/C++",
  "C#",
]);

const JS_LANGUAGES = new Set([
  "JavaScript",
  "TypeScript",
]);

const MAX_FINDINGS_PER_FILE = 30;
const MIN_CODE_LINES = 10;

const SEVERITY_WEIGHTS = {
  high: 12,
  medium: 6,
  low: 3,
};

/* ========================================
   Utility Functions
   ======================================== */

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function splitLines(content) {
  return String(content || "").split(/\r\n|\n|\r/);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getIndentation(line) {
  return (line.match(/^\s*/)?.[0] || "")
    .replace(/\t/g, "    ").length;
}

function isSupportedFile(file) {
  return Boolean(
    file &&
    typeof file.path === "string" &&
    typeof file.content === "string" &&
    file.content.trim() &&
    SUPPORTED_LANGUAGES.has(file.language) &&
    !["test", "manifest", "configuration"].includes(file.role)
  );
}

/* ========================================
   Performance Finding Builder
   ======================================== */

function createFinding(file, details) {
  const lines = splitLines(file.content);

  return {
    ruleId: details.ruleId,
    category: "performance",
    severity: details.severity || "medium",

    title: details.title,
    description: details.description,

    file: file.path,
    filePath: file.path,
    language: file.language,

    lineNumber: details.lineNumber,
    endLine: details.endLine || details.lineNumber,

    originalCode:
      lines[details.lineNumber - 1]?.trim() || "",

    explanation: details.description,
    impact: details.impact,
    recommendation: details.recommendation,
    fixExplanation: details.recommendation,

    confidence: details.confidence || "medium",

    analysisMethod: "heuristic-static",
    fixVerified: false,

    verificationSteps: [
      "Inspect the reported source location.",
      "Confirm that the operation occurs on a relevant execution path.",
      "Measure performance with representative workloads.",
      "Compare results before and after optimization.",
    ],
  };
}

/* ========================================
   Loop Scope Detection

   Supports conventional braced loops
   and Python indentation-based loops.
   ======================================== */

function detectLoopScopes(lines, language) {
  const scopes = [];

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];

    if (language === "Python") {
      if (!/^\s*(?:async\s+)?(?:for|while)\b.*:\s*$/.test(line)) {
        continue;
      }

      const indentation = getIndentation(line);
      let endIndex = index;

      for (let next = index + 1; next < lines.length; next++) {
        if (!lines[next].trim()) continue;

        if (getIndentation(lines[next]) <= indentation) {
          break;
        }

        endIndex = next;
      }

      if (endIndex > index) {
        scopes.push({
          startLine: index + 1,
          endLine: endIndex + 1,
        });
      }

      continue;
    }

    if (!/\b(?:for|foreach|while)\s*\(/.test(line)) {
      continue;
    }

    // Only recognize loops with a braced body
    // beginning on the same line.

    const openingBrace = line.indexOf("{");

    if (openingBrace === -1) continue;

    let depth = 0;
    let endLine = null;

    for (let next = index; next < lines.length; next++) {
      const current =
        next === index
          ? lines[next].slice(openingBrace)
          : lines[next];

      for (const char of current) {
        if (char === "{") depth++;
        if (char === "}") depth--;

        if (depth === 0) {
          endLine = next + 1;
          break;
        }
      }

      if (endLine !== null) break;
    }

    if (endLine !== null) {
      scopes.push({
        startLine: index + 1,
        endLine,
      });
    }
  }

  return scopes;
}

function isInsideLoop(lineNumber, scopes) {
  return scopes.some(
    (scope) =>
      lineNumber > scope.startLine &&
      lineNumber <= scope.endLine
  );
}

/* ========================================
   Rule 1: Nested Loops
   ======================================== */

function detectNestedLoops(file, scopes) {
  const findings = [];

  for (const inner of scopes) {
    const outer = scopes.find(
      (scope) =>
        scope.startLine < inner.startLine &&
        scope.endLine >= inner.endLine
    );

    if (!outer) continue;

    findings.push(
      createFinding(file, {
        ruleId: "PERF-001",
        severity: "medium",
        title: "Nested iteration detected",

        lineNumber: inner.startLine,
        endLine: inner.endLine,

        description:
          "A loop is nested inside another loop. Work may increase significantly as input sizes grow.",

        impact:
          "Potentially multiplicative iteration cost, depending on loop bounds and input sizes.",

        recommendation:
          "Inspect loop bounds. Where appropriate, use indexing, hash maps, sets or a more efficient algorithm.",
      })
    );
  }

  return findings;
}

/* ========================================
   Rule 2: Blocking Operations
   ======================================== */

function detectBlockingOperations(file, lines) {
  const findings = [];

  lines.forEach((line, index) => {
    let matched = false;

    if (JS_LANGUAGES.has(file.language)) {
      matched =
        /\b(?:readFileSync|writeFileSync|appendFileSync|readdirSync|execSync|spawnSync|pbkdf2Sync|scryptSync)\s*\(/.test(
          line
        );
    }

    if (file.language === "Python") {
      matched =
        /\btime\s*\.\s*sleep\s*\(/.test(line);
    }

    if (file.language === "Java") {
      matched =
        /\bThread\s*\.\s*sleep\s*\(/.test(line);
    }

    if (!matched) return;

    findings.push(
      createFinding(file, {
        ruleId: "PERF-002",
        severity: "medium",
        title: "Potential blocking operation",

        lineNumber: index + 1,

        description:
          "A synchronous or blocking operation was detected in the source code.",

        impact:
          "May delay other work when executed on a request-handling thread or event loop.",

        recommendation:
          "Check the execution context. Consider asynchronous APIs, background workers or non-blocking alternatives where appropriate.",
      })
    );
  });

  return findings;
}

/* ========================================
   Rule 3: Sequential Requests in Loops
   ======================================== */

function detectSequentialRequests(file, lines, scopes) {
  const findings = [];

  if (
    !JS_LANGUAGES.has(file.language) &&
    file.language !== "Python"
  ) {
    return findings;
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (!isInsideLoop(lineNumber, scopes)) return;

    const networkRequest =
      /\bawait\s+(?:fetch\s*\(|axios\s*\.|[\w.]+\.(?:get|post|request)\s*\()/.test(
        line
      );

    if (!networkRequest) return;

    findings.push(
      createFinding(file, {
        ruleId: "PERF-003",
        severity: "medium",
        title: "Potential sequential network requests",

        lineNumber,

        description:
          "An awaited request-like operation occurs inside a loop.",

        impact:
          "Independent requests may execute sequentially and increase total processing time.",

        recommendation:
          "Check whether requests are independent. Consider batching or bounded concurrency while respecting rate limits.",
      })
    );
  });

  return findings;
}

/* ========================================
   Rule 4: Database Calls Inside Loops
   ======================================== */

function detectDatabaseCalls(file, lines, scopes) {
  const findings = [];

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (!isInsideLoop(lineNumber, scopes)) return;

    const databaseOperation =
      /\.(?:findById|findOne|findMany|insertOne|updateOne|deleteOne|bulkWrite|executeQuery|executeUpdate|executemany)\s*\(/.test(
        line
      ) ||
      /\b(?:cursor|connection|db)\s*\.\s*(?:execute|query)\s*\(/.test(
        line
      );

    if (!databaseOperation) return;

    findings.push(
      createFinding(file, {
        ruleId: "PERF-004",
        severity: "medium",
        title: "Potential repeated database operations",

        lineNumber,

        description:
          "A database-like operation was detected inside an iteration scope.",

        impact:
          "May cause repeated database round trips or an N+1 query pattern.",

        recommendation:
          "Verify the database operation and consider bulk queries, joins, prefetching or batch updates.",
      })
    );
  });

  return findings;
}

/* ========================================
   Rule 5: Repeated Collection Searches
   ======================================== */

function detectRepeatedSearches(file, lines, scopes) {
  const findings = [];

  if (!JS_LANGUAGES.has(file.language)) {
    return findings;
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (!isInsideLoop(lineNumber, scopes)) return;

    if (
      !/\.(?:find|findIndex|includes|indexOf|filter)\s*\(/.test(
        line
      )
    ) {
      return;
    }

    findings.push(
      createFinding(file, {
        ruleId: "PERF-005",
        severity: "low",
        title: "Repeated collection search",

        lineNumber,

        description:
          "A collection search or filtering operation appears inside a loop.",

        impact:
          "Repeated linear searches may increase processing cost for large collections.",

        recommendation:
          "Where lookup semantics permit, consider preparing a Map or Set outside the loop.",
      })
    );
  });

  return findings;
}

/* ========================================
   Rule 6: Repeated Sorting
   ======================================== */

function detectRepeatedSorting(file, lines, scopes) {
  const findings = [];

  if (
    !JS_LANGUAGES.has(file.language) &&
    file.language !== "Python"
  ) {
    return findings;
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (!isInsideLoop(lineNumber, scopes)) return;

    if (
      !/\.\s*sort\s*\(|\bsorted\s*\(/.test(line)
    ) {
      return;
    }

    findings.push(
      createFinding(file, {
        ruleId: "PERF-006",
        severity: "medium",
        title: "Repeated sorting inside a loop",

        lineNumber,

        description:
          "A sorting operation was detected inside an iteration scope.",

        impact:
          "Repeated sorting may introduce avoidable computational overhead.",

        recommendation:
          "Check whether sorting can be performed once outside the loop or replaced with an appropriate ordered data structure.",
      })
    );
  });

  return findings;
}

/* ========================================
   Rule 7: Repeated Collection Copying
   ======================================== */

function detectCollectionCopying(file, lines, scopes) {
  const findings = [];

  if (!JS_LANGUAGES.has(file.language)) {
    return findings;
  }

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (!isInsideLoop(lineNumber, scopes)) return;

    const match = line.match(
      /\b([A-Za-z_$][\w$]*)\s*=\s*\[\s*\.\.\.\s*([A-Za-z_$][\w$]*)/
    );

    if (!match || match[1] !== match[2]) return;

    findings.push(
      createFinding(file, {
        ruleId: "PERF-007",
        severity: "medium",
        title: "Repeated array copying",

        lineNumber,

        description:
          "An array appears to be copied into a new array during each loop iteration.",

        impact:
          "Repeated allocations and copying may increase memory usage and processing time.",

        recommendation:
          "Consider accumulating results in a local mutable array when immutability is not required, then return the final result.",
      })
    );
  });

  return findings;
}

/* ========================================
   Deduplicate Findings
   ======================================== */

function deduplicateFindings(findings) {
  const seen = new Set();

  return findings.filter((finding) => {
    const key = [
      finding.ruleId,
      finding.filePath,
      finding.lineNumber,
    ].join(":");

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });
}

/* ========================================
   Static Performance Score

   This is a heuristic risk index,
   not a runtime benchmark.
   ======================================== */

function calculatePerformanceScore(findings, codeLines) {
  if (codeLines < MIN_CODE_LINES) {
    return null;
  }

  // Limit repeated penalties from the same
  // rule to reduce disproportionate scoring.

  const rulePenalties = new Map();

  for (const finding of findings) {
    const weight =
      SEVERITY_WEIGHTS[finding.severity] || 3;

    const previous =
      rulePenalties.get(finding.ruleId) || 0;

    rulePenalties.set(
      finding.ruleId,
      Math.min(18, previous + weight)
    );
  }

  const penalty = [...rulePenalties.values()].reduce(
    (total, value) => total + value,
    0
  );

  // A clean result means no supported rule
  // detected a risk, not perfect performance.

  return clamp(
    Math.round(90 - penalty),
    0,
    90
  );
}

/* ========================================
   Analyze Individual Source File
   ======================================== */

export function analyzeFilePerformance(file) {
  if (!isSupportedFile(file)) {
    return {
      path: file?.path || "",
      language: file?.language || "Unknown",
      status: "skipped",
      performanceScore: null,
      findings: [],
      metrics: {
        codeLines: 0,
        loopCount: 0,
        findingCount: 0,
      },
    };
  }

  const masked = maskSource(
    file.content,
    file.language
  );

  const lines = splitLines(masked);

  const codeLines = lines.filter(
    (line) => line.trim()
  ).length;

  const scopes = detectLoopScopes(
    lines,
    file.language
  );

  const allFindings = deduplicateFindings([
    ...detectNestedLoops(file, scopes),

    ...detectBlockingOperations(file, lines),

    ...detectSequentialRequests(
      file,
      lines,
      scopes
    ),

    ...detectDatabaseCalls(
      file,
      lines,
      scopes
    ),

    ...detectRepeatedSearches(
      file,
      lines,
      scopes
    ),

    ...detectRepeatedSorting(
      file,
      lines,
      scopes
    ),

    ...detectCollectionCopying(
      file,
      lines,
      scopes
    ),
  ]);

  const findings = allFindings.slice(
    0,
    MAX_FINDINGS_PER_FILE
  );

  const performanceScore =
    calculatePerformanceScore(
      allFindings,
      codeLines
    );

  return {
    path: file.path,
    language: file.language,

    status:
      performanceScore === null
        ? "insufficient-evidence"
        : "completed",

    performanceScore,

    findings,

    metrics: {
      codeLines,
      loopCount: scopes.length,
      findingCount: allFindings.length,
      omittedFindingCount:
        allFindings.length - findings.length,
    },

    analysisMethod: "heuristic-static",
  };
}

/* ========================================
   Repository Performance Analysis
   ======================================== */

export function analyzeRepositoryPerformance(
  sourceFiles = []
) {
  const files = asArray(sourceFiles);

  const fileResults = files.map(
    analyzeFilePerformance
  );

  const scoredFiles = fileResults.filter(
    (file) =>
      Number.isFinite(file.performanceScore)
  );

  const findings = fileResults.flatMap(
    (file) => file.findings
  );

  const totalCodeLines = scoredFiles.reduce(
    (total, file) =>
      total + file.metrics.codeLines,
    0
  );

  const weightedScore = scoredFiles.reduce(
    (total, file) =>
      total +
      file.performanceScore *
        file.metrics.codeLines,
    0
  );

  const performanceScore =
    totalCodeLines > 0
      ? Math.round(
          weightedScore / totalCodeLines
        )
      : null;

  const severityCounts = {
    high: 0,
    medium: 0,
    low: 0,
  };

  for (const finding of findings) {
    if (
      Object.hasOwn(
        severityCounts,
        finding.severity
      )
    ) {
      severityCounts[finding.severity]++;
    }
  }

  const recommendations = [
    ...new Set(
      findings.map(
        (finding) => finding.recommendation
      )
    ),
  ];

  return {
    engineVersion: PERFORMANCE_ENGINE_VERSION,

    performanceScore,

    scoreMethod:
      performanceScore === null
        ? "not-calculated"
        : "static-performance-risk-index",

    analysisMethod: "heuristic-static",

    status:
      performanceScore === null
        ? "insufficient-evidence"
        : scoredFiles.length < files.length
          ? "partial"
          : "completed",

    summary:
      performanceScore === null
        ? "Insufficient supported source code for a static performance estimate."
        : `Static performance assessment covered ${scoredFiles.length} of ${files.length} selected source files. ${findings.length} potential performance risks are reported.`,

    findings,

    recommendations,

    files: fileResults,

    metrics: {
      totalFiles: files.length,

      analyzedFiles: fileResults.filter(
        (file) => file.status !== "skipped"
      ).length,

      scoredFiles: scoredFiles.length,

      skippedFiles: fileResults.filter(
        (file) => file.status === "skipped"
      ).length,

      insufficientEvidenceFiles:
        fileResults.filter(
          (file) =>
            file.status === "insufficient-evidence"
        ).length,

      analyzedCodeLines: fileResults.reduce(
        (total, file) =>
          total + file.metrics.codeLines,
        0
      ),

      loopCount: fileResults.reduce(
        (total, file) =>
          total + file.metrics.loopCount,
        0
      ),

      findingCount: findings.length,

      omittedFindingCount: fileResults.reduce(
        (total, file) =>
          total +
          (file.metrics.omittedFindingCount || 0),
        0
      ),

      severityCounts,

      coveragePercentage:
        files.length > 0
          ? Number(
              (
                scoredFiles.length /
                files.length *
                100
              ).toFixed(2)
            )
          : 0,

      aiRequests: 0,
    },

    limitations: [
      "Performance scores are heuristic risk estimates, not measured runtime performance.",

      "Only supported selected source files are evaluated.",

      "The engine does not execute repository code.",

      "Loop detection does not establish exact Big-O time complexity.",

      "Regular-expression rules may produce false positives or miss complex patterns.",

      "Database indexes, network latency and production workloads are not measured.",

      "No detected risks does not guarantee optimal performance.",

      "The scoring weights are configurable design heuristics and are not empirically calibrated.",
    ],
  };
}

/* ========================================
   Default Export
   ======================================== */

export default analyzeRepositoryPerformance;
