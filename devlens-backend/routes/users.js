
import express from "express";
import rateLimit from "express-rate-limit";

import User, {
  hashPassword,
  isValidPassword,
} from "../models/User.js";

import { requireAuth } from "../middleware/authMiddleware.js";

import MongoRateLimitStore from "../services/mongoRateLimitStore.js";

const router = express.Router();

/* ========================================
   Authentication Protection
   ======================================== */

router.use(requireAuth);

/* ========================================
   Distributed Rate Limiting
   ======================================== */

function createUserRateLimiter(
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

    keyGenerator: (req) => {
      return String(req.user._id);
    },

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
   Profile Update Rate Limiter
   ======================================== */

const profileUpdateLimiter =
  createUserRateLimiter(
    "user-profile",
    20,
    "Too many profile update requests. Please try again later."
  );

/* ========================================
   Password Change Rate Limiter
   ======================================== */

const passwordChangeLimiter =
  createUserRateLimiter(
    "user-password",
    5,
    "Too many password change attempts. Please try again later."
  );

/* ========================================
   Utility Functions
   ======================================== */

function formatUser(user) {
  return {
    _id: user._id,
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function isValidName(name) {
  return (
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.trim().length <= 80
  );
}

/* ========================================
   GET /api/users/profile
   ======================================== */

router.get("/profile", (req, res) => {
  return res.json({
    user: formatUser(req.user),
  });
});

/* ========================================
   PUT /api/users/profile
   ======================================== */

router.put(
  "/profile",
  profileUpdateLimiter,

  async (req, res, next) => {
    try {
      const { name } = req.body || {};

      if (!isValidName(name)) {
        return res.status(400).json({
          error:
            "Name must contain between 1 and 80 characters",
        });
      }

      const user = await User.findByIdAndUpdate(
        req.user._id,
        {
          $set: {
            name: name.trim(),
          },
        },
        {
          new: true,
          runValidators: true,
        }
      ).select(
        "name email createdAt updatedAt"
      );

      if (!user) {
        return res.status(404).json({
          error: "User account not found",
        });
      }

      return res.json({
        user: formatUser(user),
      });
    } catch (error) {
      next(error);
    }
  }
);

/* ========================================
   PUT /api/users/change-password
   ======================================== */

router.put(
  "/change-password",
  passwordChangeLimiter,

  async (req, res, next) => {
    try {
      const {
        currentPassword,
        newPassword,
      } = req.body || {};

      /* Validate current password */

      if (
        typeof currentPassword !== "string" ||
        currentPassword.length === 0 ||
        Buffer.byteLength(
          currentPassword,
          "utf8"
        ) > 72
      ) {
        return res.status(400).json({
          error:
            "A valid current password is required",
        });
      }

      /* Validate new password */

      if (!isValidPassword(newPassword)) {
        return res.status(400).json({
          error:
            "New password must contain at least 8 characters and at most 72 UTF-8 bytes",
        });
      }

      /* Prevent password reuse */

      if (currentPassword === newPassword) {
        return res.status(400).json({
          error:
            "New password must be different from your current password",
        });
      }

      /* Retrieve authenticated user */

      const user = await User.findById(
        req.user._id
      ).select("+password +tokenVersion");

      if (!user) {
        return res.status(404).json({
          error: "User account not found",
        });
      }

      /* Verify current password */

      const isCurrentPasswordValid =
        await user.comparePassword(
          currentPassword
        );

      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          error: "Current password is incorrect",
          code: "INCORRECT_CURRENT_PASSWORD",
        });
      }

      /* Hash the new password exactly once */

      const hashedPassword =
        await hashPassword(newPassword);

      /* Atomically update password and revoke reset tokens */

      const result = await User.updateOne(
        {
          _id: user._id,
          password: user.password,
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

      if (result.matchedCount !== 1) {
        return res.status(409).json({
          error:
            "Your password has changed. Please try again.",
          code: "PASSWORD_UPDATE_CONFLICT",
        });
      }

      return res.json({
        message: "Password updated",
      });
    } catch (error) {
      next(error);
    }
  }
);

/* ========================================
   Export Router
   ======================================== */

export default router;
