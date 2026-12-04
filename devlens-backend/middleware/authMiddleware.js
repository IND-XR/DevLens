
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import User from "../models/User.js";

/* ========================================
   Authentication Configuration
   ======================================== */

const ALLOWED_JWT_ALGORITHMS = ["HS256"];

/* ========================================
   Extract Bearer Token
   ======================================== */

function extractBearerToken(req) {
  const authorization =
    req.headers.authorization;

  if (typeof authorization !== "string") {
    return null;
  }

  const match = authorization
    .trim()
    .match(/^Bearer\s+(\S+)$/i);

  return match ? match[1] : null;
}

/* ========================================
   Token Version Validation
   ======================================== */

function isValidTokenVersion(version) {
  return (
    Number.isSafeInteger(version) &&
    version >= 0
  );
}

/* ========================================
   Safe Authenticated User
   ======================================== */

function formatAuthenticatedUser(user) {
  return {
    _id: user._id,
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/* ========================================
   Authentication Middleware
   ======================================== */

export async function requireAuth(
  req,
  res,
  next
) {
  try {
    /* Extract authorization token */

    const token = extractBearerToken(req);

    if (!token) {
  return res.status(401).json({
    error: "Authentication required",
    code: "AUTH_REQUIRED",
  });
}

    /* Validate server configuration */

    const secret = process.env.JWT_SECRET;

    if (
      typeof secret !== "string" ||
      !secret.trim()
    ) {
      return next(
        new Error(
          "Authentication is not configured"
        )
      );
    }

    /* Verify JWT signature and expiration */

    let payload;

    try {
      payload = jwt.verify(
        token,
        secret,
        {
          algorithms:
            ALLOWED_JWT_ALGORITHMS,
        }
      );
    } catch (error) {
  const expired =
    error.name === "TokenExpiredError";

  return res.status(401).json({
    error: expired
      ? "Your session has expired. Please log in again."
      : "Invalid authentication token",

    code: expired
      ? "TOKEN_EXPIRED"
      : "INVALID_TOKEN",
  });
}
    /* Validate token payload */

    if (
      !payload ||
      typeof payload !== "object" ||
      typeof payload.userId !== "string" ||
      !mongoose.isObjectIdOrHexString(
        payload.userId
      ) ||
      typeof payload.exp !== "number"
    ) {
     return res.status(401).json({
  error: "Invalid authentication token",
  code: "INVALID_TOKEN",
});
    }

    /* Support existing legacy tokens */

    const tokenVersion =
      payload.tokenVersion === undefined
        ? 0
        : payload.tokenVersion;

    if (!isValidTokenVersion(tokenVersion)) {
  return res.status(401).json({
    error: "Invalid session version",
    code: "INVALID_TOKEN",
  });
}

    /* Retrieve current user */

    const user = await User.findById(
      payload.userId
    ).select(
      "name email createdAt updatedAt +tokenVersion"
    );

    if (!user) {
  return res.status(401).json({
    error: "User account not found",
    code: "SESSION_REVOKED",
  });
}

    /* Validate stored token version */

    const currentTokenVersion =
      user.tokenVersion ?? 0;

    if (
      !isValidTokenVersion(
        currentTokenVersion
      )
    ) {
      return next(
        new Error(
          "Invalid stored session version"
        )
      );
    }

    /* Reject revoked sessions */

    if (
      tokenVersion !== currentTokenVersion
    ) {
      return res.status(401).json({
        error:
          "Your session is no longer valid. Please log in again.",
        code: "SESSION_REVOKED",
      });
    }

    /* Attach safe user information */

    req.user =
      formatAuthenticatedUser(user);

    /* Continue to protected route */

    return next();

  } catch (error) {
    return next(error);
  }
}
