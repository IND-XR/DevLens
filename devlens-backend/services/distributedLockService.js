
import { randomUUID } from "node:crypto";

import AnalysisLock from "../models/AnalysisLock.js";

/* ========================================
   DevLens - Distributed Lock Service
   ======================================== */

const DEFAULT_LOCK_TTL_MS = 360000;

/* ========================================
   Lock Configuration
   ======================================== */

function getLockTTL() {
  const value = Number(
    process.env.ANALYSIS_LOCK_TTL_MS ??
      DEFAULT_LOCK_TTL_MS
  );

  return Number.isSafeInteger(value) &&
    value >= DEFAULT_LOCK_TTL_MS &&
    value <= 3600000
    ? value
    : DEFAULT_LOCK_TTL_MS;
}

/* ========================================
   Lock Error
   ======================================== */

function lockError(message, statusCode = 409) {
  return Object.assign(
    new Error(message),
    { statusCode }
  );
}

/* ========================================
   Acquire Distributed Lock
   ======================================== */

export async function acquireLock(
  key,
  operation = "analysis"
) {
  if (typeof key !== "string" || !key.trim()) {
    throw lockError("Invalid lock key.", 500);
  }

  if (
    !["analysis", "deletion", "queue"].includes(
      operation
    )
  ) {
    throw lockError("Invalid lock operation.", 500);
  }

  key = key.trim();

  await AnalysisLock.init();

  const ownerToken = randomUUID();

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + getLockTTL()
  );

  try {
    const lock = await AnalysisLock.findOneAndUpdate(
      {
        key,
        expiresAt: { $lte: now },
      },
      {
        $set: {
          ownerToken,
          operation,
          expiresAt,
        },

        $setOnInsert: {
          key,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );

    if (!lock) {
      return null;
    }

    return {
      key,
      ownerToken,
      operation,
      expiresAt: lock.expiresAt,
    };
  } catch (error) {
    // Another operation already owns this lock.
    if (error?.code === 11000) {
      return null;
    }

    throw error;
  }
}

/* ========================================
   Renew Distributed Lock
   ======================================== */

export async function renewLock(lock) {
  if (!lock?.key || !lock?.ownerToken) {
    return false;
  }

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + getLockTTL()
  );

  const result = await AnalysisLock.updateOne(
    {
      key: lock.key,
      ownerToken: lock.ownerToken,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        expiresAt,
      },
    }
  );

  if (result.matchedCount !== 1) {
    return false;
  }

  lock.expiresAt = expiresAt;

  return true;
}

/* ========================================
   Release Distributed Lock
   ======================================== */

export async function releaseLock(lock) {
  if (!lock?.key || !lock?.ownerToken) {
    return false;
  }

  const result = await AnalysisLock.deleteOne({
    key: lock.key,
    ownerToken: lock.ownerToken,
  });

  return result.deletedCount === 1;
}

/* ========================================
   Check Lock Status
   ======================================== */

export async function isLocked(key) {
  const lock = await AnalysisLock.exists({
    key,
    expiresAt: {
      $gt: new Date(),
    },
  });

  return Boolean(lock);
}

/* ========================================
   Execute Operation With Lock
   ======================================== */

export async function withDistributedLock(
  key,
  operation,
  callback
) {
  if (typeof callback !== "function") {
    throw lockError(
      "Invalid lock callback.",
      500
    );
  }

  const lock = await acquireLock(
    key,
    operation
  );

  if (!lock) {
    throw lockError(
      "Another operation is already in progress. Please try again later.",
      409
    );
  }

  try {
    return await callback(lock);
  } finally {
    try {
      await releaseLock(lock);
    } catch {
      console.error(
        "[Lock] Unable to release lock. Expiry cleanup will apply."
      );
    }
  }
}
