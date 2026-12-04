
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import CodeReview from "../models/CodeReview.js";

import {
  analyzeFilePerformance,
  analyzeRepositoryPerformance,
  PERFORMANCE_ENGINE_VERSION,
} from "../services/performanceAnalysisService.js";

/* ========================================
   Test Helpers
   ======================================== */

function createFile(
  content,
  language = "JavaScript",
  path = "src/example.js"
) {
  return {
    path,
    language,
    content,
    role: "source",
  };
}

function hasRule(result, ruleId) {
  return result.findings.some(
    (finding) => finding.ruleId === ruleId
  );
}

const cleanSource = `
export function calculateTotal(values) {
  let total = 0;
  for (const value of values) {
    if (typeof value === "number") {
      total += value;
    }
  }
  const result = Math.round(total);
  return result;
}
export function calculateTax(total) {
  const rate = 0.18;
  return total * rate;
}
`;

const nestedLoopSource = `
export function compareItems(items) {
  const matches = [];
  for (const first of items) {
    for (const second of items) {
      if (first.id === second.id) {
        matches.push(first);
      }
    }
  }
  const count = matches.length;
  return { matches, count };
}
`;

/* ========================================
   Test 01: Clean Source
   ======================================== */

test("performance engine scores supported clean source", () => {
  const result = analyzeFilePerformance(
    createFile(cleanSource)
  );

  assert.equal(result.status, "completed");
  assert.equal(result.performanceScore, 90);
  assert.equal(result.findings.length, 0);
});

/* ========================================
   Test 02: Nested Loops
   ======================================== */

test("performance engine detects nested loops", () => {
  const result = analyzeFilePerformance(
    createFile(nestedLoopSource)
  );

  assert.ok(hasRule(result, "PERF-001"));
  assert.equal(result.metrics.loopCount, 2);
  assert.ok(result.performanceScore < 90);
});

/* ========================================
   Test 03: Blocking Operations
   ======================================== */

test("performance engine detects synchronous file operations", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function loadData() {
        const data = fs.readFileSync("data.json");
        return data;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-002"));
});

/* ========================================
   Test 04: Sequential Network Requests
   ======================================== */

test("performance engine detects awaited network requests inside loops", () => {
  const result = analyzeFilePerformance(
    createFile(`
      async function loadUsers(urls) {
        const users = [];
        for (const url of urls) {
          const response = await fetch(url);
          users.push(await response.json());
        }
        return users;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-003"));
});

/* ========================================
   Test 05: Database Operations
   ======================================== */

test("performance engine detects repeated database operations", () => {
  const result = analyzeFilePerformance(
    createFile(`
      async function loadUsers(ids) {
        const users = [];
        for (const id of ids) {
          const user = await User.findById(id);
          users.push(user);
        }
        return users;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-004"));
});

/* ========================================
   Test 06: Collection Searches
   ======================================== */

test("performance engine detects repeated collection searches", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function findMatches(items, users) {
        const matches = [];
        for (const item of items) {
          const user = users.find(u => u.id === item.id);
          matches.push(user);
        }
        return matches;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-005"));
});

/* ========================================
   Test 07: Repeated Sorting
   ======================================== */

test("performance engine detects sorting inside loops", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function processGroups(groups) {
        for (const group of groups) {
          group.sort();
        }
        return groups;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-006"));
});

/* ========================================
   Test 08: Array Copying
   ======================================== */

test("performance engine detects repeated array copying", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function collect(items) {
        let results = [];
        for (const item of items) {
          results = [...results, item];
        }
        return results;
      }
    `)
  );

  assert.ok(hasRule(result, "PERF-007"));
});

/* ========================================
   Test 09: Python Nested Loops
   ======================================== */

test("performance engine detects Python nested loops", () => {
  const result = analyzeFilePerformance(
    createFile(
      [
        "def compare(items):",
        "    matches = []",
        "    for first in items:",
        "        for second in items:",
        "            if first == second:",
        "                matches.append(first)",
        "    return matches",
      ].join("\n"),
      "Python",
      "main.py"
    )
  );

  assert.ok(hasRule(result, "PERF-001"));
});

/* ========================================
   Test 10: Ignore Comments
   ======================================== */

test("performance engine ignores operations inside comments", () => {
  const result = analyzeFilePerformance(
    createFile(`
      // fs.readFileSync("data.json");

      /*
        fs.writeFileSync("data.json", data);
      */

      function calculate(value) {
        return value * 2;
      }
    `)
  );

  assert.equal(
    hasRule(result, "PERF-002"),
    false
  );
});

/* ========================================
   Test 11: Ignore String Literals
   ======================================== */

test("performance engine ignores operations inside strings", () => {
  const result = analyzeFilePerformance(
    createFile(`
      const example = "fs.readFileSync(data)";
      const message = 'execSync(command)';
      console.log(example, message);
    `)
  );

  assert.equal(
    hasRule(result, "PERF-002"),
    false
  );
});

/* ========================================
   Test 12: Operations Outside Loops
   ======================================== */

test("performance engine does not flag sorting outside loops", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function process(items) {
        items.sort();
        for (const item of items) {
          console.log(item);
        }
        return items;
      }
    `)
  );

  assert.equal(
    hasRule(result, "PERF-006"),
    false
  );
});

