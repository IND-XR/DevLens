
import RateLimit from "../models/RateLimit.js";

/* ========================================
   DevLens - Distributed Rate Limiter
   ======================================== */

const WINDOW_MS = 24 * 60 * 60 * 1000;

/* ========================================
   Daily Analysis Limit
   ======================================== */

function getDailyLimit() {
  const value = Number(
    process.env.DAILY_ANALYSIS_LIMIT ?? 3
  );

  return Number.isSafeInteger(value) &&
    value > 0
    ? value
    : 3;
}

/* ========================================
   Atomic Request Counter
   ======================================== */

async function incrementCounter(key) {
  await RateLimit.init();

  const now = new Date();

  const resetAt = new Date(
    now.getTime() + WINDOW_MS
  );

  const expired = {
    $lte: [
      {
        $ifNull: [
          "$resetAt",
          new Date(0),
        ],
      },
      now,
    ],
  };

  const update = [
    {
      $set: {
        key: { $literal: key },

        hits: {
          $cond: [
            expired,
            1,
            {
              $add: [
                { $ifNull: ["$hits", 0] },
                1,
              ],
            },
          ],
        },

        resetAt: {
          $cond: [
            expired,
            resetAt,
            "$resetAt",
          ],
        },

        createdAt: {
          $ifNull: ["$createdAt", now],
        },

        updatedAt: now,
      },
    },
  ];

  /* Retry concurrent insert conflicts. */

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await RateLimit.findOneAndUpdate(
        { key },
        update,
        {
          upsert: true,
          new: true,
          timestamps: false,
          setDefaultsOnInsert: false,
        }
      ).lean();
    } catch (error) {
      if (
        error?.code !== 11000 ||
        attempt === 2
      ) {
        throw error;
      }
    }
  }

  throw new Error(
    "Unable to update rate limit counter."
  );
}

/* ========================================
   Analysis Rate Limit Middleware
   ======================================== */

export async function analysisRateLimiter(
  req,
  res,
  next
) {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        error: "Authentication is required",
        code: "AUTHENTICATION_REQUIRED",
      });
    }

    const limit = getDailyLimit();

    const key =
      `devlens:analysis:user:${String(userId)}`;

    const counter = await incrementCounter(key);

    if (!counter) {
      throw new Error(
        "Rate limit counter unavailable."
      );
    }

    const remaining = Math.max(
      0,
      limit - counter.hits
    );

    const resetSeconds = Math.max(
      0,
      Math.ceil(
        (
          new Date(counter.resetAt).getTime() -
          Date.now()
        ) / 1000
      )
    );

    /* ========================================
       Standard Rate Limit Headers
       ======================================== */

    res.setHeader(
      "RateLimit-Limit",
      String(limit)
    );

    res.setHeader(
      "RateLimit-Remaining",
      String(remaining)
    );

    res.setHeader(
      "RateLimit-Reset",
      String(resetSeconds)
    );

    res.setHeader(
      "RateLimit-Policy",
      `${limit};w=86400`
    );

    /* ========================================
       Daily Limit Reached
       ======================================== */

    if (counter.hits > limit) {
      res.setHeader(
        "Retry-After",
        String(resetSeconds)
      );

      res.setHeader(
        "Cache-Control",
        "no-store"
      );

      return res.status(429).json({
        error:
          `Daily analysis limit reached. You can submit up to ${limit} analysis requests every 24 hours.`,

        code: "ANALYSIS_LIMIT_REACHED",

        limit,

        remaining: 0,

        retryAfter: resetSeconds,

        resetAt: counter.resetAt,
      });
    }

    return next();
  } catch (error) {
    console.error(
      "[rate-limit] Database counter unavailable"
    );

    res.setHeader(
      "Cache-Control",
      "no-store"
    );

    return res.status(503).json({
      error:
        "Analysis service is temporarily unavailable. Please try again later.",

      code: "RATE_LIMIT_UNAVAILABLE",
    });
  }
}

/* ========================================
   Default Export
   ======================================== */

export default analysisRateLimiter;
