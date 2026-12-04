import express from "express";
import mongoose from "mongoose";
import sourceExplorerRouter from "./sourceExplorer.js";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";

import { requireAuth } from "../middleware/authMiddleware.js";

import {
  analyzeRepository,
  withRepositoryDeletionLock,
} from "../services/analysisService.js";
import AIBatchCache from "../models/AIBatchCache.js";
import { getAIAvailability } from "../lib/aiProviderManager.js";

const router = express.Router();

const configuredDailyLimit = Number(
  process.env.DAILY_ANALYSIS_LIMIT ?? 3
);

const dailyLimit =
  Number.isSafeInteger(configuredDailyLimit) &&
  configuredDailyLimit > 0
    ? configuredDailyLimit
    : 3;


const analysisLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,

  max: dailyLimit,

  keyGenerator: (req) => {
    return String(req.user._id);
  },

  message: {
  error: `Daily analysis limit reached. You can submit up to ${dailyLimit} analysis requests every 24 hours.`,
  code: "ANALYSIS_LIMIT_REACHED",
},

  standardHeaders: true,
  legacyHeaders: false,
});

const analyzeRequestSchema = z.object({
  githubUrl: z.string().trim().max(2048).url(),
  forceRefresh: z.boolean().optional().default(false),
});

function populateRepository(query, userId) {
  return query.populate({
    path: "repository",
    match: {
      user: userId,
    },
  });
}


export async function findReviewByReviewOrRepositoryId(
  id,
  userId,
  {
    ReviewModel = CodeReview,
    RepositoryModel = Repository,
  } = {}
) {
  const directReview = await populateRepository(
    ReviewModel.findOne({
      _id: id,
      user: userId,
    }),
    userId
  );

  if (directReview) {
    return directReview;
  }

  const repository = await RepositoryModel.findOne({
    _id: id,
    user: userId,
  });

  if (!repository) {
    return null;
  }

  return populateRepository(
    ReviewModel.findOne({
      repository: repository._id,
      user: userId,
    }).sort({
      createdAt: -1,
    }),
    userId
  );
}