/* ========================================
   Test 13: Independent Loops
   ======================================== */

test("performance engine does not classify independent loops as nested", () => {
  const result = analyzeFilePerformance(
    createFile(`
      function process(items) {
        for (const item of items) {
          console.log(item);
        }
        for (const item of items) {
          console.log(item.id);
        }
      }
    `)
  );

  assert.equal(
    hasRule(result, "PERF-001"),
    false
  );
});

/* ========================================
   Test 14: Unsupported Language
   ======================================== */

test("performance engine skips unsupported languages", () => {
  const result = analyzeFilePerformance(
    createFile(
      "body { color: red; }",
      "CSS",
      "index.css"
    )
  );

  assert.equal(result.status, "skipped");
  assert.equal(result.performanceScore, null);
  assert.equal(result.findings.length, 0);
});

/* ========================================
   Test 15: Empty Source
   ======================================== */

test("performance engine handles empty source files", () => {
  const result = analyzeFilePerformance(
    createFile("")
  );

  assert.equal(result.status, "skipped");
  assert.equal(result.performanceScore, null);
});

/* ========================================
   Test 16: Insufficient Evidence
   ======================================== */

test("performance engine preserves null for insufficient evidence", () => {
  const result = analyzeFilePerformance(
    createFile("const value = 10;")
  );

  assert.equal(
    result.status,
    "insufficient-evidence"
  );

  assert.equal(result.performanceScore, null);
});

/* ========================================
   Test 17: Score Penalties
   ======================================== */

test("performance engine applies penalties for detected risks", () => {
  const clean = analyzeFilePerformance(
    createFile(cleanSource)
  );

  const risky = analyzeFilePerformance(
    createFile(nestedLoopSource)
  );

  assert.ok(
    risky.performanceScore <
      clean.performanceScore
  );

  assert.ok(risky.performanceScore >= 0);
  assert.ok(risky.performanceScore <= 90);
});

/* ========================================
   Test 18: Source Evidence
   ======================================== */

test("performance findings contain source evidence", () => {
  const result = analyzeFilePerformance(
    createFile(
      "const data = fs.readFileSync('data.json');"
    )
  );

  const finding = result.findings.find(
    (item) => item.ruleId === "PERF-002"
  );

  assert.ok(finding);

  assert.equal(
    finding.filePath,
    "src/example.js"
  );

  assert.equal(finding.lineNumber, 1);

  assert.match(
    finding.originalCode,
    /readFileSync/
  );

  assert.equal(
    finding.analysisMethod,
    "heuristic-static"
  );

  assert.equal(finding.fixVerified, false);
});

/* ========================================
   Test 19: Repository Aggregation
   ======================================== */

test("performance engine aggregates repository results", () => {
  const result = analyzeRepositoryPerformance([
    createFile(
      cleanSource,
      "JavaScript",
      "src/clean.js"
    ),
    createFile(
      nestedLoopSource,
      "JavaScript",
      "src/risky.js"
    ),
  ]);

  assert.equal(
    result.engineVersion,
    PERFORMANCE_ENGINE_VERSION
  );

  assert.equal(result.status, "completed");
  assert.equal(result.metrics.totalFiles, 2);
  assert.equal(result.metrics.scoredFiles, 2);
  assert.equal(result.metrics.coveragePercentage, 100);
  assert.equal(result.metrics.aiRequests, 0);

  assert.ok(
    Number.isFinite(result.performanceScore)
  );

  assert.ok(hasRule(result, "PERF-001"));
});

