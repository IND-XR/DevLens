
/* ========================================
   DevLens - Global Analysis Queue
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
    maxConcurrent: positiveInteger(
      process.env.MAX_CONCURRENT_ANALYSES,
      1
    ),

    maxQueueSize: positiveInteger(
      process.env.MAX_QUEUE_SIZE,
      5
    ),

    maxWaitMs: positiveInteger(
      process.env.ANALYSIS_QUEUE_TIMEOUT_MS,
      30000
    ),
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
   Process Pending Jobs
   ======================================== */

function processQueue() {
  const config = getConfig();

  while (
    activeJobs < config.maxConcurrent &&
    pendingJobs.length > 0
  ) {
    const job = pendingJobs.shift();

    clearTimeout(job.timer);

    activeJobs++;

    console.info(
      "[queue] started active=%d waiting=%d",
      activeJobs,
      pendingJobs.length
    );

    Promise.resolve()
      .then(() => job.operation())
      .then(
        (result) => {
          completedJobs++;
          job.resolve(result);
        },

        (error) => {
          failedJobs++;
          job.reject(error);
        }
      )
      .finally(() => {
        activeJobs--;

        console.info(
          "[queue] finished active=%d waiting=%d",
          activeJobs,
          pendingJobs.length
        );

        processQueue();
      });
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

  return new Promise((resolve, reject) => {
    const job = {
      operation,

      resolve,

      reject,

      queuedAt: Date.now(),

      timer: null,
    };

    job.timer = setTimeout(() => {
      const index = pendingJobs.indexOf(job);

      if (index === -1) {
        return;
      }

      pendingJobs.splice(index, 1);

      reject(
        queueError(
          "Analysis queue wait time exceeded. Please try again later.",
          503
        )
      );

      processQueue();
    }, config.maxWaitMs);

    pendingJobs.push(job);

    console.info(
      "[queue] added active=%d waiting=%d",
      activeJobs,
      pendingJobs.length
    );

    processQueue();
  });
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
  };
}

/* ========================================
   Default Export
   ======================================== */

export default enqueueAnalysis;