export async function getDashboardOverview(
  userId,
  {
    ReviewModel = CodeReview,
    RepositoryModel = Repository,
  } = {}
) {
  const [
    aggregates,
    repositoryCount,
    recentReviews,
  ] = await Promise.all([

    ReviewModel.aggregate([
      {
        $match: {
          user: userId,
        },
      },

      {
        $facet: {

          /* ========================================
             Dashboard Statistics
             ======================================== */

          metrics: [
            {
              $group: {
                _id: null,

                reviewCount: {
                  $sum: 1,
                },

                averageScore: {
                  $avg: {
                    $cond: [
                      {
                        $and: [
                          {
                            $isNumber: "$overallScore",
                          },
                          {
                            $gte: ["$overallScore", 0],
                          },
                          {
                            $lte: ["$overallScore", 100],
                          },
                          {
                            $ne: [
                              "$analysisMethod",
                              "static-only",
                            ],
                          },
                          {
                            $ne: ["$status", "failed"],
                          },
                        ],
                      },

                      "$overallScore",

                      null,
                    ],
                  },
                },

                scoredReviewCount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          {
                            $isNumber: "$overallScore",
                          },
                          {
                            $gte: ["$overallScore", 0],
                          },
                          {
                            $lte: ["$overallScore", 100],
                          },
                          {
                            $ne: [
                              "$analysisMethod",
                              "static-only",
                            ],
                          },
                          {
                            $ne: ["$status", "failed"],
                          },
                        ],
                      },

                      1,

                      0,
                    ],
                  },
                },

                completedReviewCount: {
                  $sum: {
                    $cond: [
                      {
                        $eq: ["$status", "completed"],
                      },
                      1,
                      0,
                    ],
                  },
                },

                partialReviewCount: {
                  $sum: {
                    $cond: [
                      {
                        $eq: ["$status", "partial"],
                      },
                      1,
                      0,
                    ],
                  },
                },

                staticOnlyReviewCount: {
                  $sum: {
                    $cond: [
                      {
                        $eq: [
                          "$analysisMethod",
                          "static-only",
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },

                totalIssues: {
                  $sum: {
                    $size: {
                      $ifNull: ["$issues", []],
                    },
                  },
                },

                analyzedFiles: {
                  $sum: {
                    $ifNull: [
                      "$analysisStats.analyzedFileCount",

                      {
                        $size: {
                          $ifNull: [
                            "$analyzedFiles",
                            [],
                          ],
                        },
                      },
                    ],
                  },
                },

                skippedFiles: {
                  $sum: {
                    $ifNull: [
                      "$analysisStats.skippedFileCount",
                      0,
                    ],
                  },
                },
              },
            },
          ],

          /* ========================================
             Issue Severity Statistics
             ======================================== */

          severities: [
            {
              $unwind: "$issues",
            },

            {
              $group: {
                _id: {
                  $toUpper: {
                    $ifNull: [
                      "$issues.severity",
                      "UNKNOWN",
                    ],
                  },
                },

                count: {
                  $sum: 1,
                },
              },
            },

            {
              $sort: {
                _id: 1,
              },
            },
          ],

          /* ========================================
             Issue Category Statistics
             ======================================== */

          categories: [
            {
              $unwind: "$issues",
            },

            {
              $group: {
                _id: {
                  $toLower: {
                    $ifNull: [
                      "$issues.category",
                      "uncategorized",
                    ],
                  },
                },

                count: {
                  $sum: 1,
                },
              },
            },

            {
              $sort: {
                _id: 1,
              },
            },
          ],

          /* ========================================
             AI Quality Score History
             ======================================== */

          scoreHistory: [
            {
              $match: {
                overallScore: {
                  $type: "number",
                  $gte: 0,
                  $lte: 100,
                },

                analysisMethod: {
                  $ne: "static-only",
                },

                status: {
                  $ne: "failed",
                },
              },
            },

            {
              $sort: {
                createdAt: -1,
              },
            },

            {
              $limit: 8,
            },

            {
              $project: {
                _id: 1,

                repository: 1,

                score: "$overallScore",

                status: 1,

                analysisMethod: 1,

                aiAnalysisStatus: 1,

                aiCoveragePercentage:
                  "$analysisStats.aiCoveragePercentage",

                createdAt: 1,
              },
            },

            {
              $sort: {
                createdAt: 1,
              },
            },
          ],
        },
      },
    ]),

    /* ========================================
       Repository Count
       ======================================== */

    RepositoryModel.countDocuments({
      user: userId,
    }),

    /* ========================================
       Recent Analysis Reports
       ======================================== */

    ReviewModel.find({
      user: userId,
    })

      .sort({
        createdAt: -1,
      })

      .limit(6)

      .select(
        [
          "overallScore",
          "summary",
          "createdAt",
          "repository",
          "analysisStats",
          "issues.severity",
          "status",
          "analysisMethod",
          "aiAnalysisStatus",
          "scoreMethod",
        ].join(" ")
      )

      .populate(
        "repository",
        "owner repoName language"
      )

      .lean(),
  ]);

  /* ========================================
     Normalize Dashboard Statistics
     ======================================== */

  const data = aggregates[0] || {};

  const metrics = data.metrics?.[0] || {};

  const averageScore =
    typeof metrics.averageScore === "number" &&
    Number.isFinite(metrics.averageScore) &&
    metrics.averageScore >= 0 &&
    metrics.averageScore <= 100

      ? Math.round(metrics.averageScore)

      : null;

  /* ========================================
     Dashboard Response
     ======================================== */

  return {
    stats: {
      repositoryCount,

      reviewCount:
        metrics.reviewCount || 0,

      averageScore,

      scoredReviewCount:
        metrics.scoredReviewCount || 0,

      completedReviewCount:
        metrics.completedReviewCount || 0,

      partialReviewCount:
        metrics.partialReviewCount || 0,

      staticOnlyReviewCount:
        metrics.staticOnlyReviewCount || 0,

      totalIssues:
        metrics.totalIssues || 0,

      analyzedFiles:
        metrics.analyzedFiles || 0,

      skippedFiles:
        metrics.skippedFiles || 0,
    },

    severities:
      data.severities || [],

    categories:
      data.categories || [],

    scoreHistory:
      data.scoreHistory || [],

    recentReviews: recentReviews.map(
      ({ issues, ...review }) => {

        const validScore =
          review.analysisMethod !== "static-only" &&
          review.status !== "failed" &&
          typeof review.overallScore === "number" &&
          Number.isFinite(review.overallScore) &&
          review.overallScore >= 0 &&
          review.overallScore <= 100;

        return {
          ...review,

          overallScore: validScore
            ? review.overallScore
            : null,

          issueCount:
            issues?.length || 0,
        };
      }
    ),
  };
}


