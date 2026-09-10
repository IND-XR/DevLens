import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  parseGithubUrl,
  getRepoMetadata,
  getFileTree,
  getFileContent,
  getReadme,
  getLatestCommitSha,
} from "../lib/github.js";
import { analyzeCodeFiles, rateReadme } from "../lib/ai.js";

const router = express.Router();

// Rate limiter: ek IP se 1 din mein max 5 analyses
// Public hosting mein spam/abuse rokne ke liye
const analyzeLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 ghante
  max: 5,
  message: {
    error: "Daily limit reach ho gayi hai (5 analyses/day). Kal phir try karo.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const requestSchema = z.object({
  githubUrl: z.string().url(),
});

const MAX_FILES_TO_ANALYZE = 15;

router.post("/", analyzeLimiter, async (req, res) => {
  try {
    const { githubUrl } = requestSchema.parse(req.body);
    const { owner, repo } = parseGithubUrl(githubUrl);

    // ---- Pehle repo ka basic metadata + latest commit SHA nikalo ----
    // Ye calls sasti hain (sirf GitHub rate limit use karti hain, AI credit nahi)
    const metadata = await getRepoMetadata(owner, repo);
    const latestCommitSha = await getLatestCommitSha(owner, repo, metadata.defaultBranch);

    // ---- CACHE CHECK: isi commit ka scan pehle se maujood hai kya? ----
    const existingRepo = await prisma.repository.findUnique({
      where: { githubUrl },
      include: {
        snapshots: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { issues: true, suggestions: true },
        },
      },
    });

    const latestSnapshot = existingRepo?.snapshots[0];
    if (latestSnapshot && latestSnapshot.commitSha === latestCommitSha) {
      // Repo mein koi naya commit nahi aaya - same code, purana result reuse karo
      return res.json({ repository: existingRepo, snapshot: latestSnapshot, cached: true });
    }

    // ---- Naya commit hai (ya pehli baar scan ho raha hai) - PURA FRESH SCAN karo ----
    const fileTree = await getFileTree(owner, repo, metadata.defaultBranch);
    const readme = await getReadme(owner, repo);

    const filesToAnalyze = fileTree.slice(0, MAX_FILES_TO_ANALYZE);
    const filesWithContent = await Promise.all(
      filesToAnalyze.map(async (f) => ({
        path: f.path,
        content: await getFileContent(owner, repo, f.path),
      }))
    );

    const [codeAnalysis, readmeRating] = await Promise.all([
      analyzeCodeFiles(filesWithContent),
      readme ? rateReadme(readme) : Promise.resolve({ score: 0, feedback: "No README found" }),
    ]);

    const repository = await prisma.repository.upsert({
      where: { githubUrl },
      update: {
        description: metadata.description,
        primaryLanguage: metadata.primaryLanguage,
        stars: metadata.stars,
      },
      create: {
        githubUrl,
        owner,
        name: repo,
        fullName: metadata.fullName,
        description: metadata.description,
        primaryLanguage: metadata.primaryLanguage,
        techStack: metadata.primaryLanguage ? [metadata.primaryLanguage] : [],
        stars: metadata.stars,
      },
    });

    const snapshot = await prisma.snapshot.create({
      data: {
        repositoryId: repository.id,
        qualityScore: codeAnalysis.qualityScore,
        readmeScore: readmeRating.score,
        securityIssuesCount: codeAnalysis.issues.filter(
          (i) => i.severity === "HIGH" || i.severity === "CRITICAL"
        ).length,
        analysisJson: JSON.stringify(codeAnalysis),
        commitSha: latestCommitSha,
        fileCount: filesWithContent.length,
        totalLOC: filesWithContent.reduce((sum, f) => sum + f.content.split("\n").length, 0),
        issues: { create: codeAnalysis.issues },
        suggestions: { create: codeAnalysis.suggestions },
      },
      include: { issues: true, suggestions: true },
    });

    res.json({ repository, snapshot, cached: false });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: err.message || "Something went wrong" });
  }
});

export default router;
