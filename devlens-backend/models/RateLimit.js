
import mongoose from "mongoose";

/* ========================================
   DevLens - Distributed Rate Limit Model
   ======================================== */

const rateLimitSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    hits: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    resetAt: {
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
   Automatic Expired Record Cleanup
   ======================================== */

rateLimitSchema.index(
  { resetAt: 1 },
  { expireAfterSeconds: 0 }
);

/* ========================================
   Model Export
   ======================================== */

const RateLimit =
  mongoose.models.RateLimit ||
  mongoose.model(
    "RateLimit",
    rateLimitSchema
  );

export default RateLimit;