router.use(requireAuth);
router.use(sourceExplorerRouter);

/* ========================================
   AI Provider Availability
   ======================================== */

router.get("/ai-availability", (req, res, next) => {
  try {
    const availability = getAIAvailability();

    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate"
    );

    return res.status(200).json({
      success: true,
      ...availability,
    });
  } catch (error) {
    next(error);
  }
});


router.get("/dashboard", async (req, res, next) => {
  try {
    res.json(await getDashboardOverview(req.user._id));
  } catch (error) {
    next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const repositories = await Repository
      .find({ user: req.user._id })
      .sort({ updatedAt: -1 });

    res.json({ repositories });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/analyze",
  analysisLimiter,
  async (req, res, next) => {
    try {
      const parsed = analyzeRequestSchema.safeParse(
        req.body
      );

      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid repository analysis request",
          code: "INVALID_ANALYSIS_REQUEST",
        });
      }

      const {
        githubUrl,
        forceRefresh,
      } = parsed.data;

      const result = await analyzeRepository(
        githubUrl,
        req.user._id,
        {
          forceRefresh,
          resume: false,
        }
      );

      return res
        .status(result.cached ? 200 : 201)
        .json(result);

    } catch (error) {
      return next(error);
    }
  }
);

/* ========================================
   Resume Repository Analysis
   ======================================== */

router.post(
  "/:id/resume",
  analysisLimiter,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const userId = req.user._id;

      // Validate analysis ID
      if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
          error: "Invalid analysis ID",
        });
      }

      // Find analysis owned by current user
      const review = await CodeReview.findOne({
        _id: id,
        user: userId,
      });

      if (!review) {
        return res.status(404).json({
          error: "Analysis not found",
        });
      }

      // Verify repository ownership
      const repository = await Repository.findOne({
        _id: review.repository,
        user: userId,
      });

      if (!repository) {
        return res.status(404).json({
          error: "Repository not found",
        });
      }

      // Prevent unnecessary completed analysis
      if (review.aiAnalysisStatus === "completed") {
        return res.status(200).json({
          message: "AI analysis is already complete",
          repository,
          review,
          cached: true,
          resumed: false,
        });
      }

      // Resume pending AI batches
      const result = await analyzeRepository(
        repository.githubUrl,
        userId,
        {
          resume: true,
          forceRefresh: false,
        }
      );

      const previousCompleted =
        review.analysisStats?.aiCompletedBatchCount ?? 0;

      const currentCompleted =
        result.review.analysisStats?.aiCompletedBatchCount ?? 0;

      const totalBatches =
        result.review.analysisStats?.aiTotalBatchCount ?? 0;

      const sameCommit =
        review.commitReference ===
        result.review.commitReference;

      const sameProfile =
        review.analysisProfile ===
        result.review.analysisProfile;

      const comparable = sameCommit && sameProfile;

      const progress = {
        previousCompletedBatches: previousCompleted,

        completedBatches: currentCompleted,

        cachedBatches:
          result.review.analysisStats?.aiCachedBatchCount ?? 0,

        freshBatches:
          result.review.analysisStats?.aiFreshBatchCount ?? 0,

        totalBatches,

        remainingBatches: Math.max(
          0,
          totalBatches - currentCompleted
        ),

        coveragePercentage:
          result.review.analysisStats?.aiCoveragePercentage ?? null,

        improved:
          comparable
            ? currentCompleted > previousCompleted
            : null,

        commitChanged: !sameCommit,

        profileChanged: !sameProfile,
      };

      const completed =
        result.review.aiAnalysisStatus === "completed";

      return res.status(result.cached ? 200 : 201).json({
        ...result,

        resumed: comparable,

        progress,

        message: !sameCommit
          ? "Repository has changed. Latest commit analyzed."
          : !sameProfile
            ? "Analysis configuration changed. A new report was generated."
            : completed
              ? "AI analysis completed successfully"
              : progress.improved
                ? "Analysis progress updated successfully"
                : "No additional AI coverage completed. Please try again later.",
      });

    } catch (error) {
      next(error);
    }
  }
);


