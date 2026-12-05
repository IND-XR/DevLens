
import {
  acquireLock,
  releaseLock,
} from "./distributedLockService.js";

/* ========================================
   DevLens - Distributed Analysis Queue
   ======================================== */

const pendingJobs = [];

let activeJobs = 0;
let completedJobs = 0;
let failedJobs = 0;

/* ========================================
   Queue Configuration
   ======================================== */

function positiveInteger(value, fallback) {
  const number = Number(value);

  return Number.isSafeInteger(number) &&
    number > 0
    ? number
    : fallback;
}

function getConfig() {
  return {
    maxConcurrent: Math.min(
      positiveInteger(
        process.env.MAX_CONCURRENT_ANALYSES,
        1
      ),
      5
    ),

    maxQueueSize: positiveInteger(
      process.env.MAX_QUEUE_SIZE,
      5
    ),

    maxWaitMs: positiveInteger(
      process.env.ANALYSIS_QUEUE_TIMEOUT_MS,
      30000
    ),

    pollIntervalMs: 1000,
  };
}

/* ========================================
   Error Handler
   ======================================== */

function queueError(message, statusCode) {
  return Object.assign(
    new Error(message),
    { statusCode }
  );
}

/* ========================================
   Delay Utility
   ======================================== */

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/* ========================================
   Acquire Global Analysis Slot
   ======================================== */

async function acquireAnalysisSlot(deadline) {
  const config = getConfig();

  while (Date.now() < deadline) {
    for (
      let slot = 0;
      slot < config.maxConcurrent;
      slot++
    ) {
      if (Date.now() >= deadline) {
        break;
      }

      const lock = await acquireLock(
        `devlens:analysis-slot:${slot}`,
        "queue"
      );

      if (lock) {
        if (Date.now() >= deadline) {
          await releaseLock(lock);
          break;
        }

        return lock;
      }
    }

    const remaining = deadline - Date.now();

    if (remaining <= 0) {
      break;
    }

    await sleep(
      Math.min(
        config.pollIntervalMs +
          Math.floor(Math.random() * 250),
        remaining
      )
    );
  }

  throw queueError(
    "Analysis queue wait time exceeded. Please try again later.",
    503
  );
}

/* ========================================
   Execute Analysis Job
   ======================================== */

async function executeJob(job) {
  let lock = null;
  let started = false;

  try {
    lock = await acquireAnalysisSlot(
      job.deadline
    );

    const index = pendingJobs.indexOf(job);

    if (index !== -1) {
      pendingJobs.splice(index, 1);
    }

    activeJobs++;
    started = true;

    console.info(
      "[queue] started local_active=%d local_waiting=%d",
      activeJobs,
      pendingJobs.length
    );

    const result = await job.operation();

    completedJobs++;

    return result;
  } catch (error) {
    failedJobs++;

    throw error;
  } finally {
    const index = pendingJobs.indexOf(job);

    if (index !== -1) {
      pendingJobs.splice(index, 1);
    }

    if (started) {
      activeJobs--;
    }

    if (lock) {
      try {
        await releaseLock(lock);
      } catch {
        console.error(
          "[queue] Lock release failed. Expiry recovery will apply."
        );
      }
    }

    console.info(
      "[queue] finished local_active=%d local_waiting=%d",
      activeJobs,
      pendingJobs.length
    );
  }
}

/* ========================================
   Add Analysis Job
   ======================================== */

export function enqueueAnalysis(operation) {
  if (typeof operation !== "function") {
    return Promise.reject(
      queueError(
        "Invalid analysis operation",
        500
      )
    );
  }

  const config = getConfig();

  if (
    pendingJobs.length >= config.maxQueueSize
  ) {
    return Promise.reject(
      queueError(
        "Analysis queue is full. Please try again later.",
        503
      )
    );
  }

  const job = {
    operation,

    queuedAt: Date.now(),

    deadline:
      Date.now() + config.maxWaitMs,
  };

  pendingJobs.push(job);

  console.info(
    "[queue] added local_active=%d local_waiting=%d",
    activeJobs,
    pendingJobs.length
  );

  return executeJob(job);
}

/* ========================================
   Queue Statistics
   ======================================== */

export function getQueueStats() {
  const config = getConfig();

  return {
    activeJobs,

    waitingJobs: pendingJobs.length,

    completedJobs,

    failedJobs,

    maxConcurrent: config.maxConcurrent,

    maxQueueSize: config.maxQueueSize,

    maxWaitMs: config.maxWaitMs,

    mode: "mongodb-distributed",

    statisticsScope: "local-instance",
  };
}

/* ========================================
   Default Export
   ======================================== */

export default enqueueAnalysis;
