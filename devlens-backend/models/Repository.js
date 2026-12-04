import mongoose from "mongoose";

const repositorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    githubUrl: {
      type: String,
      required: true,
    },

    owner: {
      type: String,
      required: true,
    },

    repoName: {
      type: String,
      required: true,
    },

    description: String,

    language: String,

    stars: {
      type: Number,
      default: 0,
    },

    forks: {
      type: Number,
      default: 0,
    },

    defaultBranch: String,

    lastAnalyzedAt: Date,

    latestScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

repositorySchema.index(
  {
    user: 1,
    githubUrl: 1,
  },
  {
    unique: true,
  }
);

export default mongoose.model(
  "Repository",
  repositorySchema
);