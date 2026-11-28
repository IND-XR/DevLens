import express from "express";
import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";

import User, { hashPassword } from "../models/User.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from "../services/passwordResetEmail.js";

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const PASSWORD_RESET_MESSAGE =
  "If an account exists and email delivery succeeds, a password reset link will be sent.";

export function hashPasswordResetToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function createPasswordResetToken() {
  return randomBytes(32).toString("hex");
}

function createAuthToken(user) {
  return jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function formatUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

export function createAuthRouter({
  UserModel = User,
  emailConfigured = isPasswordResetEmailConfigured,
  sendResetEmail = sendPasswordResetEmail,
} = {}) {
  const router = express.Router();

  router.post("/register", async (req, res, next) => {
    try {
      const { name, email, password } = req.body;

      const hasValidName = Boolean(name?.trim());
      const hasValidEmail = /^\S+@\S+\.\S+$/.test(email || "");
      const hasValidPassword =
        typeof password === "string" && password.length >= 8;

      if (!hasValidName || !hasValidEmail || !hasValidPassword) {
        return res.status(400).json({
          error:
            "Name, valid email and an 8-character password are required",
        });
      }

      const user = await UserModel.create({ name, email, password });

      res.status(201).json({
        token: createAuthToken(user),
        user: formatUser(user),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await UserModel
        .findOne({ email })
        .select("+password");

      const isPasswordValid =
        user &&
        await user.comparePassword(password || "");

      if (!isPasswordValid) {
        return res.status(401).json({
          error: "Invalid email or password",
        });
      }

      res.json({
        token: createAuthToken(user),
        user: formatUser(user),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    "/forgot-password",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 5,
      standardHeaders: true,
      legacyHeaders: false,
    }),
    async (req, res, next) => {
      try {
        const email =
          typeof req.body?.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

        if (!/^\S+@\S+\.\S+$/.test(email)) {
          return res.status(400).json({ error: "A valid email is required" });
        }

        if (!emailConfigured()) {
          return res.status(503).json({
            error:
              "Password recovery email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and EMAIL_FROM using an SMTP email provider.",
          });
        }

        const user = await UserModel.findOne({ email });
        if (user) {
          const token = createPasswordResetToken();
          const tokenHash = hashPasswordResetToken(token);
          user.passwordResetTokenHash = tokenHash;
          user.passwordResetExpiresAt = new Date(
            Date.now() + PASSWORD_RESET_TTL_MS
          );
          await user.save();

          const clientUrl = (
            process.env.CLIENT_URL || "http://localhost:5173"
          ).replace(/\/+$/, "");

          try {
            await sendResetEmail(
              user.email,
              `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`
            );
          } catch (error) {
            try {
              await UserModel.updateOne(
                { _id: user._id, passwordResetTokenHash: tokenHash },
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
                cleanupError.name || "unknown error"
              );
            }
            console.error(
              "Password reset email delivery failed",
              error.code || error.name || "unknown error"
            );
          }
        }

        res.status(202).json({ message: PASSWORD_RESET_MESSAGE });
      } catch (error) {
        next(error);
      }
    }
  );

  router.post(
    "/reset-password",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: true,
      legacyHeaders: false,
    }),
    async (req, res, next) => {
      try {
        const { token, password } = req.body || {};

        if (
          typeof token !== "string" ||
          !/^[a-f0-9]{64}$/i.test(token) ||
          typeof password !== "string" ||
          password.length < 8
        ) {
          return res.status(400).json({
            error:
              "A valid reset token and a password of at least 8 characters are required",
          });
        }

        const user = await UserModel.findOneAndUpdate(
          {
            passwordResetTokenHash: hashPasswordResetToken(token),
            passwordResetExpiresAt: { $gt: new Date() },
          },
          {
            $set: { password: await hashPassword(password) },
            $unset: {
              passwordResetTokenHash: 1,
              passwordResetExpiresAt: 1,
            },
          },
          { runValidators: true }
        );

        if (!user) {
          return res.status(400).json({
            error: "This password reset link is invalid or has expired",
          });
        }

        res.json({ message: "Password has been reset. You can now log in." });
      } catch (error) {
        next(error);
      }
    }
  );

  router.get("/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}

export default createAuthRouter();
