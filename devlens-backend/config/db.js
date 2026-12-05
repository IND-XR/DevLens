
import mongoose from "mongoose";

/* ========================================
   MongoDB Connection Cache
   ======================================== */

const cached = globalThis.__devlensMongoCache ||
  (globalThis.__devlensMongoCache = {
    promise: null,
  });

/* ========================================
   Connect Database
   ======================================== */

export async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    throw new Error("MONGODB_URI is required");
  }

  // Reuse an existing active connection
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reuse an ongoing connection attempt
  if (!cached.promise) {
    cached.promise = mongoose.connect(mongoUri, {
      maxPoolSize: 5,
      minPoolSize: 0,

      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,

      maxIdleTimeMS: 30000,
    });
  }

  try {
    await cached.promise;

    if (mongoose.connection.readyState !== 1) {
      throw new Error("MongoDB connection is not ready");
    }

    console.log("[Database] MongoDB connected");

    return mongoose.connection;
  } catch (error) {
    console.error("[Database] MongoDB connection failed");

    throw error;
  } finally {
    cached.promise = null;
  }
}
