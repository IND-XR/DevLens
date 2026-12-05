
import RateLimit from "../models/RateLimit.js";

/* ========================================
   DevLens - MongoDB Rate Limit Store
   ======================================== */

export default class MongoRateLimitStore {
  constructor(prefix) {
    if (
      typeof prefix !== "string" ||
      !prefix.trim()
    ) {
      throw new Error(
        "Rate limit store prefix is required"
      );
    }

    this.prefix = prefix.trim();
    this.windowMs = 15 * 60 * 1000;
    this.localKeys = false;
  }

  /* ========================================
     Initialize Store
     ======================================== */

  init(options) {
    this.windowMs = options.windowMs;
  }

  /* ========================================
     Generate Namespaced Key
     ======================================== */

  createKey(key) {
    return `devlens:ratelimit:${this.prefix}:${String(key)}`;
  }

  /* ========================================
     Atomic Request Increment
     ======================================== */

  async increment(key) {
    await RateLimit.init();

    const databaseKey = this.createKey(key);

    const now = new Date();

    const resetAt = new Date(
      now.getTime() + this.windowMs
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
          key: {
            $literal: databaseKey,
          },

          hits: {
            $cond: [
              expired,
              1,
              {
                $add: [
                  {
                    $ifNull: ["$hits", 0],
                  },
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
            $ifNull: [
              "$createdAt",
              now,
            ],
          },

          updatedAt: now,
        },
      },
    ];

    /* Retry concurrent insert conflicts */

    for (
      let attempt = 0;
      attempt < 3;
      attempt++
    ) {
      try {
        const record =
          await RateLimit.findOneAndUpdate(
            {
              key: databaseKey,
            },
            update,
            {
              upsert: true,
              new: true,
              timestamps: false,
              setDefaultsOnInsert: false,
            }
          ).lean();

        if (!record) {
          throw new Error(
            "Rate limit counter unavailable"
          );
        }

        return {
          totalHits: record.hits,
          resetTime: new Date(
            record.resetAt
          ),
        };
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
      "Unable to increment rate limit counter"
    );
  }

  /* ========================================
     Decrement Request Counter
     ======================================== */

  async decrement(key) {
    await RateLimit.updateOne(
      {
        key: this.createKey(key),

        hits: {
          $gt: 0,
        },

        resetAt: {
          $gt: new Date(),
        },
      },
      {
        $inc: {
          hits: -1,
        },
      }
    );
  }

  /* ========================================
     Reset Individual Counter
     ======================================== */

  async resetKey(key) {
    await RateLimit.deleteOne({
      key: this.createKey(key),
    });
  }

  /* ========================================
     Get Current Counter
     ======================================== */

  async get(key) {
    const record =
      await RateLimit.findOne({
        key: this.createKey(key),

        resetAt: {
          $gt: new Date(),
        },
      }).lean();

    if (!record) {
      return undefined;
    }

    return {
      totalHits: record.hits,
      resetTime: new Date(
        record.resetAt
      ),
    };
  }
}
