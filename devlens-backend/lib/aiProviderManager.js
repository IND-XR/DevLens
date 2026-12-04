/* ========================================
   DevLens - Smart AI Provider Manager
   ======================================== */

const providerStates = new Map();

const DEFAULT_COOLDOWN_MS = 60000;
const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60000;
const MAX_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/* ========================================
   Configuration
   ======================================== */

function readNumber(name, fallback, min, max) {
  const value = Number(process.env[name]);

  if (!Number.isFinite(value) || value < min) {
    return fallback;
  }

  return Math.min(value, max);
}

export function getAIRequestTimeout() {
  return readNumber(
    "AI_REQUEST_TIMEOUT_MS",
    DEFAULT_TIMEOUT_MS,
    5000,
    120000
  );
}

export function getProviderCooldown() {
  return readNumber(
    "AI_PROVIDER_COOLDOWN_MS",
    DEFAULT_COOLDOWN_MS,
    1000,
    MAX_COOLDOWN_MS
  );
}

/* ========================================
   Provider State
   ======================================== */

function getState(provider) {
  if (!providerStates.has(provider)) {
    providerStates.set(provider, {
      provider,
      cooldownUntil: 0,
      consecutiveFailures: 0,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      lastStatus: null,
      lastSuccessAt: null,
      lastFailureAt: null,
    });
  }

  return providerStates.get(provider);
}

/* ========================================
   Retry-After Handling
   ======================================== */

export function parseRetryAfter(value) {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = Date.parse(value);

  if (Number.isFinite(date)) {
    return Math.max(0, date - Date.now());
  }

  return null;
}

function extractRetryAfter(error) {
  return (
    error?.retryAfter ??
    error?.response?.headers?.get?.("retry-after") ??
    error?.headers?.get?.("retry-after") ??
    error?.headers?.["retry-after"] ??
    null
  );
}

/* ========================================
   Provider Configuration
   ======================================== */

export function isProviderConfigured(provider) {
  switch (provider) {
    case "gemini":
      return Boolean(
        process.env.GEMINI_API_KEY?.trim()
      );

    case "groq":
      return Boolean(
        process.env.GROQ_API_KEY?.trim()
      );

    default:
      return false;
  }
}

/* ========================================
   Provider Availability
   ======================================== */

export function isProviderAvailable(provider) {
  if (!isProviderConfigured(provider)) {
    return false;
  }

  const state = getState(provider);

  return Date.now() >= state.cooldownUntil;
}

export function getRemainingCooldown(provider) {
  const state = getState(provider);

  return Math.max(
    0,
    state.cooldownUntil - Date.now()
  );
}

/* ========================================
   Smart Provider Selection
   ======================================== */

export function getAvailableProviders(
  preferredProvider = process.env.AI_PROVIDER
) {
  const preferred = String(
    preferredProvider || "gemini"
  ).trim().toLowerCase();

  const providers =
    preferred === "groq"
      ? ["groq", "gemini"]
      : ["gemini", "groq"];

  return providers.filter((provider) => {
    if (!isProviderConfigured(provider)) {
      return false;
    }

    if (!isProviderAvailable(provider)) {
      console.info(
        "[AI Manager] Skipping %s: cooldown=%ss",
        provider,
        Math.ceil(
          getRemainingCooldown(provider) / 1000
        )
      );

      return false;
    }

    return true;
  });
}

/* ========================================
   Request Tracking
   ======================================== */

export function recordProviderRequest(provider) {
  const state = getState(provider);

  state.totalRequests++;
}

/* ========================================
   Successful Request
   ======================================== */

export function recordProviderSuccess(provider) {
  const state = getState(provider);

  state.successfulRequests++;
  state.consecutiveFailures = 0;
  state.cooldownUntil = 0;
  state.lastStatus = 200;
  state.lastSuccessAt = new Date().toISOString();

  console.info(
    "[AI Manager] %s completed successfully",
    provider
  );
}

/* ========================================
   Failed Request and Cooldown
   ======================================== */

