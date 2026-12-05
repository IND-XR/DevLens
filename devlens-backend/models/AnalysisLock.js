
import mongoose from "mongoose";

/* ========================================
   DevLens - Distributed Analysis Lock
   ======================================== */

const analysisLockSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    ownerToken: {
      type: String,
      required: true,
    },

    operation: {
      type: String,
      enum: ["analysis", "deletion", "queue"],
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/* ========================================
   Automatic Expired Lock Cleanup
   ======================================== */

analysisLockSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

/* ========================================
   Model Export
   ======================================== */

const AnalysisLock =
  mongoose.models.AnalysisLock ||
  mongoose.model(
    "AnalysisLock",
    analysisLockSchema
  );

export default AnalysisLock;
