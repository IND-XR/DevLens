import mongoose from "mongoose";

const aiBatchCacheSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    repositoryUrl: {
      type: String,
      required: true,
      trim: true,
    },

    commitReference: {
      type: String,
      required: true,
    },

    analysisVersion: {
      type: String,
      required: true,
    },

    batchHash: {
      type: String,
      required: true,
    },

    provider: {
      type: String,
      enum: ["gemini", "groq"],
      required: true,
    },

    model: {
      type: String,
      required: true,
    },

    result: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    expiresAt: {
      type: Date,
      default: () =>
        new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ),
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "ai_batch_cache",
  }
);

aiBatchCacheSchema.index(
  {
    user: 1,
    repositoryUrl: 1,
    commitReference: 1,
    analysisVersion: 1,
    batchHash: 1,
  },
  {
    unique: true,
  }
);

aiBatchCacheSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export default mongoose.model(
  "AIBatchCache",
  aiBatchCacheSchema
);