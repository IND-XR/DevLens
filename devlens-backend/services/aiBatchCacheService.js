import { createHash } from "node:crypto";

import AIBatchCache from "../models/AIBatchCache.js";

/* ========================================
   Cache Configuration
   ======================================== */

const DEFAULT_CACHE_TTL_DAYS = 7;

function isCacheEnabled() {
  return String(
    process.env.ENABLE_AI_BATCH_CACHE ?? "true"
  ).toLowerCase() === "true";
}

function getCacheTTLDays() {
  const value = Number(
    process.env.AI_BATCH_CACHE_TTL_DAYS ||
    DEFAULT_CACHE_TTL_DAYS
  );

  if (!Number.isInteger(value) || value < 1) {
    return DEFAULT_CACHE_TTL_DAYS;
  }

  return Math.min(value, 30);
}

/* ========================================
   Batch Hash Generation
   ======================================== */

export function createBatchHash(
  batch,
  systemPrompt = "",
  analysisProfile = ""
) {
  if (
    !batch ||
    typeof batch.prompt !== "string"
  ) {
    throw new Error("Invalid AI batch");
  }

  const payload = JSON.stringify({
    prompt: batch.prompt,
    systemPrompt,
    analysisProfile,
  });

  return createHash("sha256")
    .update(payload, "utf8")
    .digest("hex");
}

/* ========================================
   Cache Context Validation
   ======================================== */

function isValidContext(context) {
  return Boolean(
    context?.userId &&
    context?.repositoryUrl &&
    context?.commitReference &&
    context?.analysisVersion
  );
}

function createCacheFilter(context, batchHash) {
  return {
    user: context.userId,

    repositoryUrl: context.repositoryUrl,

    commitReference: context.commitReference,

    analysisVersion: context.analysisVersion,

    batchHash,
  };
}

/* ========================================
   AI Result Validation
   ======================================== */

function isValidScore(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidReviewResult(result) {
  return Boolean(
    result &&
    typeof result === "object" &&
    !Array.isArray(result) &&
    isValidScore(
      result.qualityScore ?? result.overallScore
    ) &&
    typeof result.summary === "string" &&
    result.summary.trim() &&
    Array.isArray(result.issues) &&
    Array.isArray(result.suggestions)
  );
}

/* ========================================
   Retrieve Cached Batch
   ======================================== */

export async function getCachedBatch(
  context,
  batchHash
) {
  if (
    !isCacheEnabled() ||
    !isValidContext(context) ||
    !batchHash
  ) {
    return null;
  }

  try {
    const cached = await AIBatchCache.findOne({
      ...createCacheFilter(context, batchHash),

      expiresAt: {
        $gt: new Date(),
      },
    })
      .select("result provider model createdAt")
      .lean();

    if (
      !cached ||
      !isValidReviewResult(cached.result)
    ) {
      console.info("[Batch Cache] MISS");

      return null;
    }

    console.info(
      "[Batch Cache] HIT provider=%s",
      cached.provider
    );

    return {
      result: cached.result,

      provider: cached.provider,

      model: cached.model,

      createdAt: cached.createdAt,
    };
  } catch (error) {
    console.warn(
      "[Batch Cache] Read failed:",
      error.name
    );

    // Cache failure must not stop analysis.
    return null;
  }
}

/* ========================================
   Save Successful AI Batch
   ======================================== */

export async function saveCachedBatch(
  context,
  batchHash,
  result,
  metadata = {}
) {
  if (
    !isCacheEnabled() ||
    !isValidContext(context) ||
    !batchHash ||
    !isValidReviewResult(result)
  ) {
    return false;
  }

  const provider = metadata.provider;
  const model = metadata.model;

  if (
    !["gemini", "groq"].includes(provider) ||
    typeof model !== "string" ||
    !model.trim()
  ) {
    return false;
  }

  const expiresAt = new Date(
    Date.now() +
      getCacheTTLDays() *
      24 *
      60 *
      60 *
      1000
  );

  try {
    await AIBatchCache.updateOne(
      createCacheFilter(context, batchHash),

      {
        $set: {
          provider,

          model,

          result,

          expiresAt,
        },
      },

      {
        upsert: true,
        runValidators: true,
      }
    );

    console.info(
      "[Batch Cache] SAVED provider=%s",
      provider
    );

    return true;
  } catch (error) {
    console.warn(
      "[Batch Cache] Save failed:",
      error.name
    );

    return false;
  }
}

/* ========================================
   Repository Cache Statistics
   ======================================== */

export async function getBatchCacheStats(context) {
  if (
    !isCacheEnabled() ||
    !isValidContext(context)
  ) {
    return {
      enabled: isCacheEnabled(),
      cachedBatches: 0,
    };
  }

  try {
    const cachedBatches =
      await AIBatchCache.countDocuments({
        user: context.userId,

        repositoryUrl: context.repositoryUrl,

        commitReference: context.commitReference,

        analysisVersion: context.analysisVersion,

        expiresAt: {
          $gt: new Date(),
        },
      });

    return {
      enabled: true,
      cachedBatches,
    };
  } catch {
    return {
      enabled: true,
      cachedBatches: null,
      unavailable: true,
    };
  }
}

/* ========================================
   Cache Configuration Information
   ======================================== */

export function getBatchCacheConfig() {
  return {
    enabled: isCacheEnabled(),

    ttlDays: getCacheTTLDays(),
  };
}