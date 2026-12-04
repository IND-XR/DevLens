import assert from "node:assert/strict";
import test from "node:test";

import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";

import repositoriesRouter from "../routes/repositories.js";

import {
  buildSourceTree,
} from "../routes/sourceExplorer.js";

import {
  errorMiddleware,
} from "../middleware/errorMiddleware.js";

/* ========================================
   Test Configuration
   ======================================== */

const TEST_SECRET =
  "devlens-source-explorer-test-secret";

const USER_ID =
  new mongoose.Types.ObjectId();

const OTHER_USER_ID =
  new mongoose.Types.ObjectId();

const REPOSITORY_ID =
  new mongoose.Types.ObjectId();

const REVIEW_ID =
  new mongoose.Types.ObjectId();

const UNKNOWN_ID =
  new mongoose.Types.ObjectId();

const COMMIT_REFERENCE =
  "a".repeat(40);

/* ========================================
   Sample Source Files
   ======================================== */

const SOURCE_FILES = [
  {
    path: "src/server.js",

    name: "server.js",

    extension: ".js",

    language: "JavaScript",

    role: "entry-point",

    size: 450,

    lineCount: 40,

    content:
      'import express from "express";\n' +
      "const app = express();\n" +
      "app.listen(5000);",

    description:
      "Application entry point",

    purpose:
      "Starts the Express server",

    responsibilities: [
      "Initialize application",
      "Start HTTP server",
    ],

    imports: ["express"],

    exports: [],

    functions: [
      {
        name: "startServer",
        startLine: 10,
        endLine: 20,
        description:
          "Starts the HTTP server",
      },
    ],

    classes: [],

    explanation: {
      beginner:
        "This file starts the backend server.",

      intermediate:
        "Express initializes the HTTP server.",

      advanced:
        "The entry point configures the application lifecycle.",
    },

    concepts: [
      "HTTP Server",
      "Express",
    ],

    dependencies: ["express"],

    analysisMethod: "heuristic-static",

    analysisStatus: "completed",

    limitations: [
      "Static analysis only",
    ],

    metrics: {
      codeLines: 30,
    },
  },

  {
    path: "src/routes/users.js",

    name: "users.js",

    extension: ".js",

    language: "JavaScript",

    role: "route",

    size: 650,

    lineCount: 60,

    content:
      "export function getUsers() {\n" +
      "  return [];\n" +
      "}",

    description:
      "User management routes",

    functions: [
      {
        name: "getUsers",
        startLine: 1,
        endLine: 3,
      },
    ],

    classes: [],

    analysisStatus: "completed",
  },

  {
    path: "src/models/user.py",

    name: "user.py",

    extension: ".py",

    language: "Python",

    role: "model",

    size: 300,

    lineCount: 50,

    content:
      "class User:\n" +
      "    pass",

    functions: [],

    classes: [
      {
        name: "User",
        startLine: 1,
        endLine: 2,
      },
    ],

    analysisStatus: "completed",
  },

  {
    path: "index.html",

    name: "index.html",

    extension: ".html",

    language: "HTML",

    role: "source",

    size: 150,

    lineCount: 10,

    content:
      "<html><body>DevLens</body></html>",

    functions: [],

    classes: [],

    analysisStatus: "completed",
  },
];

/* ========================================
   Authentication Setup
   ======================================== */

function configureAuthentication(t) {
  const previousSecret =
    process.env.JWT_SECRET;

  process.env.JWT_SECRET =
    TEST_SECRET;

  t.after(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET =
        previousSecret;
    }
  });

  t.mock.method(
    User,
    "findById",
    () => ({
      select: async () => ({
        _id: USER_ID,

        name: "Test User",

        email: "test@example.com",

        tokenVersion: 0,
      }),
    })
  );

  return jwt.sign(
    {
      userId: String(USER_ID),

      tokenVersion: 0,
    },

    TEST_SECRET,

    {
      algorithm: "HS256",

      expiresIn: "1h",
    }
  );
}

/* ========================================
   Mock Query Builder
   ======================================== */

function createQuery(value, calls) {
  const query = {
    select(projection) {
      calls.push({
        operation: "select",
        projection,
      });

      return query;
    },

    sort(sortOptions) {
      calls.push({
        operation: "sort",
        sortOptions,
      });

      return query;
    },

    async lean() {
      return value;
    },
  };

  return query;
}

/* ========================================
   Mock Database
   ======================================== */

