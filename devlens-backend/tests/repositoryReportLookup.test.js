
import assert from "node:assert/strict";
import test from "node:test";

import {
  findReviewByReviewOrRepositoryId,
  getDashboardOverview,
} from "../routes/repositories.js";

/* ========================================
   Test Utilities
   ======================================== */

function createQuery(
  value,
  recordSort,
  userId = "user-1"
) {
  return {
    populate(options) {
      assert.deepEqual(options, {
        path: "repository",
        match: {
          user: userId,
        },
      });

      return Promise.resolve(value);
    },

    sort(sort) {
      recordSort(sort);
      return this;
    },
  };
}

function createDashboardModels({
  userId = "user-7",
  metrics = null,
  recentReviews = [],
  repositoryCount = 0,
  severities = [],
  categories = [],
  scoreHistory = [],
} = {}) {
  const recorded = {
    pipeline: null,
    repositoryCountQuery: null,
  };

  const ReviewModel = {
    aggregate(value) {
      recorded.pipeline = value;

      return Promise.resolve([
        {
          metrics: metrics ? [metrics] : [],
          severities,
          categories,
          scoreHistory,
        },
      ]);
    },

    find(query) {
      assert.deepEqual(query, {
        user: userId,
      });

      return {
        sort(value) {
          assert.deepEqual(value, {
            createdAt: -1,
          });

          return this;
        },

        limit(value) {
          assert.equal(value, 6);
          return this;
        },

        select(value) {
          assert.match(value, /issues\.severity/);
          assert.match(value, /\bstatus\b/);
          assert.match(value, /\banalysisMethod\b/);
          assert.match(value, /\baiAnalysisStatus\b/);

          return this;
        },

        populate(path, selection) {
          assert.equal(path, "repository");

          assert.match(
            selection,
            /owner repoName language/
          );

          return this;
        },

        lean() {
          return Promise.resolve(recentReviews);
        },
      };
    },
  };

  const RepositoryModel = {
    async countDocuments(query) {
      recorded.repositoryCountQuery = query;

      return repositoryCount;
    },
  };

  return {
    ReviewModel,
    RepositoryModel,
    recorded,
  };
}

/* ========================================
   Test 1: Repository ID Lookup
   ======================================== */

test(
  "report lookup resolves a repository ID to its latest user's review",
  async () => {
    const repository = {
      _id: "repository-1",
    };

    const latestReview = {
      _id: "review-latest",
      repository,
    };

    const reviewQueries = [];

    let repositoryQuery;
    let sortValue;

    const ReviewModel = {
      findOne(query) {
        reviewQueries.push(query);

        return createQuery(
          reviewQueries.length === 1
            ? null
            : latestReview,

          (value) => {
            sortValue = value;
          }
        );
      },
    };

    const RepositoryModel = {
      async findOne(query) {
        repositoryQuery = query;
        return repository;
      },
    };

    const review =
      await findReviewByReviewOrRepositoryId(
        repository._id,
        "user-1",
        {
          ReviewModel,
          RepositoryModel,
        }
      );

    assert.equal(review, latestReview);

    assert.deepEqual(repositoryQuery, {
      _id: repository._id,
      user: "user-1",
    });

    assert.deepEqual(reviewQueries, [
      {
        _id: repository._id,
        user: "user-1",
      },

      {
        repository: repository._id,
        user: "user-1",
      },
    ]);

    assert.deepEqual(sortValue, {
      createdAt: -1,
    });
  }
);

/* ========================================
   Test 2: Direct Review Lookup
   ======================================== */

test(
  "report lookup keeps direct review IDs working",
  async () => {
    const directReview = {
      _id: "review-1",
    };

    let repositoryLookedUp = false;

    const ReviewModel = {
      findOne(query) {
        assert.deepEqual(query, {
          _id: "review-1",
          user: "user-1",
        });

        return createQuery(
          directReview,
          () => {
            assert.fail(
              "Direct review lookups should not be sorted"
            );
          }
        );
      },
    };

    const RepositoryModel = {
      async findOne() {
        repositoryLookedUp = true;
        return null;
      },
    };

    const review =
      await findReviewByReviewOrRepositoryId(
        directReview._id,
        "user-1",
        {
          ReviewModel,
          RepositoryModel,
        }
      );

    assert.equal(review, directReview);

    assert.equal(
      repositoryLookedUp,
      false
    );
  }
);

