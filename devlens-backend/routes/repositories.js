import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";

import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { analyzeRepository } from "../services/analysisService.js";

const router = express.Router();

const analysisLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: 5,
  message: {
    error: "Daily analysis limit reached",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const analyzeRequestSchema = z.object({
  githubUrl: z.string().url(),
});

function populateRepository(query) {
  return query.populate("repository");
}

export async function findReviewByReviewOrRepositoryId(
  id,
  userId,
  {
    ReviewModel = CodeReview,
    RepositoryModel = Repository,
  } = {}
) {
  const directReview = await populateRepository(
    ReviewModel.findOne({ _id: id, user: userId })
  );
  if (directReview) return directReview;

  const repository = await RepositoryModel.findOne({
    _id: id,
    user: userId,
  });
  if (!repository) return null;

  return populateRepository(
    ReviewModel.findOne({
      repository: repository._id,
      user: userId,
    }).sort({ createdAt: -1 })
  );
}

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const repositories = await Repository
      .find({ user: req.user._id })
      .sort({ updatedAt: -1 });

    res.json({ repositories });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/analyze",
  analysisLimiter,
  async (req, res, next) => {
    try {
      const { githubUrl } =
        analyzeRequestSchema.parse(req.body);

      const result = await analyzeRepository(
        githubUrl,
        req.user._id
      );

      res.status(201).json(result);
    } catch (error) {
      if (error.name === "ZodError") {
        error.statusCode = 400;
      } else if (!error.statusCode) {
        error.statusCode = 502;
      }

      next(error);
    }
  }
);

router.get("/:id", async (req, res, next) => {
  try {
    const review = await findReviewByReviewOrRepositoryId(
      req.params.id,
      req.user._id
    );

    if (!review) {
      return res.status(404).json({
        error: "Analysis not found",
      });
    }

    res.json({ review });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    await Repository.deleteOne({
      _id: req.params.id,
      user: req.user._id,
    });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