router.get("/:id/history", async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        error: "Invalid repository ID",
        code: "INVALID_IDENTIFIER",
      });
    }

    const repository = await Repository.findOne({
      _id: id,
      user: userId,
    }).lean();

    if (!repository) {
      return res.status(404).json({
        error: "Repository not found",
      });
    }

    const reviews = await CodeReview.find({
      repository: repository._id,
      user: userId,
    })
      .select(
        "overallScore codeQualityScore securityScore " +
        "maintainabilityScore performanceScore " +
        "performanceScoreMethod summary status " +
        "analysisMethod aiAnalysisStatus scoreMethod " +
        "analysisStats issueStatistics commitReference " +
        "createdAt updatedAt"
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      repository,
      reviews,
      history: reviews,
    });

  } catch (error) {
    return next(error);
  }
});


router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        error: "Invalid analysis ID",
        code: "INVALID_IDENTIFIER",
      });
    }

    const review = await findReviewByReviewOrRepositoryId(
      id,
      userId
    );

    if (!review || !review.repository) {
      return res.status(404).json({
        error: "Analysis not found",
      });
    }

    const repositoryId =
      review.repository._id ?? review.repository;

    const repository = await Repository.findOne({
      _id: repositoryId,
      user: userId,
    });

    if (!repository) {
      return res.status(404).json({
        error: "Analysis not found",
      });
    }

    return res.json({ review });

  } catch (error) {
    return next(error);
  }
});

/* ========================================
   Safe Repository Deletion
   ======================================== */

router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    // Validate repository ID
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        error: "Invalid repository ID",
        code: "INVALID_IDENTIFIER",
      });
    }

    // Verify repository ownership
    const repository = await Repository.findOne({
      _id: id,
      user: userId,
    }).lean();

    if (!repository) {
      return res.status(404).json({
        error: "Repository not found",
        code: "REPOSITORY_NOT_FOUND",
      });
    }

    await withRepositoryDeletionLock(
      repository.githubUrl,
      userId,
      async () => {
        // Verify repository still exists
        const existingRepository =
          await Repository.findOne({
            _id: id,
            user: userId,
          }).lean();

        if (!existingRepository) {
          const error = new Error(
            "Repository not found"
          );

          error.statusCode = 404;

          throw error;
        }

        // Delete associated analysis reports
        await CodeReview.deleteMany({
          repository: repository._id,
          user: userId,
        });

        // Delete associated AI batch cache
        await AIBatchCache.deleteMany({
  user: userId,
  repositoryUrl: repository.githubUrl,
});

        // Delete repository after cleanup
        const result = await Repository.deleteOne({
          _id: repository._id,
          user: userId,
        });

        if (result.deletedCount !== 1) {
          const error = new Error(
            "Repository deletion could not be completed"
          );

          error.statusCode = 409;

          throw error;
        }
      }
    );

    return res.status(204).end();

  } catch (error) {
    return next(error);
  }
});

router.post(
  "/:id/reanalyze",
  analysisLimiter,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const userId = req.user._id;

      if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
          error: "Invalid repository ID",
          code: "INVALID_IDENTIFIER",
        });
      }

      const repository = await Repository.findOne({
        _id: id,
        user: userId,
      });

      if (!repository) {
        return res.status(404).json({
          error: "Repository not found",
        });
      }

      const result = await analyzeRepository(
        repository.githubUrl,
        userId,
        {
          forceRefresh: true,
          resume: false,
        }
      );

      return res
        .status(result.cached ? 200 : 201)
        .json(result);

    } catch (error) {
      return next(error);
    }
  }
);

export default router;
