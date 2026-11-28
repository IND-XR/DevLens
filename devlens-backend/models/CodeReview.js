import mongoose from "mongoose";

const issueSchema = new mongoose.Schema(
  {
    title: String, category: String, severity: String, file: String,
    line: Number, description: String, recommendation: String, evidence: String,
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repository: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true },
    overallScore: { type: Number, min: 0, max: 100 },
    codeQualityScore: Number, securityScore: Number, maintainabilityScore: Number,
    performanceScore: Number, summary: String, issues: [issueSchema],
    recommendations: [String], analyzedFiles: [String], commitReference: String,
    analysisStats: {
      analyzedFileCount: Number,
      skippedFileCount: Number,
      totalRepositoryFiles: Number,
      sourceSizeBytes: Number,
      batchCount: Number,
      treeTruncated: Boolean,
    },
    status: { type: String, enum: ["completed", "failed"], default: "completed" },
  },
  { timestamps: true }
);

export default mongoose.model("CodeReview", reviewSchema);
