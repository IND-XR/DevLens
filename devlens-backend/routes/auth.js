
import express from "express";
import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import MongoRateLimitStore from "../services/mongoRateLimitStore.js";

import User, {
  hashPassword,
  isValidPassword,
} from "../models/User.js";

import { requireAuth } from "../middleware/authMiddleware.js";

import {
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from "../services/passwordResetEmail.js";

/* ========================================
   Configuration
   ======================================== */

export const PASSWORD_RESET_TTL_MS =
  60 * 60 * 1000;

const PASSWORD_RESET_MESSAGE =
  "If an account exists and email delivery succeeds, a password reset link will be sent.";

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ========================================
   Input Validation
   ======================================== */

function normalizeEmail(value) {
  return typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
}

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    EMAIL_PATTERN.test(email)
  );
}

function isValidName(name) {
  return (
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.trim().length <= 80
  );
}

/* ========================================
   Rate Limiting
   ======================================== */


/* ========================================
   Distributed Authentication Rate Limiting
   ======================================== */

function createAuthRateLimiter(
  namespace,
  limit,
  message
) {
  const useMongoStore =
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production" ||
    process.env.DISTRIBUTED_RATE_LIMIT === "true";

  return rateLimit({
    windowMs: 15 * 60 * 1000,

    limit,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
      error: message,
    },

    ...(useMongoStore
      ? {
          store: new MongoRateLimitStore(
            namespace
          ),
        }
      : {}),
  });
}


/* ========================================
   Password Reset Token
   ======================================== */

export function hashPasswordResetToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

function createPasswordResetToken() {
  return randomBytes(32).toString("hex");
}

/* ========================================
   Frontend Application URL
   ======================================== */

function getApplicationUrl() {
  const configuredUrl =
    process.env.APP_URL?.trim() ||
    process.env.CLIENT_URL
      ?.split(",")[0]
      ?.trim() ||
    "http://localhost:5173";

  const url = new URL(configuredUrl);

  if (
    !["http:", "https:"].includes(
      url.protocol
    ) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  ) {
    throw new Error(
      "Invalid frontend application URL"
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      "Production APP_URL must use HTTPS"
    );
  }

  return url.origin;
}

/* ========================================
   Authentication Token
   ======================================== */

function createAuthToken(user) {
  const secret = process.env.JWT_SECRET;

  if (
    typeof secret !== "string" ||
    !secret.trim()
  ) {
    throw new Error(
      "Authentication is not configured"
    );
  }

  const tokenVersion =
    user.tokenVersion ?? 0;

  if (
    !Number.isSafeInteger(tokenVersion) ||
    tokenVersion < 0
  ) {
    throw new Error(
      "Invalid user session version"
    );
  }

  return jwt.sign(
    {
      userId: String(user._id),
      tokenVersion,
    },
    secret,
    {
      expiresIn: "7d",
      algorithm: "HS256",
    }
  );
}

/* ========================================
   Safe User Response
   ======================================== */

function formatUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
  };
}

/* ========================================
   Authentication Router
   ======================================== */

