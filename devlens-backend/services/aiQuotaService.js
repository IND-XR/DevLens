
import mongoose from "mongoose";

/* ========================================
   AI Daily Usage Schema
   ======================================== */

const aiUsageSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      unique: true,
    },

    usedAnalyses: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

const AIUsage =
  mongoose.models.AIUsage ||
  mongoose.model("AIUsage", aiUsageSchema);

/* ========================================
   Configuration
   ======================================== */

function getDailyLimit() {
  const value = Number(
    process.env.GLOBAL_DAILY_ANALYSIS_LIMIT ?? 20
  );

  return Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : 20;
}

function getCurrentDate() {
  return new Date()
    .toISOString()
    .slice(0, 10);
}

/* ========================================
   Reserve Daily AI Analysis Slot
   ======================================== */

export async function reserveAIAnalysis() {
  const date = getCurrentDate();

  const limit = getDailyLimit();

  if (limit === 0) {
    return {
      allowed: false,
      limit,
      reason: "AI analysis is disabled",
    };
  }

  // Ensure the unique index exists.
  await AIUsage.init();

  // Create today's usage record if needed.
  try {
    await AIUsage.updateOne(
      { date },
      {
        $setOnInsert: {
          date,
          usedAnalyses: 0,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }
  }

  // Atomically reserve one analysis slot.
  const usage = await AIUsage.findOneAndUpdate(
    {
      date,
      usedAnalyses: { $lt: limit },
    },
    {
      $inc: {
        usedAnalyses: 1,
      },
    },
    {
      new: true,
    }
  );

  if (!usage) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      reason: "Daily AI analysis budget exhausted",
    };
  }

  return {
    allowed: true,

    limit,

    used: usage.usedAnalyses,

    remaining: Math.max(
      0,
      limit - usage.usedAnalyses
    ),
  };
}

/* ========================================
   Get Daily Usage Statistics
   ======================================== */

export async function getAIQuotaStats() {
  const date = getCurrentDate();

  const limit = getDailyLimit();

  const usage = await AIUsage.findOne({
    date,
  }).lean();

  const used = usage?.usedAnalyses ?? 0;

  return {
    date,

    limit,

    used,

    remaining: Math.max(
      0,
      limit - used
    ),

    exhausted: used >= limit,
  };
}