export function recordProviderFailure(
  provider,
  error
) {
  const state = getState(provider);

  const status = Number(
    error?.providerStatus ??
    error?.status ??
    error?.statusCode ??
    error?.response?.status ??
    0
  );

  state.failedRequests++;
  state.consecutiveFailures++;
  state.lastStatus = status;
  state.lastFailureAt = new Date().toISOString();

  let cooldownMs = 0;

  // Rate limit or quota exhaustion
  if (status === 429) {
    const retryAfter = parseRetryAfter(
      extractRetryAfter(error)
    );

    cooldownMs = Math.max(
      DEFAULT_RATE_LIMIT_COOLDOWN_MS,
      retryAfter ?? 0
    );
  }

  // Authentication or configuration failure
  else if ([401, 403, 404].includes(status)) {
    cooldownMs = 5 * 60 * 1000;
  }

  // Provider temporarily unavailable
  else if (
    [408, 500, 502, 503, 504].includes(status)
  ) {
    cooldownMs = Math.min(
      getProviderCooldown() *
        Math.pow(
          2,
          Math.min(
            state.consecutiveFailures - 1,
            3
          )
        ),
      MAX_COOLDOWN_MS
    );
  }

  // Network failure or request timeout
  else if (
    status === 0 ||
    error?.name === "AbortError" ||
    error?.name === "TimeoutError"
  ) {
    cooldownMs = getProviderCooldown();
  }

  if (cooldownMs > 0) {
    cooldownMs = Math.min(
      cooldownMs,
      MAX_COOLDOWN_MS
    );

    state.cooldownUntil = Math.max(
      state.cooldownUntil,
      Date.now() + cooldownMs
    );

    console.warn(
      "[AI Manager] %s unavailable. Status=%s. Cooldown=%ss",
      provider,
      status || "network-error",
      Math.ceil(
        getRemainingCooldown(provider) / 1000
      )
    );
  } else {
    console.warn(
      "[AI Manager] %s request failed. Status=%s",
      provider,
      status
    );
  }

  return {
    provider,
    status,
    cooldownMs,
    available: isProviderAvailable(provider),
  };
}

/* ========================================
   Provider Health Information
   ======================================== */

export function getProviderHealth(provider) {
  const state = getState(provider);

  const configured = isProviderConfigured(provider);
  const remainingCooldown =
    getRemainingCooldown(provider);

  return {
    ...state,

    configured,

    available:
      configured && remainingCooldown === 0,

    status: !configured
      ? "not-configured"
      : remainingCooldown > 0
        ? "cooldown"
        : "available",

    remainingCooldownMs: remainingCooldown,

    successRate:
      state.totalRequests > 0
        ? Math.round(
            (state.successfulRequests /
              state.totalRequests) * 100
          )
        : null,
  };
}


export function getAllProviderHealth() {
  return [
    getProviderHealth("gemini"),
    getProviderHealth("groq"),
  ];
}

/* ========================================
   Smart Provider Availability Summary
   ======================================== */

export function getAIAvailability() {
  const now = Date.now();

  const providers = getAllProviderHealth();

  const configuredProviders = providers.filter(
    (provider) => provider.configured
  );

  const availableProviders = configuredProviders.filter(
    (provider) => provider.available
  );

  const coolingProviders = configuredProviders.filter(
    (provider) => provider.remainingCooldownMs > 0
  );

  const canResume = availableProviders.length > 0;

  const hasConfiguredProviders =
    configuredProviders.length > 0;

  let retryAfterMs = null;

  if (canResume) {
    retryAfterMs = 0;
  } else if (coolingProviders.length > 0) {
    retryAfterMs = Math.min(
      ...coolingProviders.map(
        (provider) => provider.remainingCooldownMs
      )
    );
  }

  const retryAfterSeconds =
    retryAfterMs === null
      ? null
      : Math.ceil(retryAfterMs / 1000);

  const nextAvailableAt =
    retryAfterMs !== null && retryAfterMs > 0
      ? new Date(now + retryAfterMs).toISOString()
      : null;

  let status;
  let message;

  if (!hasConfiguredProviders) {
    status = "not-configured";

    message =
      "No AI provider is currently configured.";
  } else if (canResume) {
    status = "available";

    message =
      "An AI provider is eligible to process pending batches.";
  } else {
    status = "cooldown";

    message =
      "AI providers are temporarily unavailable. Previously completed analysis remains saved.";
  }

  return {
    status,
    message,

    canResume,
    hasConfiguredProviders,

    configuredProviderCount:
      configuredProviders.length,

    availableProviderCount:
      availableProviders.length,

    availableProviders:
      availableProviders.map(
        (provider) => provider.provider
      ),

    retryAfterMs,
    retryAfterSeconds,
    nextAvailableAt,

    serverTime: new Date(now).toISOString(),

    providers: providers.map((provider) => ({
      provider: provider.provider,
      configured: provider.configured,
      available: provider.available,
      status: provider.status,

      remainingCooldownMs:
        provider.remainingCooldownMs,

      remainingCooldownSeconds: Math.ceil(
        provider.remainingCooldownMs / 1000
      ),
    })),
  };
}


/* ========================================
   Reset Provider State
   Used by tests and controlled maintenance.
   ======================================== */

export function resetProviderState(provider) {
  providerStates.delete(provider);
}

export function resetAllProviderStates() {
  providerStates.clear();
}

/* ========================================
   Default Export
   ======================================== */


export default {
  getAIRequestTimeout,
  getProviderCooldown,
  parseRetryAfter,
  isProviderConfigured,
  isProviderAvailable,
  getRemainingCooldown,
  getAvailableProviders,
  recordProviderRequest,
  recordProviderSuccess,
  recordProviderFailure,
  getProviderHealth,
  getAllProviderHealth,
  getAIAvailability,
  resetProviderState,
  resetAllProviderStates,
};