function createMockDatabase(
  t,
  {
    repositoryExists = true,

    reviewExists = true,

    repositoryOwner = USER_ID,

    reviewOwner = USER_ID,

    sourceFiles = SOURCE_FILES,

    failDatabase = false,
  } = {}
) {
  const calls = [];

  const repository = {
    _id: REPOSITORY_ID,

    user: repositoryOwner,

    githubUrl:
      "https://github.com/test-owner/test-repository",

    repoName: "test-repository",
  };

  const review = {
    _id: REVIEW_ID,

    user: reviewOwner,

    repository: REPOSITORY_ID,

    sourceFiles,

    commitReference: COMMIT_REFERENCE,

    status: "completed",

    languageStatistics: [],

    analysisStats: {},
  };

  t.mock.method(
    Repository,

    "findOne",

    (filter) => {
      calls.push({
        operation: "findRepository",
        filter,
      });

      const matches =
        repositoryExists &&
        String(filter._id) ===
          String(REPOSITORY_ID) &&
        String(filter.user) ===
          String(repositoryOwner);

      return createQuery(
        matches ? repository : null,
        calls
      );
    }
  );

  t.mock.method(
    CodeReview,

    "findOne",

    (filter) => {
      calls.push({
        operation: "findReview",
        filter,
      });

      if (failDatabase) {
        throw new Error(
          "Simulated database failure"
        );
      }

      const matchesOwner =
        String(filter.user) ===
        String(reviewOwner);

      const matchesReview =
        filter._id &&
        String(filter._id) ===
          String(REVIEW_ID);

      const matchesRepository =
        filter.repository &&
        String(filter.repository) ===
          String(REPOSITORY_ID);

      const matches =
        reviewExists &&
        matchesOwner &&
        (
          matchesReview ||
          matchesRepository
        );

      return createQuery(
        matches ? review : null,
        calls
      );
    }
  );

  return {
    calls,

    getDatabaseLookups() {
      return calls.filter(
        (call) =>
          call.operation ===
            "findRepository" ||
          call.operation ===
            "findReview"
      );
    },
  };
}

/* ========================================
   Test HTTP Server
   ======================================== */

async function createTestApi(t) {
  const token =
    configureAuthentication(t);

  const app = express();

  app.use(express.json());

  app.use(
    "/api/repositories",
    repositoriesRouter
  );

  app.use(errorMiddleware);

  const server = await new Promise(
    (resolve, reject) => {
      const instance = app.listen(
        0,
        "127.0.0.1",
        () => resolve(instance)
      );

      instance.once("error", reject);
    }
  );

  t.after(async () => {
    await new Promise(
      (resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      }
    );
  });

  const address = server.address();

  const baseUrl =
    `http://127.0.0.1:${address.port}` +
    "/api/repositories";

  return {
    async get(
      path,
      {
        authenticated = true,
      } = {}
    ) {
      const headers = {};

      if (authenticated) {
        headers.Authorization =
          `Bearer ${token}`;
      }

      return fetch(
        `${baseUrl}${path}`,
        {
          method: "GET",
          headers,
        }
      );
    },
  };
}

/* ========================================
   Test 1: Authentication
   ======================================== */

test(
  "source explorer requires authentication",

  async (t) => {
    const database =
      createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`,
      {
        authenticated: false,
      }
    );

    assert.equal(response.status, 401);

    assert.equal(
      database.getDatabaseLookups().length,
      0
    );
  }
);

/* ========================================
   Test 2: Invalid Identifier
   ======================================== */

test(
  "source explorer rejects invalid identifiers",

  async (t) => {
    const database =
      createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      "/invalid-id/files"
    );

    assert.equal(response.status, 400);

    assert.equal(
      database.getDatabaseLookups().length,
      0
    );
  }
);

/* ========================================
   Test 3: Missing Report
   ======================================== */

test(
  "source explorer returns 404 for missing reports",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${UNKNOWN_ID}/files`
    );

    assert.equal(response.status, 404);
  }
);

/* ========================================
   Test 4: Report Ownership
   ======================================== */

test(
  "source explorer rejects another user's report",

  async (t) => {
    createMockDatabase(t, {
      reviewOwner: OTHER_USER_ID,
    });

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 404);
  }
);

/* ========================================
   Test 5: Repository Ownership
   ======================================== */

test(
  "source explorer rejects reports linked to another user's repository",

  async (t) => {
    createMockDatabase(t, {
      repositoryOwner: OTHER_USER_ID,
    });

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 404);
  }
);

/* ========================================
   Test 6: Direct Review Lookup
   ======================================== */

test(
  "source explorer resolves direct review identifiers",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);

    assert.equal(
      body.reviewId,
      String(REVIEW_ID)
    );

    assert.equal(
      body.repositoryId,
      String(REPOSITORY_ID)
    );

    assert.equal(
      body.commitReference,
      COMMIT_REFERENCE
    );
  }
);

