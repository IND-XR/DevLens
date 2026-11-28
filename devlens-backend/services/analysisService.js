import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";
import {
  parseGithubUrl,
  getRepoMetadata,
  getFileTree,
  getFileContent,
  getLatestCommitSha,
} from "../lib/github.js";
import { analyzeCodeFiles } from "../lib/ai.js";

function httpError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export function assertAllowedRepositoryOwner(owner, allowedOwner) {
  const configuredOwner = allowedOwner?.trim();
  if (!configuredOwner) {
    throw httpError(
      "Repository analysis is disabled until GITHUB_ALLOWED_OWNER is set in the backend environment.",
      503
    );
  }
  if (owner.toLowerCase() !== configuredOwner.toLowerCase()) {
    throw httpError(
      "This DevLens instance can analyze repositories only from its configured GitHub owner.",
      403
    );
  }
}

export async function analyzeRepository(githubUrl, userId) {
  const { owner, repo } = parseGithubUrl(githubUrl);
  assertAllowedRepositoryOwner(owner, process.env.GITHUB_ALLOWED_OWNER);
  const metadata = await getRepoMetadata(owner, repo);
  const commitReference = await getLatestCommitSha(owner, repo, metadata.defaultBranch);
  const existing = await Repository.findOne({ user: userId, githubUrl });
  if (existing) {
    const cached = await CodeReview.findOne({ repository: existing._id, commitReference }).sort({ createdAt: -1 });
    if (cached) return { repository: existing, review: cached, cached: true };
  }
  const tree = await getFileTree(owner, repo, metadata.defaultBranch);
  if (!tree.files.length) {
    throw httpError(
      "No supported source files under 50 KB were found in this repository.",
      422
    );
  }

  const fetched = await Promise.allSettled(
    tree.files.map(async (file) => ({
      path: file.path,
      content: await getFileContent(owner, repo, file.path),
    }))
  );
  const files = fetched
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value)
    .filter((file) => file.content.trim());
  const failedFetches = fetched.length - files.length;

  if (failedFetches) {
    console.warn(
      "[analysis] source_fetch_failed=%d; unreadable or oversized files were skipped",
      failedFetches
    );
  }
  if (!files.length) {
    throw httpError(
      "No readable source files under 50 KB could be fetched for analysis.",
      422
    );
  }

  const raw = await analyzeCodeFiles(files);
  const issues = Array.isArray(raw.issues) ? raw.issues : [];
  const scoreValue = Number(raw.overallScore ?? raw.qualityScore);
  if (!Number.isFinite(scoreValue)) {
    throw new Error("AI provider returned no valid repository score");
  }
  const score = Math.max(0, Math.min(100, scoreValue));
  const analysisStats = {
    analyzedFileCount: files.length,
    skippedFileCount: Math.max(0, tree.totalFiles - files.length),
    totalRepositoryFiles: tree.totalFiles,
    sourceSizeBytes: files.reduce(
      (total, file) => total + Buffer.byteLength(file.content, "utf8"),
      0
    ),
    batchCount: raw.analysisStats?.batchCount || 0,
    treeTruncated: tree.truncated,
  };
  console.info(
    "[analysis] repository=%s/%s analyzed_files=%d skipped_files=%d source_bytes=%d ai_batches=%d tree_truncated=%s",
    owner,
    repo,
    analysisStats.analyzedFileCount,
    analysisStats.skippedFileCount,
    analysisStats.sourceSizeBytes,
    analysisStats.batchCount,
    analysisStats.treeTruncated
  );

  const repository = existing || await Repository.create({ user: userId, githubUrl, owner, repoName: repo });
  Object.assign(repository, {
    description: metadata.description, language: metadata.primaryLanguage, stars: metadata.stars,
    forks: metadata.forks, defaultBranch: metadata.defaultBranch, lastAnalyzedAt: new Date(), latestScore: score,
  });
  await repository.save();
  const review = await CodeReview.create({
    user: userId, repository: repository._id, overallScore: score,
    codeQualityScore: raw.codeQualityScore ?? score, securityScore: raw.securityScore ?? score,
    maintainabilityScore: raw.maintainabilityScore ?? score,
    performanceScore: raw.performanceScore ?? score,
    summary: raw.summary,
    issues: issues.map((issue) => ({
      title: issue.title,
      category: issue.category,
      severity: issue.severity,
      file: issue.filePath || issue.file,
      line: issue.lineNumber ?? issue.line,
      description: issue.description,
      recommendation: issue.recommendation,
      evidence: issue.evidence,
    })),
    recommendations: raw.recommendations || raw.suggestions?.map((s) => s.title) || [],
    analyzedFiles: files.map((file) => file.path),
    analysisStats,
    commitReference,
  });
  return { repository, review, cached: false };
}