/* ========================================
   Test 3: Missing Repository or Review
   ======================================== */

test(
  "report lookup returns null when neither a review nor owned repository exists",
  async () => {
    const ReviewModel = {
      findOne() {
        return createQuery(
          null,
          () => {}
        );
      },
    };

    const RepositoryModel = {
      async findOne(query) {
        assert.deepEqual(query, {
          _id: "unknown-id",
          user: "user-1",
        });

        return null;
      },
    };

    const review =
      await findReviewByReviewOrRepositoryId(
        "unknown-id",
        "user-1",
        {
          ReviewModel,
          RepositoryModel,
        }
      );

    assert.equal(review, null);
  }
);

/* ========================================
   Test 4: Dashboard Statistics
   ======================================== */

test(
  "dashboard overview scopes aggregate data to the current user and summarizes reviews",
  async () => {
    const models = createDashboardModels({
      repositoryCount: 4,

      metrics: {
        reviewCount: 2,
        averageScore: 81.5,

        scoredReviewCount: 2,
        completedReviewCount: 2,
        partialReviewCount: 0,
        staticOnlyReviewCount: 0,

        totalIssues: 3,
        analyzedFiles: 12,
        skippedFiles: 7,
      },

      recentReviews: [
        {
          _id: "review-2",

          overallScore: 82,

          status: "completed",

          analysisMethod:
            "static-and-ai-assisted",

          aiAnalysisStatus: "completed",

          issues: [
            { severity: "HIGH" },
            { severity: "LOW" },
          ],

          repository: {
            owner: "owner",
            repoName: "repo",
          },
        },
      ],

      severities: [
        { _id: "HIGH", count: 2 },
        { _id: "LOW", count: 1 },
      ],

      categories: [
        { _id: "security", count: 3 },
      ],

      scoreHistory: [
        {
          _id: "review-1",
          score: 81,
          createdAt: new Date(),
        },
      ],
    });

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    assert.deepEqual(
      models.recorded.pipeline[0],
      {
        $match: {
          user: "user-7",
        },
      }
    );

    assert.deepEqual(
      models.recorded.repositoryCountQuery,
      {
        user: "user-7",
      }
    );

    assert.deepEqual(overview.stats, {
      repositoryCount: 4,
      reviewCount: 2,
      averageScore: 82,

      scoredReviewCount: 2,
      completedReviewCount: 2,
      partialReviewCount: 0,
      staticOnlyReviewCount: 0,

      totalIssues: 3,
      analyzedFiles: 12,
      skippedFiles: 7,
    });

    assert.equal(
      overview.recentReviews[0].issueCount,
      2
    );

    assert.equal(
      "issues" in overview.recentReviews[0],
      false
    );

    assert.equal(
      overview.recentReviews[0].status,
      "completed"
    );

    assert.equal(
      overview.recentReviews[0].analysisMethod,
      "static-and-ai-assisted"
    );

    assert.equal(
      overview.severities.length,
      2
    );

    assert.equal(
      overview.categories[0]._id,
      "security"
    );

    assert.equal(
      overview.scoreHistory.length,
      1
    );
  }
);

/* ========================================
   Test 5: Empty Dashboard
   ======================================== */

test(
  "dashboard returns null average score when no reviews exist",
  async () => {
    const models = createDashboardModels();

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    assert.deepEqual(overview.stats, {
      repositoryCount: 0,
      reviewCount: 0,
      averageScore: null,

      scoredReviewCount: 0,
      completedReviewCount: 0,
      partialReviewCount: 0,
      staticOnlyReviewCount: 0,

      totalIssues: 0,
      analyzedFiles: 0,
      skippedFiles: 0,
    });

    assert.deepEqual(
      overview.recentReviews,
      []
    );

    assert.deepEqual(
      overview.scoreHistory,
      []
    );
  }
);

/* ========================================
   Test 6: Static-Only Analysis
   ======================================== */