/* ========================================
   Test 7: Repository ID Lookup
   ======================================== */

test(
  "source explorer resolves repository identifiers to latest review",

  async (t) => {
    const database =
      createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REPOSITORY_ID}/files`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(
      body.reviewId,
      String(REVIEW_ID)
    );

    const sortCall =
      database.calls.find(
        (call) =>
          call.operation === "sort"
      );

    assert.deepEqual(
      sortCall.sortOptions,
      {
        createdAt: -1,
        _id: -1,
      }
    );
  }
);

/* ========================================
   Test 8: Lightweight File List
   ======================================== */

test(
  "source explorer returns file summaries without source content",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.totalFiles, 4);

    assert.equal(body.filteredFiles, 4);

    assert.equal(body.files.length, 4);

    assert.equal(
      body.scope,
      "analyzed-source-files"
    );

    for (const file of body.files) {
      assert.equal(
        Object.hasOwn(file, "content"),
        false
      );
    }
  }
);

/* ========================================
   Test 9: Search Filter
   ======================================== */

test(
  "source explorer supports case-insensitive file search",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files?search=USERS`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.filteredFiles, 1);

    assert.equal(
      body.files[0].path,
      "src/routes/users.js"
    );
  }
);

/* ========================================
   Test 10: Language Filter
   ======================================== */

test(
  "source explorer filters files by language",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files?language=javascript`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.filteredFiles, 2);

    assert.ok(
      body.files.every(
        (file) =>
          file.language === "JavaScript"
      )
    );
  }
);

/* ========================================
   Test 11: Role Filter
   ======================================== */

test(
  "source explorer filters files by role",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files?role=model`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.filteredFiles, 1);

    assert.equal(
      body.files[0].path,
      "src/models/user.py"
    );
  }
);

/* ========================================
   Test 12: Combined Filters
   ======================================== */

test(
  "source explorer combines search language and role filters",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files` +
      "?search=users" +
      "&language=javascript" +
      "&role=route"
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.filteredFiles, 1);

    assert.equal(
      body.files[0].path,
      "src/routes/users.js"
    );
  }
);

/* ========================================
   Test 13: Empty Search Results
   ======================================== */

test(
  "source explorer returns empty results for unmatched filters",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files?search=missing`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.filteredFiles, 0);

    assert.deepEqual(body.files, []);
  }
);

/* ========================================
   Test 14: Directory Tree
   ======================================== */

test(
  "source explorer returns nested directory tree",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files/tree`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.totalFiles, 4);

    const src = body.tree.find(
      (node) => node.path === "src"
    );

    assert.ok(src);

    assert.equal(src.type, "directory");

    const routes = src.children.find(
      (node) =>
        node.path === "src/routes"
    );

    assert.ok(routes);

    assert.equal(
      routes.children[0].path,
      "src/routes/users.js"
    );

    assert.equal(
      routes.children[0].type,
      "file"
    );
  }
);

/* ========================================
   Test 15: Directory Sorting
   ======================================== */

test(
  "source tree sorts directories before files",

  () => {
    const tree =
      buildSourceTree(SOURCE_FILES);

    assert.equal(tree[0].type, "directory");

    assert.equal(tree[0].name, "src");

    assert.equal(tree[1].type, "file");

    assert.equal(tree[1].name, "index.html");

    assert.deepEqual(
      tree[0].children.map(
        (node) => node.name
      ),

      [
        "models",
        "routes",
        "server.js",
      ]
    );
  }
);

/* ========================================
   Test 16: Empty Directory Tree
   ======================================== */

test(
  "source tree supports empty source lists",

  () => {
    assert.deepEqual(
      buildSourceTree([]),
      []
    );
  }
);

/* ========================================
   Test 17: Individual Source File
   ======================================== */

test(
  "source explorer retrieves exact source file content",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const path =
      encodeURIComponent("src/server.js");

    const response = await api.get(
      `/${REVIEW_ID}/file?path=${path}`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(
      body.file.path,
      "src/server.js"
    );

    assert.equal(
      body.file.content,
      SOURCE_FILES[0].content
    );
  }
);

/* ========================================
   Test 18: Missing File Path
   ======================================== */

test(
  "source explorer requires a file path",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file`
    );

    assert.equal(response.status, 400);
  }
);

/* ========================================
   Test 19: Unknown File
   ======================================== */

