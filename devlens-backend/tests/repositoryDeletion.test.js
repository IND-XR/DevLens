
import assert from "node:assert/strict";
import test from "node:test";

import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";
import AIBatchCache from "../models/AIBatchCache.js";
import AnalysisLock from "../models/AnalysisLock.js";

import repositoriesRouter from "../routes/repositories.js";

import { errorMiddleware } from "../middleware/errorMiddleware.js";

import {
  withRepositoryDeletionLock,
} from "../services/analysisService.js";


/* ========================================
   Mock Distributed Lock Database
   ======================================== */

test.beforeEach((t) => {
  const locks = new Map();

  /* Mock MongoDB model initialization */

  t.mock.method(
    AnalysisLock,
    "init",
    async () => AnalysisLock
  );

  /* Mock atomic lock acquisition */

  t.mock.method(
    AnalysisLock,
    "findOneAndUpdate",
    async (filter, update, options) => {
      const key = filter.key;

      const existing = locks.get(key);

      const now =
        filter.expiresAt?.$lte ??
        new Date();

      if (
        existing &&
        existing.expiresAt.getTime() >
          new Date(now).getTime()
      ) {
        if (options?.upsert) {
          const error = new Error(
            "Duplicate lock key"
          );

          error.code = 11000;

          throw error;
        }

        return null;
      }

      const lock = {
        key,
        ...update.$setOnInsert,
        ...update.$set,
      };

      locks.set(key, lock);

      return { ...lock };
    }
  );

  /* Mock lock release */

  t.mock.method(
    AnalysisLock,
    "deleteOne",
    async (filter) => {
      const existing = locks.get(
        filter.key
      );

      if (
        !existing ||
        existing.ownerToken !==
          filter.ownerToken
      ) {
        return {
          acknowledged: true,
          deletedCount: 0,
        };
      }

      locks.delete(filter.key);

      return {
        acknowledged: true,
        deletedCount: 1,
      };
    }
  );

  /* Mock lock renewal */

  t.mock.method(
    AnalysisLock,
    "updateOne",
    async (filter, update) => {
      const existing = locks.get(
        filter.key
      );

      const now =
        filter.expiresAt?.$gt ??
        new Date();

      if (
        !existing ||
        existing.ownerToken !==
          filter.ownerToken ||
        existing.expiresAt.getTime() <=
          new Date(now).getTime()
      ) {
        return {
          acknowledged: true,
          matchedCount: 0,
          modifiedCount: 0,
        };
      }

      locks.set(filter.key, {
        ...existing,
        ...update.$set,
      });

      return {
        acknowledged: true,
        matchedCount: 1,
        modifiedCount: 1,
      };
    }
  );

  /* Mock active lock lookup */

  t.mock.method(
    AnalysisLock,
    "exists",
    async (filter) => {
      const existing = locks.get(
        filter.key
      );

      const now =
        filter.expiresAt?.$gt ??
        new Date();

      if (
        !existing ||
        existing.expiresAt.getTime() <=
          new Date(now).getTime()
      ) {
        return null;
      }

      return {
        _id: filter.key,
      };
    }
  );
});


/* ========================================
   Test Configuration
   ======================================== */

const TEST_SECRET =
  "devlens-repository-deletion-test-secret";

const USER_ID =
  new mongoose.Types.ObjectId();

const OTHER_USER_ID =
  new mongoose.Types.ObjectId();

const REPOSITORY_ID =
  new mongoose.Types.ObjectId();

const GITHUB_URL =
  "https://github.com/test-owner/test-repository";

/* ========================================
   Test Authentication
   ======================================== */

function configureAuthentication(t) {
  const previousSecret = process.env.JWT_SECRET;

  process.env.JWT_SECRET = TEST_SECRET;

  t.after(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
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
   Test API Server
   ======================================== */

async function createTestApi(t) {
  const token = configureAuthentication(t);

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
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  });

  const address = server.address();

  const baseUrl =
    `http://127.0.0.1:${address.port}`;

  return {
    async deleteRepository(
      id = REPOSITORY_ID,
      authenticated = true
    ) {
      const headers = {};

      if (authenticated) {
        headers.Authorization =
          `Bearer ${token}`;
      }

      return fetch(
        `${baseUrl}/api/repositories/${id}`,
        {
          method: "DELETE",
          headers,
        }
      );
    },
  };
}