test(
  "dashboard preserves static-only reports without assigning an AI score",
  async () => {
    const models = createDashboardModels({
      repositoryCount: 1,

      metrics: {
        reviewCount: 1,
        averageScore: null,

        scoredReviewCount: 0,
        completedReviewCount: 0,
        partialReviewCount: 1,
        staticOnlyReviewCount: 1,

        totalIssues: 0,
        analyzedFiles: 8,
        skippedFiles: 2,
      },

      recentReviews: [
        {
          _id: "static-review",

          overallScore: null,

          status: "partial",

          analysisMethod: "static-only",

          aiAnalysisStatus: "failed",

          issues: [],

          analysisStats: {
            aiCoveragePercentage: 0,
            aiCompletedBatchCount: 0,
          },
        },
      ],
    });

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    assert.equal(
      overview.stats.averageScore,
      null
    );

    assert.equal(
      overview.stats.scoredReviewCount,
      0
    );

    assert.equal(
      overview.stats.staticOnlyReviewCount,
      1
    );

    assert.equal(
      overview.recentReviews[0].overallScore,
      null
    );

    assert.equal(
      overview.recentReviews[0].analysisMethod,
      "static-only"
    );

    assert.equal(
      overview.recentReviews[0].status,
      "partial"
    );

    assert.equal(
      overview.recentReviews[0].aiAnalysisStatus,
      "failed"
    );

    assert.deepEqual(
      overview.scoreHistory,
      []
    );
  }
);

/* ========================================
   Test 7: Mixed Analysis Reports
   ======================================== */

test(
  "dashboard preserves partial AI scores and excludes static-only scores from recent reviews",
  async () => {
    const models = createDashboardModels({
      repositoryCount: 3,

      metrics: {
        reviewCount: 3,
        averageScore: 80,

        scoredReviewCount: 2,
        completedReviewCount: 1,
        partialReviewCount: 2,
        staticOnlyReviewCount: 1,

        totalIssues: 4,
        analyzedFiles: 20,
        skippedFiles: 5,
      },

      recentReviews: [
        {
          _id: "completed-review",

          overallScore: 85,

          status: "completed",

          analysisMethod:
            "static-and-ai-assisted",

          aiAnalysisStatus: "completed",

          issues: [
            { severity: "LOW" },
          ],
        },

        {
          _id: "partial-review",

          overallScore: 75,

          status: "partial",

          analysisMethod:
            "static-and-ai-assisted",

          aiAnalysisStatus: "partial",

          analysisStats: {
            aiCoveragePercentage: 40,
          },

          issues: [
            { severity: "HIGH" },
            { severity: "MEDIUM" },
            { severity: "LOW" },
          ],
        },

        {
          _id: "static-review",

          overallScore: 0,

          status: "partial",

          analysisMethod: "static-only",

          aiAnalysisStatus: "failed",

          issues: [],
        },
      ],

      scoreHistory: [
        {
          _id: "completed-review",
          score: 85,
        },

        {
          _id: "partial-review",
          score: 75,
        },
      ],
    });

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    assert.equal(
      overview.stats.averageScore,
      80
    );

    assert.equal(
      overview.stats.scoredReviewCount,
      2
    );

    assert.equal(
      overview.stats.completedReviewCount,
      1
    );

    assert.equal(
      overview.stats.partialReviewCount,
      2
    );

    assert.equal(
      overview.stats.staticOnlyReviewCount,
      1
    );

    assert.equal(
      overview.recentReviews[0].overallScore,
      85
    );

    assert.equal(
      overview.recentReviews[1].overallScore,
      75
    );

    assert.equal(
      overview.recentReviews[1].status,
      "partial"
    );

    assert.equal(
      overview.recentReviews[1]
        .analysisStats.aiCoveragePercentage,
      40
    );

    assert.equal(
      overview.recentReviews[2].overallScore,
      null
    );

    assert.equal(
      overview.scoreHistory.length,
      2
    );
  }
);

/* ========================================
   Test 8: Actual Zero Score
   ======================================== */

test(
  "dashboard distinguishes a valid zero AI score from an unavailable score",
  async () => {
    const models = createDashboardModels({
      repositoryCount: 1,

      metrics: {
        reviewCount: 1,
        averageScore: 0,

        scoredReviewCount: 1,
        completedReviewCount: 1,
        partialReviewCount: 0,
        staticOnlyReviewCount: 0,
      },

      recentReviews: [
        {
          _id: "zero-score-review",

          overallScore: 0,

          status: "completed",

          analysisMethod:
            "static-and-ai-assisted",

          issues: [],
        },
      ],
    });

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    assert.equal(
      overview.stats.averageScore,
      0
    );

    assert.equal(
      overview.stats.scoredReviewCount,
      1
    );

    assert.equal(
      overview.recentReviews[0].overallScore,
      0
    );
  }
);

