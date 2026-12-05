
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";

import { connectDatabase } from "./config/db.js";

import authRoutes from "./routes/auth.js";
import repositoryRoutes from "./routes/repositories.js";
import userRoutes from "./routes/users.js";

import { errorMiddleware } from "./middleware/errorMiddleware.js";

/* ========================================
   Application Configuration
   ======================================== */

const app = express();

const PORT = Number(process.env.PORT || 5000);

const IS_PRODUCTION =
  process.env.NODE_ENV === "production";

const IS_VERCEL =
  process.env.VERCEL === "1";

let server = null;
let isShuttingDown = false;

/* ========================================
   Environment Validation
   ======================================== */

function validateEnvironment() {
  if (
    !IS_VERCEL &&
    (
      !Number.isInteger(PORT) ||
      PORT < 1 ||
      PORT > 65535
    )
  ) {
    throw new Error("Invalid PORT configuration.");
  }

  const requiredVariables = [
    "MONGODB_URI",
    "JWT_SECRET",
  ];

  for (const variable of requiredVariables) {
    if (!process.env[variable]?.trim()) {
      throw new Error(
        `Missing environment variable: ${variable}`
      );
    }
  }

  if (IS_PRODUCTION || IS_VERCEL) {
    if (process.env.JWT_SECRET.trim().length < 32) {
      throw new Error(
        "Production JWT_SECRET must contain at least 32 characters."
      );
    }

    if (!process.env.CLIENT_URL?.trim()) {
      throw new Error(
        "CLIENT_URL is required in production."
      );
    }

    if (!process.env.APP_URL?.trim()) {
      throw new Error(
        "APP_URL is required in production."
      );
    }
  }
}

/* ========================================
   CORS Configuration
   ======================================== */

const allowedOrigins = [
  ...new Set(
    (
      process.env.CLIENT_URL ||
      "http://localhost:5173,http://localhost:4173"
    )
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  ),
];

function validateOrigin(value, name) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid ${name} configuration.`);
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    value !== url.origin
  ) {
    throw new Error(
      `${name} must be a valid origin without a trailing slash or path.`
    );
  }

  if (
    (IS_PRODUCTION || IS_VERCEL) &&
    url.protocol !== "https:"
  ) {
    throw new Error(
      `${name} must use HTTPS in production.`
    );
  }
}

function validateOrigins() {
  if (allowedOrigins.length === 0) {
    throw new Error(
      "At least one CORS origin is required."
    );
  }

  for (const origin of allowedOrigins) {
    validateOrigin(origin, "CLIENT_URL");
  }

  if (process.env.APP_URL?.trim()) {
    validateOrigin(
      process.env.APP_URL.trim(),
      "APP_URL"
    );
  }
}

/* ========================================
   Reverse Proxy Configuration
   ======================================== */

const trustProxyHops = Number(
  process.env.TRUST_PROXY_HOPS || 0
);

if (
  !Number.isInteger(trustProxyHops) ||
  trustProxyHops < 0
) {
  throw new Error(
    "Invalid TRUST_PROXY_HOPS configuration."
  );
}

app.set(
  "trust proxy",
  trustProxyHops > 0 ? trustProxyHops : false
);

/* ========================================
   Security Middleware
   ======================================== */

app.disable("x-powered-by");

app.use(helmet());

app.use(
  cors({
    origin: allowedOrigins,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    optionsSuccessStatus: 204,

    maxAge: 600,
  })
);

/* ========================================
   Request Parsing
   ======================================== */

app.use(
  express.json({
    limit: "100kb",
  })
);

/* ========================================
   Serverless Database Initialization
   ======================================== */

app.use(async (req, res, next) => {
  if (isShuttingDown) {
    res.set("Cache-Control", "no-store");

    return res.status(503).json({
      success: false,
      message: "Service temporarily unavailable.",
      code: "SERVICE_UNAVAILABLE",
    });
  }

  try {
    if (IS_VERCEL) {
      validateEnvironment();
      validateOrigins();
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDatabase();
    }

    return next();
  } catch (error) {
    console.error(
      "[Server] Database or configuration unavailable."
    );

    res.set("Cache-Control", "no-store");

    if (req.path === "/api/health") {
      return res.status(503).json({
        status: "unavailable",
        service: "DevLens API",
        database:
          mongoose.connection.readyState === 1
            ? "connected"
            : "disconnected",
      });
    }

    return res.status(503).json({
      success: false,
      message: "Service temporarily unavailable.",
      code: "SERVICE_UNAVAILABLE",
    });
  }
});

/* ========================================
   Health Check
   ======================================== */

app.get("/api/health", (req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  const healthy =
    databaseConnected && !isShuttingDown;

  res.set("Cache-Control", "no-store");

  return res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "unavailable",

    service: "DevLens API",

    database: databaseConnected
      ? "connected"
      : "disconnected",
  });
});

/* ========================================
   API Routes
   ======================================== */

app.use("/api/auth", authRoutes);

app.use(
  "/api/repositories",
  repositoryRoutes
);

app.use("/api/users", userRoutes);

/* ========================================
   Not Found Handler
   ======================================== */

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Requested endpoint not found.",
    code: "NOT_FOUND",
  });
});

/* ========================================
   Error Middleware
   ======================================== */

app.use(errorMiddleware);

/* ========================================
   Graceful Shutdown — Local Server Only
   ======================================== */

async function shutdown(signal) {
  if (IS_VERCEL || isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(
    `[Server] ${signal} received. Shutting down...`
  );

  const forceShutdown = setTimeout(() => {
    console.error(
      "[Server] Graceful shutdown timed out."
    );

    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });

        server.closeIdleConnections?.();
      });
    }

    await mongoose.disconnect();

    clearTimeout(forceShutdown);

    console.log(
      "[Server] Shutdown completed."
    );

    process.exit(0);
  } catch {
    clearTimeout(forceShutdown);

    console.error(
      "[Server] Shutdown failed."
    );

    process.exit(1);
  }
}

/* ========================================
   Start Local Server
   ======================================== */

async function startServer() {
  try {
    validateEnvironment();
    validateOrigins();

    await connectDatabase();

    if (mongoose.connection.readyState !== 1) {
      throw new Error(
        "Database connection is not ready."
      );
    }

    server = app.listen(
      PORT,
      "0.0.0.0",
      () => {
        console.log(
          "========================================"
        );

        console.log("DevLens API started");

        console.log(
          `Environment: ${
            IS_PRODUCTION
              ? "production"
              : "development"
          }`
        );

        console.log("Runtime: Node.js");

        console.log(`Port: ${PORT}`);

        console.log("Database: connected");

        console.log("[CORS] Allowed origins:");

        allowedOrigins.forEach((origin) => {
          console.log(`  - ${origin}`);
        });

        console.log(
          "========================================"
        );
      }
    );

    server.on("error", (error) => {
      console.error(
        "[Server] Unable to listen:",
        error.code || "SERVER_ERROR"
      );

      process.exit(1);
    });

    process.once("SIGTERM", () => {
      shutdown("SIGTERM");
    });

    process.once("SIGINT", () => {
      shutdown("SIGINT");
    });
  } catch (error) {
    console.error(
      "[Server] Unable to start:",
      IS_PRODUCTION
        ? "Check environment and database configuration."
        : error.message
    );

    process.exit(1);
  }
}

/* ========================================
   Runtime Selection
   ======================================== */

if (!IS_VERCEL) {
  startServer();
}

/* ========================================
   Vercel Application Export
   ======================================== */

export default app;