export function createAuthRouter({
  UserModel = User,
  emailConfigured =
    isPasswordResetEmailConfigured,
  sendResetEmail =
    sendPasswordResetEmail,
} = {}) {
  const router = express.Router();

  /* ========================================
     POST /api/auth/register
     ======================================== */

  router.post(
    "/register",

    createAuthRateLimiter(
        "auth-register",
      10,
      "Too many registration attempts. Please try again later."
    ),

    async (req, res, next) => {
      try {
        const {
          name,
          email: rawEmail,
          password,
        } = req.body || {};

        const email =
          normalizeEmail(rawEmail);

        if (
          !isValidName(name) ||
          !isValidEmail(email) ||
          !isValidPassword(password)
        ) {
          return res.status(400).json({
            error:
              "A valid name of up to 80 characters, valid email and password of at least 8 characters and at most 72 UTF-8 bytes are required",
          });
        }

        const user =
          await UserModel.create({
            name: name.trim(),
            email,
            password,
          });

        return res.status(201).json({
          token: createAuthToken(user),
          user: formatUser(user),
        });
      } catch (error) {
        if (error.code === 11000) {
          return res.status(409).json({
            error:
              "Unable to register with this email address",
          });
        }

        return next(error);
      }
    }
  );

  /* ========================================
     POST /api/auth/login
     ======================================== */

  router.post(
    "/login",

    createAuthRateLimiter(
      "auth-login",
      20,
      "Too many login attempts. Please try again later."
    ),

    async (req, res, next) => {
      try {
        const {
          email: rawEmail,
          password,
        } = req.body || {};

        const email =
          normalizeEmail(rawEmail);

        if (
          !isValidEmail(email) ||
          typeof password !== "string" ||
          password.length === 0 ||
          Buffer.byteLength(
            password,
            "utf8"
          ) > 72
        ) {
          return res.status(401).json({
            error:
              "Invalid email or password",
          });
        }

        const user = await UserModel
          .findOne({ email })
          .select(
            "+password +tokenVersion"
          );

        const isPasswordValid =
          user &&
          (await user.comparePassword(
            password
          ));

        if (!isPasswordValid) {
          return res.status(401).json({
            error:
              "Invalid email or password",
          });
        }

        return res.json({
          token: createAuthToken(user),
          user: formatUser(user),
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  /* ========================================
     POST /api/auth/forgot-password
     ======================================== */

  router.post(
    "/forgot-password",

    createAuthRateLimiter(
      "auth-forgot-password",
      5,
      "Too many password recovery requests. Please try again later."
    ),

    async (req, res, next) => {
      try {
        const email = normalizeEmail(
          req.body?.email
        );

        if (!isValidEmail(email)) {
          return res.status(400).json({
            error:
              "A valid email is required",
          });
        }

        if (!emailConfigured()) {
          return res.status(503).json({
            error:
              "Password recovery is temporarily unavailable. Please try again later.",
          });
        }

        const applicationUrl =
          getApplicationUrl();

        const user =
          await UserModel.findOne({
            email,
          });

        if (user) {
          const token =
            createPasswordResetToken();

          const tokenHash =
            hashPasswordResetToken(token);

          user.passwordResetTokenHash =
            tokenHash;

          user.passwordResetExpiresAt =
            new Date(
              Date.now() +
                PASSWORD_RESET_TTL_MS
            );

          await user.save();

          const resetUrl = new URL(
            "/reset-password",
            applicationUrl
          );

          resetUrl.searchParams.set(
            "token",
            token
          );

          try {
            await sendResetEmail(
              user.email,
              resetUrl.toString()
            );
          } catch (error) {
            try {
              await UserModel.updateOne(
                {
                  _id: user._id,
                  passwordResetTokenHash:
                    tokenHash,
                },
                {
                  $unset: {
                    passwordResetTokenHash: 1,
                    passwordResetExpiresAt: 1,
                  },
                }
              );
            } catch (cleanupError) {
              console.error(
                "Unable to clear an unsent password reset token",
                cleanupError.name ||
                  "unknown error"
              );
            }

            console.error(
              "Password reset email delivery failed",
              error.code ||
                error.name ||
                "unknown error"
            );
          }
        }

        return res.status(202).json({
          message: PASSWORD_RESET_MESSAGE,
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  /* ========================================
     POST /api/auth/reset-password
     ======================================== */

  router.post(
    "/reset-password",

    createAuthRateLimiter(
        "auth-reset-password",
      10,
      "Too many password reset attempts. Please try again later."
    ),

    async (req, res, next) => {
      try {
        const {
          token,
          password,
        } = req.body || {};

        if (
          typeof token !== "string" ||
          !/^[a-f0-9]{64}$/i.test(token) ||
          !isValidPassword(password)
        ) {
          return res.status(400).json({
            error:
              "A valid reset token and a password of at least 8 characters and at most 72 UTF-8 bytes are required",
          });
        }

        const hashedPassword =
          await hashPassword(password);

        /*
         * Atomic password reset:
         * 1. Validate reset token.
         * 2. Validate expiration.
         * 3. Update password.
         * 4. Revoke existing JWT sessions.
         * 5. Remove used reset token.
         */

        const user =
          await UserModel.findOneAndUpdate(
            {
              passwordResetTokenHash:
                hashPasswordResetToken(
                  token
                ),

              passwordResetExpiresAt: {
                $gt: new Date(),
              },
            },
            {
              $set: {
                password: hashedPassword,
              },

              $inc: {
                tokenVersion: 1,
              },

              $unset: {
                passwordResetTokenHash: 1,
                passwordResetExpiresAt: 1,
              },
            },
            {
              runValidators: true,
            }
          );

        if (!user) {
          return res.status(400).json({
            error:
              "This password reset link is invalid or has expired",
          });
        }

        return res.json({
          message:
            "Password has been reset. You can now log in.",
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  /* ========================================
     GET /api/auth/me
     ======================================== */

  router.get(
    "/me",
    requireAuth,

    (req, res) => {
      return res.json({
        user: req.user,
      });
    }
  );

  return router;
}

/* ========================================
   Export Router
   ======================================== */

export default createAuthRouter();
