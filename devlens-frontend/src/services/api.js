
/* ========================================
   DevLens Centralized API Service
   ======================================== */

function resolveAPIBaseURL() {
  const configuredURL =
    import.meta.env.VITE_API_BASE_URL?.trim();

  const value =
    configuredURL ||
    (import.meta.env.DEV
      ? "http://localhost:5000/api"
      : "");

  if (!value) {
    throw new Error(
      "VITE_API_BASE_URL is not configured."
    );
  }

  const url = new URL(value);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Invalid DevLens API URL.");
  }

  const isLocalhost = [
    "localhost",
    "127.0.0.1",
    "[::1]",
  ].includes(url.hostname);

  if (
    import.meta.env.PROD &&
    !isLocalhost &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "Production API must use HTTPS."
    );
  }

  return url.toString().replace(/\/+$/, "");
}

export const API_BASE_URL = resolveAPIBaseURL();

const TOKEN_KEY = "devlens_token";

const SESSION_EXPIRED_EVENT = "devlens:session-expired";

/* ========================================
   Authentication Token Management
   ======================================== */

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (typeof token !== "string" || !token.trim()) {
    throw new Error("Invalid authentication token");
  }

  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated() {
  return Boolean(getToken());
}

/* ========================================
   API Error Class
   ======================================== */

export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message);

    this.name = "ApiError";
    this.status = options.status || 0;
    this.code = options.code || "API_ERROR";
    this.details = options.details || null;
    this.retryAfter = options.retryAfter || null;
  }
}

/* ========================================
   Error Message Handling
   ======================================== */

function getErrorMessage(status, data) {
  if (typeof data?.error === "string") {
    return data.error;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  const messages = {
    400: "Invalid request. Please check your input.",
    401: "Your session has expired. Please sign in again.",
    403: "You do not have permission to access this resource.",
    404: "The requested resource was not found.",
    409: "An analysis is already running or a conflict occurred.",
    413: "The requested content exceeds the allowed size.",
    422: "The request could not be processed.",
    429: "Request limit reached. Please try again later.",
    500: "An internal server error occurred.",
    502: "An external service returned an invalid response.",
    503: "The service is temporarily unavailable.",
    504: "The server took too long to respond.",
  };

  return messages[status] || `Request failed (${status})`;
}

/* ========================================
   Query Parameter Builder
   ======================================== */

export function buildQuery(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => {
        query.append(key, String(item));
      });

      return;
    }

    query.set(key, String(value));
  });

  const result = query.toString();

  return result ? `?${result}` : "";
}

/* ========================================
   Response Parser
   ======================================== */


async function parseResponse(response) {
  if (
    response.status === 204 ||
    response.status === 205
  ) {
    return null;
  }

  const contentType = (
    response.headers.get("content-type") || ""
  ).toLowerCase();

  const text = await response.text();

  if (!text.trim()) {
    return null;
  }

  const isJSON =
    contentType.includes("application/json") ||
    contentType.includes("+json");

  if (isJSON) {
    try {
      return JSON.parse(text);
    } catch {
      // Preserve HTTP error status even if an
      // external server returns malformed JSON.
      if (!response.ok) {
        return null;
      }

      throw new ApiError(
        "The server returned an invalid JSON response.",
        {
          status: response.status,
          code: "INVALID_RESPONSE",
        }
      );
    }
  }

  if (!response.ok) {
    return null;
  }

  return text;
}


/* ========================================
   Session Expiration
   ======================================== */

function handleSessionExpired(requestToken) {
  // Do not clear a newer session because
  // an older request returned HTTP 401.

  if (!requestToken || getToken() !== requestToken) {
    return;
  }

  clearToken();

  window.dispatchEvent(
    new CustomEvent(SESSION_EXPIRED_EVENT)
  );
}

export function onSessionExpired(callback) {
  window.addEventListener(
    SESSION_EXPIRED_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      SESSION_EXPIRED_EVENT,
      callback
    );
  };
}

/* ========================================
   Central Request Function

   Compatible with existing request() calls.
   ======================================== */

