
/* ========================================
   DevLens Centralized Error Middleware
   ======================================== */

const PUBLIC_ERROR_MESSAGES = {
  400: "Invalid request",
  401: "Authentication required",
  403: "Access denied",
  404: "Requested resource not found",
  409: "Resource already exists",
  413: "Request is too large",
  422: "Unable to process the request",
  429: "Too many requests. Please try again later.",
  500: "Something went wrong",
  502: "An external service is temporarily unavailable",
  503: "Service temporarily unavailable",
  504: "An external service request timed out",
};

/* ========================================
   Public Application Error Codes
   ======================================== */

const PUBLIC_ERROR_CODES = new Set([
  "SESSION_REVOKED",
  "GROQ_REQUEST_TOO_LARGE",
  "AI_UNAVAILABLE",
  "AI_RATE_LIMITED",
  "AI_QUOTA_EXCEEDED",
  "ANALYSIS_QUEUE_FULL",
  "ANALYSIS_LIMIT_REACHED",
]);

/* ========================================
   HTTP Status Validation
   ======================================== */

function getStatusCode(error) {
  const status =
    error?.statusCode ??
    error?.status ??
    500;

  if (
    Number.isInteger(status) &&
    status >= 400 &&
    status <= 599
  ) {
    return status;
  }

  return 500;
}

/* ========================================
   Safe Public Error Code
   ======================================== */

function getPublicErrorCode(error) {
  if (
    typeof error?.code === "string" &&
    PUBLIC_ERROR_CODES.has(error.code)
  ) {
    return error.code;
  }

  return null;
}

/* ========================================
   Safe Error Logging
   ======================================== */

function logError(error, req, statusCode) {
  const logData = {
    timestamp: new Date().toISOString(),

    method: req.method,

    route:
      req.route?.path ||
      "unmatched-route",

    statusCode,

    errorName:
      typeof error?.name === "string" &&
      /^[a-zA-Z0-9_]{1,80}$/.test(error.name)
        ? error.name
        : "Error",

    errorCode:
      getPublicErrorCode(error) ||
      undefined,
  };

  if (statusCode >= 500) {
    console.error(
      "[DevLens Error]",
      logData
    );
  } else {
    console.warn(
      "[DevLens Request Error]",
      logData
    );
  }
}

/* ========================================
   Normalize Error Response
   ======================================== */

function normalizeError(error) {
  /* MongoDB duplicate key */

  if (error?.code === 11000) {
    return {
      statusCode: 409,
      message:
        "Email or repository already exists",
      code: "DUPLICATE_RESOURCE",
    };
  }

  /* Mongoose validation errors */

  if (error?.name === "ValidationError") {
    return {
      statusCode: 400,
      message:
        "One or more submitted fields are invalid",
      code: "VALIDATION_ERROR",
    };
  }

  /* Invalid MongoDB ObjectId */

  if (error?.name === "CastError") {
    return {
      statusCode: 400,
      message:
        "Invalid resource identifier or field value",
      code: "INVALID_IDENTIFIER",
    };
  }

  /* Malformed JSON request */

  if (
    error?.type === "entity.parse.failed"
  ) {
    return {
      statusCode: 400,
      message: "Invalid JSON request body",
      code: "INVALID_JSON",
    };
  }

  /* Request body too large */

  if (
    error?.type === "entity.too.large"
  ) {
    return {
      statusCode: 413,
      message: "Request body is too large",
      code: "REQUEST_TOO_LARGE",
    };
  }

  /* Expired JWT */

  if (
    error?.name === "TokenExpiredError"
  ) {
    return {
      statusCode: 401,
      message:
        "Your session has expired. Please log in again.",
      code: "TOKEN_EXPIRED",
    };
  }

  /* Invalid JWT */

  if (
    error?.name === "JsonWebTokenError" ||
    error?.name === "NotBeforeError"
  ) {
    return {
      statusCode: 401,
      message:
        "Invalid authentication token",
      code: "INVALID_TOKEN",
    };
  }

  /* General application errors */

  const statusCode = getStatusCode(error);

  const publicCode =
    getPublicErrorCode(error);

  const message =
    PUBLIC_ERROR_MESSAGES[statusCode] ||
    (
      statusCode >= 500
        ? "Something went wrong"
        : "Unable to process the request"
    );

  return {
    statusCode,
    message,
    code: publicCode,
  };
}

/* ========================================
   Centralized Express Error Middleware
   ======================================== */

export function errorMiddleware(
  err,
  req,
  res,
  next
) {
  /* Response has already started */

  if (res.headersSent) {
    return next(err);
  }

  const normalized = normalizeError(err);

  const {
    statusCode,
    message,
    code,
  } = normalized;

  /* Safe server-side logging */

  logError(
    err,
    req,
    statusCode
  );

  /* Consistent API response */

  const response = {
    error: message,
  };

  if (code) {
    response.code = code;
  }

  return res
    .status(statusCode)
    .json(response);
}