/* ========================================
   Mock Database
   ======================================== */

function createMockDatabase(
  t,
  {
    repositoryExists = true,
    owner = USER_ID,
    failReviewCleanup = false,
    failCacheCleanup = false,
    failRepositoryDeletion = false,
  } = {}
) {
  const calls = [];

  let exists = repositoryExists;

  const repository = {
    _id: REPOSITORY_ID,
    user: owner,
    githubUrl: GITHUB_URL,
    repoName: "test-repository",
    owner: "test-owner",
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
        exists &&
        String(filter._id) ===
          String(REPOSITORY_ID) &&
        String(filter.user) ===
          String(owner);

      return {
        lean: async () =>
          matches ? repository : null,
      };
    }
  );

  t.mock.method(
    CodeReview,
    "deleteMany",
    async (filter) => {
      calls.push({
        operation: "deleteReviews",
        filter,
      });

      if (failReviewCleanup) {
        throw new Error(
          "Simulated review cleanup failure"
        );
      }

      return {
        acknowledged: true,
        deletedCount: 3,
      };
    }
  );

  t.mock.method(
    AIBatchCache,
    "deleteMany",
    async (filter) => {
      calls.push({
        operation: "deleteCache",
        filter,
      });

      if (failCacheCleanup) {
        throw new Error(
          "Simulated cache cleanup failure"
        );
      }

      return {
        acknowledged: true,
        deletedCount: 5,
      };
    }
  );

  t.mock.method(
    Repository,
    "deleteOne",
    async (filter) => {
      calls.push({
        operation: "deleteRepository",
        filter,
      });

      if (failRepositoryDeletion) {
        return {
          acknowledged: true,
          deletedCount: 0,
        };
      }

      exists = false;

      return {
        acknowledged: true,
        deletedCount: 1,
      };
    }
  );

  return {
    calls,

    exists() {
      return exists;
    },

    getDeletionCalls() {
      return calls.filter(
        (call) =>
          call.operation !== "findRepository"
      );
    },
  };
}

/* ========================================
   Test 1: Authentication Required
   ======================================== */

test(
  "repository deletion requires authentication",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository(
        REPOSITORY_ID,
        false
      );

    assert.equal(response.status, 401);

    assert.equal(database.calls.length, 0);
  }
);

/* ========================================
   Test 2: Invalid Repository ID
   ======================================== */

test(
  "repository deletion rejects invalid IDs",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository("invalid-id");

    assert.equal(response.status, 400);

    const body = await response.json();

    assert.equal(
      body.code,
      "INVALID_IDENTIFIER"
    );

    assert.equal(database.calls.length, 0);
  }
);

/* ========================================
   Test 3: Repository Not Found
   ======================================== */

test(
  "repository deletion returns 404 for missing repositories",
  async (t) => {
    const database = createMockDatabase(t, {
      repositoryExists: false,
    });

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 404);

    assert.equal(
      database.getDeletionCalls().length,
      0
    );
  }
);

/* ========================================
   Test 4: Ownership Protection
   ======================================== */

test(
  "repository deletion rejects another user's repository",
  async (t) => {
    const database = createMockDatabase(t, {
      owner: OTHER_USER_ID,
    });

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 404);

    assert.equal(
      database.getDeletionCalls().length,
      0
    );

    assert.equal(database.exists(), true);
  }
);

/* ========================================
   Test 5: Successful Deletion
   ======================================== */

test(
  "repository deletion removes reports cache and repository",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 204);

    assert.equal(await response.text(), "");

    assert.equal(database.exists(), false);

    assert.deepEqual(
      database
        .getDeletionCalls()
        .map((call) => call.operation),

      [
        "deleteReviews",
        "deleteCache",
        "deleteRepository",
      ]
    );
  }
);

/* ========================================
   Test 6: Report Ownership Filter
   ======================================== */

test(
  "repository deletion scopes report cleanup to current user",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 204);

    const cleanup = database.calls.find(
      (call) =>
        call.operation === "deleteReviews"
    );

    assert.deepEqual(cleanup.filter, {
      repository: REPOSITORY_ID,
      user: USER_ID,
    });
  }
);