export async function request(path, options = {}) {
  const {
    auth = true,
    handleUnauthorized = true,
    headers: customHeaders,
    body,
    ...fetchOptions
  } = options;


  if (
  typeof path !== "string" ||
  !path.startsWith("/") ||
  path.startsWith("//") ||
  path.includes("\\") ||
  /[\u0000-\u0020\u007f]/.test(path) ||
  path.includes("#")
) {
  throw new ApiError("Invalid API endpoint", {
    code: "INVALID_ENDPOINT",
  });
}

const endpoint = new URL(`${API_BASE_URL}${path}`);
const base = new URL(API_BASE_URL);

if (
  endpoint.origin !== base.origin ||
  !endpoint.pathname.startsWith(
    `${base.pathname.replace(/\/+$/, "")}/`
  )
) {
  throw new ApiError("Invalid API endpoint", {
    code: "INVALID_ENDPOINT",
  });
}

  

  const token = auth ? getToken() : null;

  const headers = new Headers(customHeaders || {});

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  // Authorization is managed exclusively by this service.
headers.delete("Authorization");

if (auth && token) {
  headers.set("Authorization", `Bearer ${token}`);
}

  let requestBody = body;

  const isFormData =
    typeof FormData !== "undefined" &&
    body instanceof FormData;

  const isPlainObject =
    body !== null &&
    typeof body === "object" &&
    (
      Object.getPrototypeOf(body) === Object.prototype ||
      Array.isArray(body)
    );

  if (isPlainObject) {
    requestBody = JSON.stringify(body);
  }

  if (
    !isFormData &&
    typeof requestBody === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  let response;


try {
  response = await fetch(endpoint.href, {
    ...fetchOptions,

    // Avoid caching sensitive authenticated responses.
    cache: "no-store",

    // API endpoints should not redirect requests.
    redirect: "error",

    headers,
    body: requestBody,
  });
} catch (error) {
  if (isRequestCancelled(error)) {
    throw error;
  }

  if (fetchOptions.signal?.aborted) {
    throw new DOMException(
      "Request cancelled",
      "AbortError"
    );
  }

  throw new ApiError(
    "Unable to connect to the DevLens server. Check your connection and backend server.",
    {
      code: "NETWORK_ERROR",
    }
  );
}



  if (
    response.status === 401 &&
    auth &&
    handleUnauthorized
  ) {
    handleSessionExpired(token);
  }

  const data = await parseResponse(response);

  if (!response.ok) {
    throw new ApiError(
      getErrorMessage(response.status, data),
      {
        status: response.status,

        code:
          data?.code ||
          `HTTP_${response.status}`,

        details:
          data?.details ||
          data?.errors ||
          null,

        retryAfter:
          response.headers.get("Retry-After"),
      }
    );
  }

  return data;
}

/* ========================================
   HTTP Method Helpers
   ======================================== */

export function get(path, params = {}, options = {}) {
  return request(
    `${path}${buildQuery(params)}`,
    {
      ...options,
      method: "GET",
    }
  );
}

export function post(path, body = {}, options = {}) {
  return request(path, {
    ...options,
    method: "POST",
    body,
  });
}

export function put(path, body = {}, options = {}) {
  return request(path, {
    ...options,
    method: "PUT",
    body,
  });
}

export function patch(path, body = {}, options = {}) {
  return request(path, {
    ...options,
    method: "PATCH",
    body,
  });
}

export function remove(path, options = {}) {
  return request(path, {
    ...options,
    method: "DELETE",
  });
}

/* ========================================
   Resource Path Helpers
   ======================================== */

function resourceId(id) {
  if (
    typeof id !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(id)
  ) {
    throw new ApiError("Invalid resource ID", {
      status: 400,
      code: "INVALID_RESOURCE_ID",
    });
  }

  return encodeURIComponent(id);
}

function repositoryPath(id, suffix = "") {
  return `/repositories/${resourceId(id)}${suffix}`;
}

/* ========================================
   Authentication API
   ======================================== */


export const authAPI = {
  login(credentials, options = {}) {
    return post("/auth/login", credentials, {
      ...options,
      auth: false,
      handleUnauthorized: false,
    });
  },

  register(userData, options = {}) {
    return post("/auth/register", userData, {
      ...options,
      auth: false,
      handleUnauthorized: false,
    });
  },

  me(options = {}) {
    return get("/auth/me", {}, {
      ...options,
      auth: true,
    });
  },

  forgotPassword(email, options = {}) {
    return post(
      "/auth/forgot-password",
      { email },
      {
        ...options,
        auth: false,
        handleUnauthorized: false,
      }
    );
  },

  resetPassword(data, options = {}) {
    return post("/auth/reset-password", data, {
      ...options,
      auth: false,
      handleUnauthorized: false,
    });
  },

  logout() {
    clearToken();
  },
};



/* ========================================
   User Profile API
   ======================================== */

export const userAPI = {
  getProfile(options = {}) {
    return get("/users/profile", {}, {
      ...options,
      auth: true,
    });
  },

  updateProfile(data, options = {}) {
    return put("/users/profile", data, {
      ...options,
      auth: true,
    });
  },

  changePassword(data, options = {}) {
  return put("/users/change-password", data, {
    ...options,
    auth: true,
    handleUnauthorized: true,
  });
},
};



/* ========================================
   Repository Management API
   ======================================== */

export const repositoryAPI = {
  getAll(options = {}) {
    return get(
      "/repositories",
      {},
      options
    );
  },

  getDashboard(options = {}) {
    return get(
      "/repositories/dashboard",
      {},
      options
    );
  },

  /* ========================================
     AI Provider Availability
     ======================================== */

  getAIAvailability(options = {}) {
    return get(
      "/repositories/ai-availability",
      {},
      {
        ...options,
        cache: "no-store",
      }
    );
  },

  /* ========================================
     Start Repository Analysis
     ======================================== */

  analyze(githubUrl, settings = {}, options = {}) {
    return post(
      "/repositories/analyze",
      {
        ...settings,
        githubUrl,
      },
      options
    );
  },

  /* ========================================
     Reanalyze Repository
     ======================================== */

  reanalyze(id, settings = {}, options = {}) {
    return post(
      repositoryPath(id, "/reanalyze"),
      {
        ...settings,
        forceRefresh: true,
      },
      options
    );
  },

  /* ========================================
     Resume Incomplete AI Analysis
     ======================================== */

  resume(id, options = {}) {
    return post(
      repositoryPath(id, "/resume"),
      {},
      options
    );
  },

  /* ========================================
     Repository Analysis History
     ======================================== */

  getHistory(id, params = {}, options = {}) {
    return get(
      repositoryPath(id, "/history"),
      params,
      options
    );
  },

  /* ========================================
     Delete Repository
     ======================================== */

  delete(id, options = {}) {
    return remove(
      repositoryPath(id),
      options
    );
  },
};




/* ========================================
   Analysis Reports API
   ======================================== */

export const analysisAPI = {
  getAll(params = {}, options = {}) {
    return get(
      "/repositories/reviews",
      params,
      options
    );
  },

  getById(id, options = {}) {
    return get(
      repositoryPath(id),
      {},
      options
    );
  },

  getOverview(id, options = {}) {
    return get(
      repositoryPath(id, "/overview"),
      {},
      options
    );
  },

  getFindings(id, filters = {}, options = {}) {
    return get(
      repositoryPath(id, "/findings"),
      filters,
      options
    );
  },

  getSecurity(id, options = {}) {
    return get(
      repositoryPath(id, "/security"),
      {},
      options
    );
  },

  getRoadmap(id, options = {}) {
    return get(
      repositoryPath(id, "/roadmap"),
      {},
      options
    );
  },

  getReadiness(id, options = {}) {
    return get(
      repositoryPath(id, "/readiness"),
      {},
      options
    );
  },

  getReport(id, params = {}, options = {}) {
    return get(
      repositoryPath(id, "/report"),
      params,
      options
    );
  },

  delete(id, options = {}) {
    return remove(
      `/repositories/reviews/${resourceId(id)}`,
      options
    );
  },
};

/* ========================================
   Source Code Explorer API

   Language-independent source access.
   ======================================== */

export const sourceAPI = {
  getFiles(id, filters = {}, options = {}) {
    return get(
      repositoryPath(id, "/files"),
      filters,
      options
    );
  },

  getTree(id, options = {}) {
    return get(
      repositoryPath(id, "/files/tree"),
      {},
      options
    );
  },

  getFile(id, path, options = {}) {
    return get(
      repositoryPath(id, "/file"),
      { path },
      options
    );
  },

  getExplanation(id, path, options = {}) {
    return get(
      repositoryPath(id, "/file/explanation"),
      { path },
      options
    );
  },

  getFunctions(id, path, options = {}) {
    return get(
      repositoryPath(id, "/file/functions"),
      { path },
      options
    );
  },

  getLanguages(id, options = {}) {
    return get(
      repositoryPath(id, "/languages"),
      {},
      options
    );
  },
};

/* ========================================
   Architecture API
   ======================================== */

export const architectureAPI = {
  getArchitecture(id, options = {}) {
    return get(
      repositoryPath(id, "/architecture"),
      {},
      options
    );
  },

  getEndpoints(id, options = {}) {
    return get(
      repositoryPath(id, "/endpoints"),
      {},
      options
    );
  },

  getDependencies(id, options = {}) {
    return get(
      repositoryPath(id, "/dependencies"),
      {},
      options
    );
  },
};

/* ========================================
   Execution Flow API
   ======================================== */

export const executionAPI = {
  getFlows(id, options = {}) {
    return get(
      repositoryPath(id, "/execution-flow"),
      {},
      options
    );
  },

  getFlow(id, flowId, options = {}) {
    if (
      typeof flowId !== "string" ||
      !flowId.trim()
    ) {
      throw new ApiError("Invalid execution flow ID", {
        status: 400,
        code: "INVALID_FLOW_ID",
      });
    }

    return get(
      repositoryPath(
        id,
        `/execution-flow/${encodeURIComponent(flowId)}`
      ),
      {},
      options
    );
  },
};

/* ========================================
   Report Export Utilities
   ======================================== */

export function downloadFile(
  content,
  filename,
  mimeType = "text/plain;charset=utf-8"
) {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], {
          type: mimeType,
        });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function downloadJSON(data, filename) {
  downloadFile(
    JSON.stringify(data, null, 2),
    filename,
    "application/json;charset=utf-8"
  );
}