/* ========================================
   Test 9: Invalid and Failed Scores
   ======================================== */

test(
  "dashboard converts invalid and failed review scores to null",
  async () => {
    const models = createDashboardModels({
      recentReviews: [
        {
          _id: "negative-score",
          overallScore: -10,
          status: "completed",
        },

        {
          _id: "oversized-score",
          overallScore: 150,
          status: "completed",
        },

        {
          _id: "string-score",
          overallScore: "85",
          status: "completed",
        },

        {
          _id: "missing-score",
          status: "partial",
        },

        {
          _id: "failed-review",
          overallScore: 80,
          status: "failed",
        },
      ],
    });

    const overview =
      await getDashboardOverview(
        "user-7",
        models
      );

    for (const review of overview.recentReviews) {
      assert.equal(
        review.overallScore,
        null
      );
    }
  }
);

/* ========================================
   Test 10: Score History Query Protection
   ======================================== */

test(
  "dashboard aggregation filters invalid and static-only score history entries",
  async () => {
    const models = createDashboardModels();

    await getDashboardOverview(
      "user-7",
      models
    );

    const facet =
      models.recorded.pipeline[1].$facet;

    const historyFilter =
      facet.scoreHistory[0].$match;

    assert.deepEqual(
      historyFilter.overallScore,
      {
        $type: "number",
        $gte: 0,
        $lte: 100,
      }
    );

    assert.deepEqual(
      historyFilter.analysisMethod,
      {
        $ne: "static-only",
      }
    );

    assert.deepEqual(
      historyFilter.status,
      {
        $ne: "failed",
      }
    );

    const averageConditions =
      facet.metrics[0].$group
        .averageScore.$avg.$cond;

    assert.equal(
      averageConditions[1],
      "$overallScore"
    );

    assert.equal(
      averageConditions[2],
      null
    );

    assert.ok(
      averageConditions[0].$and.some(
        (condition) =>
          JSON.stringify(condition) ===
          JSON.stringify({
            $ne: [
              "$analysisMethod",
              "static-only",
            ],
          })
      )
    );
  }
);

/* ========================================
   Test 11: Repository Ownership Protection
   ======================================== */

test(
  "report lookup applies repository ownership filter",
  async () => {
    const userId = "user-2";

    const directReview = {
      _id: "review-2",
      user: userId,
      repository: {
        _id: "repository-2",
        user: userId,
      },
    };

    const ReviewModel = {
      findOne(query) {
        assert.deepEqual(query, {
          _id: "review-2",
          user: userId,
        });

        return createQuery(
          directReview,
          () => {},
          userId
        );
      },
    };

    const RepositoryModel = {
      async findOne() {
        assert.fail(
          "Direct review should not require fallback lookup"
        );
      },
    };

    const review =
      await findReviewByReviewOrRepositoryId(
        "review-2",
        userId,
        {
          ReviewModel,
          RepositoryModel,
        }
      );

    assert.equal(review, directReview);
  }
);


/* ========================================
   Test 12: Unauthorized Repository Lookup
   ======================================== */

test(
  "report lookup does not retrieve another user's repository",
  async () => {
    const userId = "user-1";

    let reviewQueryCount = 0;

    const ReviewModel = {
      findOne(query) {
        reviewQueryCount++;

        assert.deepEqual(query, {
          _id: "foreign-repository",
          user: userId,
        });

        return createQuery(
          null,
          () => {},
          userId
        );
      },
    };

    const RepositoryModel = {
      async findOne(query) {
        assert.deepEqual(query, {
          _id: "foreign-repository",
          user: userId,
        });

        return null;
      },
    };

    const review =
      await findReviewByReviewOrRepositoryId(
        "foreign-repository",
        userId,
        {
          ReviewModel,
          RepositoryModel,
        }
      );

    assert.equal(review, null);

    assert.equal(reviewQueryCount, 1);
  }
);