/* ========================================
   Test 7: AI Cache Ownership Filter
   ======================================== */

test(
  "repository deletion uses correct AI cache ownership field",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 204);

    const cleanup = database.calls.find(
      (call) =>
        call.operation === "deleteCache"
    );

    assert.deepEqual(cleanup.filter, {
      user: USER_ID,
      repositoryUrl: GITHUB_URL,
    });

    assert.equal(
      Object.hasOwn(cleanup.filter, "userId"),
      false
    );
  }
);

/* ========================================
   Test 8: Repository Deletion Filter
   ======================================== */

test(
  "repository deletion preserves user ownership in final delete",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 204);

    const deletion = database.calls.find(
      (call) =>
        call.operation === "deleteRepository"
    );

    assert.deepEqual(deletion.filter, {
      _id: REPOSITORY_ID,
      user: USER_ID,
    });
  }
);

/* ========================================
   Test 9: Duplicate Deletion Protection
   ======================================== */

test(
  "repository deletion rejects concurrent deletion",
  async (t) => {
    const database = createMockDatabase(t);

    const api = await createTestApi(t);

    await withRepositoryDeletionLock(
      GITHUB_URL,
      USER_ID,
      async () => {
        const response =
          await api.deleteRepository();

        assert.equal(response.status, 409);

        assert.equal(
          database.getDeletionCalls().length,
          0
        );
      }
    );
  }
);

/* ========================================
   Test 10: Report Cleanup Failure
   ======================================== */

test(
  "repository remains when report cleanup fails",
  async (t) => {
    const database = createMockDatabase(t, {
      failReviewCleanup: true,
    });

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 500);

    assert.equal(database.exists(), true);

    assert.deepEqual(
      database
        .getDeletionCalls()
        .map((call) => call.operation),

      ["deleteReviews"]
    );
  }
);

/* ========================================
   Test 11: Cache Cleanup Failure
   ======================================== */

test(
  "repository remains when cache cleanup fails",
  async (t) => {
    const database = createMockDatabase(t, {
      failCacheCleanup: true,
    });

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 500);

    assert.equal(database.exists(), true);

    assert.deepEqual(
      database
        .getDeletionCalls()
        .map((call) => call.operation),

      ["deleteReviews", "deleteCache"]
    );
  }
);

/* ========================================
   Test 12: Final Deletion Failure
   ======================================== */

test(
  "repository deletion reports conflict when no document is deleted",
  async (t) => {
    const database = createMockDatabase(t, {
      failRepositoryDeletion: true,
    });

    const api = await createTestApi(t);

    const response =
      await api.deleteRepository();

    assert.equal(response.status, 409);

    assert.equal(database.exists(), true);
  }
);

/* ========================================
   Test 13: Lock Release After Failure
   ======================================== */

test(
  "repository deletion lock is released after failure",
  async () => {
    await assert.rejects(
      withRepositoryDeletionLock(
        GITHUB_URL,
        USER_ID,
        async () => {
          throw new Error(
            "Simulated operation failure"
          );
        }
      ),
      /Simulated operation failure/
    );

    const result =
      await withRepositoryDeletionLock(
        GITHUB_URL,
        USER_ID,
        async () => "success"
      );

    assert.equal(result, "success");
  }
);

/* ========================================
   Test 14: Lock User Isolation
   ======================================== */

test(
  "repository deletion locks are isolated by user",
  async () => {
    await withRepositoryDeletionLock(
      GITHUB_URL,
      USER_ID,
      async () => {
        const result =
          await withRepositoryDeletionLock(
            GITHUB_URL,
            OTHER_USER_ID,
            async () => "allowed"
          );

        assert.equal(result, "allowed");
      }
    );
  }
);

/* ========================================
   Test 15: Canonical URL Protection
   ======================================== */

test(
  "repository deletion lock normalizes GitHub URL casing",
  async () => {
    await withRepositoryDeletionLock(
      GITHUB_URL,
      USER_ID,
      async () => {
        await assert.rejects(
          withRepositoryDeletionLock(
            "https://github.com/Test-Owner/Test-Repository",
            USER_ID,
            async () => {
              assert.fail(
                "Duplicate deletion must be blocked"
              );
            }
          ),
          (error) =>
            (error.statusCode ?? error.status) === 409
        );
      }
    );
  }
);