export function downloadMarkdown(content, filename) {
  downloadFile(
    content,
    filename,
    "text/markdown;charset=utf-8"
  );
}

export const reportAPI = {
  getReport(id, options = {}) {
    return analysisAPI.getReport(
      id,
      { includeSource: false },
      options
    );
  },

  async downloadJSON(
    id,
    {
      includeSource = false,
      filename = `devlens-report-${id}.json`,
      signal,
    } = {}
  ) {
    const data = await analysisAPI.getReport(
      id,
      { includeSource },
      { signal }
    );

    downloadJSON(data, filename);

    return data;
  },
};

/* ========================================
   Request Cancellation
   ======================================== */

export function createRequestController() {
  return new AbortController();
}

export function isRequestCancelled(error) {
  return error?.name === "AbortError";
}

/* ========================================
   API Error Classification
   ======================================== */

export function isNetworkError(error) {
  return error?.code === "NETWORK_ERROR";
}

export function isUnauthorizedError(error) {
  return error?.status === 401;
}

export function isRateLimitError(error) {
  return error?.status === 429;
}

export function isNotFoundError(error) {
  return error?.status === 404;
}

/* ========================================
   Central API Export
   ======================================== */

export const api = {
  request,
  get,
  post,
  put,
  patch,
  remove,

  auth: authAPI,
  users: userAPI,
  repositories: repositoryAPI,
  analysis: analysisAPI,
  source: sourceAPI,
  architecture: architectureAPI,
  execution: executionAPI,
  reports: reportAPI,
};



export default api;