/* ========================================
   Test 20: Partial Coverage
   ======================================== */

test("performance engine reports partial source coverage", () => {
  const result = analyzeRepositoryPerformance([
    createFile(cleanSource),

    createFile(
      "body { color: red; }",
      "CSS",
      "index.css"
    ),
  ]);

  assert.equal(result.status, "partial");
  assert.equal(result.metrics.totalFiles, 2);
  assert.equal(result.metrics.scoredFiles, 1);
  assert.equal(result.metrics.skippedFiles, 1);
  assert.equal(result.metrics.coveragePercentage, 50);
});

/* ========================================
   Test 21: Empty Repository
   ======================================== */

test("performance engine handles empty repositories", () => {
  const result = analyzeRepositoryPerformance([]);

  assert.equal(result.performanceScore, null);

  assert.equal(
    result.status,
    "insufficient-evidence"
  );

  assert.equal(
    result.scoreMethod,
    "not-calculated"
  );

  assert.equal(result.metrics.aiRequests, 0);
  assert.equal(result.metrics.coveragePercentage, 0);
});

/* ========================================
   Test 22: MongoDB Schema Compatibility

   Does not require a database connection.
   ======================================== */

test("CodeReview schema preserves performance analysis fields", () => {
  const performanceAnalysis =
    analyzeRepositoryPerformance([
      createFile(nestedLoopSource),
    ]);

  const review = new CodeReview({
    user: new mongoose.Types.ObjectId(),
    repository: new mongoose.Types.ObjectId(),

    performanceScore:
      performanceAnalysis.performanceScore,

    performanceScoreMethod:
      "static-performance-risk-index",

    performanceAnalysis,

    issues: performanceAnalysis.findings,

    analysisStats: {
      performanceAnalyzedFileCount:
        performanceAnalysis.metrics.analyzedFiles,

      performanceScoredFileCount:
        performanceAnalysis.metrics.scoredFiles,

      performanceFindingCount:
        performanceAnalysis.metrics.findingCount,

      performanceCoveragePercentage:
        performanceAnalysis.metrics.coveragePercentage,

      performanceLoopCount:
        performanceAnalysis.metrics.loopCount,
    },
  });

  assert.equal(review.validateSync(), undefined);

  const document = review.toObject();

  assert.equal(
    document.performanceScore,
    performanceAnalysis.performanceScore
  );

  assert.equal(
    document.performanceScoreMethod,
    "static-performance-risk-index"
  );

  assert.equal(
    document.performanceAnalysis.engineVersion,
    PERFORMANCE_ENGINE_VERSION
  );

  assert.equal(
    document.performanceAnalysis.findings[0].ruleId,
    "PERF-001"
  );

  assert.equal(
    document.issues[0].ruleId,
    "PERF-001"
  );

  assert.equal(
    document.performanceAnalysis.files[0]
      .findings[0].ruleId,
    "PERF-001"
  );

  assert.equal(
    document.analysisStats.performanceScoredFileCount,
    1
  );

  assert.equal(
    document.performanceAnalysis.metrics.aiRequests,
    0
  );
});

/* ========================================
   Test 23: Invalid Score Method
   ======================================== */

test("CodeReview rejects invalid performance score methods", () => {
  const review = new CodeReview({
    user: new mongoose.Types.ObjectId(),
    repository: new mongoose.Types.ObjectId(),

    performanceScore: 80,
    performanceScoreMethod: "invalid-method",
  });

  const error = review.validateSync();

  assert.ok(error);
  assert.ok(error.errors.performanceScoreMethod);
});

/* ========================================
   Test 24: Backward Compatibility
   ======================================== */

test("CodeReview supports older reports without performance analysis", () => {
  const review = new CodeReview({
    user: new mongoose.Types.ObjectId(),
    repository: new mongoose.Types.ObjectId(),

    overallScore: 81,
    performanceScore: null,
  });

  assert.equal(review.validateSync(), undefined);
  assert.equal(review.performanceScore, null);
  assert.equal(review.performanceAnalysis, null);
});

/* ========================================
   End of Performance Engine Tests
   ======================================== */