test(
  "source explorer returns 404 for unknown files",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file?path=missing.js`
    );

    assert.equal(response.status, 404);
  }
);

/* ========================================
   Test 20: Path Traversal
   ======================================== */

test(
  "source explorer cannot retrieve files outside the stored report",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const path =
      encodeURIComponent("../../.env");

    const response = await api.get(
      `/${REVIEW_ID}/file?path=${path}`
    );

    assert.equal(response.status, 404);
  }
);

/* ========================================
   Test 21: Duplicate Query Parameters
   ======================================== */

test(
  "source explorer rejects duplicate file path parameters",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file` +
      "?path=src/server.js" +
      "&path=index.html"
    );

    assert.equal(response.status, 400);
  }
);

/* ========================================
   Test 22: Oversized Search
   ======================================== */

test(
  "source explorer rejects oversized search parameters",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const search = "a".repeat(257);

    const response = await api.get(
      `/${REVIEW_ID}/files?search=${search}`
    );

    assert.equal(response.status, 400);
  }
);

/* ========================================
   Test 23: File Explanation
   ======================================== */

test(
  "source explorer returns stored explanation levels",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file/explanation` +
      "?path=src/server.js"
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(
      body.path,
      "src/server.js"
    );

    assert.equal(
      body.purpose,
      "Starts the Express server"
    );

    assert.deepEqual(
      body.explanation,
      SOURCE_FILES[0].explanation
    );

    assert.equal(
      body.analysisMethod,
      "heuristic-static"
    );

    assert.deepEqual(
      body.limitations,
      ["Static analysis only"]
    );

    assert.equal(
      Object.hasOwn(body, "content"),
      false
    );
  }
);

/* ========================================
   Test 24: Function Retrieval
   ======================================== */

test(
  "source explorer returns function details",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file/functions` +
      "?path=src/server.js"
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.functionCount, 1);

    assert.equal(body.classCount, 0);

    assert.equal(
      body.functions[0].name,
      "startServer"
    );

    assert.equal(
      body.functions[0].startLine,
      10
    );

    assert.deepEqual(
      body.imports,
      ["express"]
    );
  }
);

/* ========================================
   Test 25: Class Retrieval
   ======================================== */

test(
  "source explorer returns class details",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/file/functions` +
      "?path=src/models/user.py"
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.functionCount, 0);

    assert.equal(body.classCount, 1);

    assert.equal(
      body.classes[0].name,
      "User"
    );
  }
);

/* ========================================
   Test 26: Language Statistics
   ======================================== */

test(
  "source explorer calculates language statistics",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/languages`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.totalFiles, 4);

    assert.equal(body.totalLanguages, 3);

    assert.equal(body.totalLines, 160);

    assert.equal(
      body.primaryLanguage,
      "JavaScript"
    );

    const javascript =
      body.languages.find(
        (item) =>
          item.language === "JavaScript"
      );

    assert.equal(javascript.fileCount, 2);

    assert.equal(javascript.lineCount, 100);

    assert.equal(
      javascript.functionCount,
      2
    );

    assert.equal(
      javascript.percentage,
      62.5
    );

    assert.equal(
      body.percentageBasis,
      "line-count"
    );
  }
);

/* ========================================
   Test 27: Empty Language Statistics
   ======================================== */

test(
  "source explorer handles reports without source files",

  async (t) => {
    createMockDatabase(t, {
      sourceFiles: [],
    });

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/languages`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.totalFiles, 0);

    assert.equal(body.totalLanguages, 0);

    assert.equal(body.totalLines, 0);

    assert.equal(
      body.primaryLanguage,
      null
    );

    assert.deepEqual(
      body.languages,
      []
    );
  }
);

/* ========================================
   Test 28: Database Failure
   ======================================== */

test(
  "source explorer handles database failures safely",

  async (t) => {
    createMockDatabase(t, {
      failDatabase: true,
    });

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 500);

    const body = await response.text();

    assert.equal(
      body.includes(
        "Simulated database failure"
      ),
      false
    );
  }
);

/* ========================================
   Test 29: Cache Protection
   ======================================== */

test(
  "source explorer prevents caching of authenticated responses",

  async (t) => {
    createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REVIEW_ID}/files`
    );

    assert.equal(response.status, 200);

    assert.equal(
      response.headers.get(
        "cache-control"
      ),
      "no-store"
    );
  }
);

/* ========================================
   Test 30: Ownership Query Filters
   ======================================== */

test(
  "source explorer scopes all database lookups to current user",

  async (t) => {
    const database =
      createMockDatabase(t);

    const api =
      await createTestApi(t);

    const response = await api.get(
      `/${REPOSITORY_ID}/files`
    );

    assert.equal(response.status, 200);

    const lookups =
      database.getDatabaseLookups();

    assert.ok(lookups.length >= 3);

    for (const lookup of lookups) {
      assert.equal(
        String(lookup.filter.user),
        String(USER_ID)
      );
    }
  }
);