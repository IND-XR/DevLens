import { Octokit } from "@octokit/rest";

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

export const MAX_SOURCE_FILE_BYTES = 50 * 1024;
export const MAX_ANALYZED_FILES = 15;

const SOURCE_EXTENSIONS = new Set([
  ".c", ".cc", ".cpp", ".cs", ".css", ".cjs", ".cts", ".go", ".h",
  ".hpp", ".html", ".java", ".js", ".jsx", ".kt", ".less", ".mjs",
  ".mts", ".php", ".py", ".rb", ".rs", ".sass", ".scala", ".scss",
  ".sh", ".sql", ".svelte", ".swift", ".ts", ".tsx", ".vue",
]);
const EXCLUDED_DIRECTORIES = new Set([
  ".git", ".next", ".nuxt", ".cache", "build", "coverage", "dist",
  "gen", "generated", "node_modules", "out", "target", "vendor",
]);
const EXCLUDED_FILENAMES = new Set([
  "cargo.lock", "composer.lock", "gemfile.lock", "go.sum", "package-lock.json",
  "pnpm-lock.yaml", "poetry.lock", "yarn.lock",
]);

export function filterSourceFiles(tree) {
  const blobs = tree.filter((item) => item.type === "blob" && item.path);
  const files = [];

  for (const item of blobs) {
    const path = item.path.toLowerCase();
    const segments = path.split("/");
    const filename = segments[segments.length - 1];
    const extensionIndex = filename.lastIndexOf(".");
    const extension =
      extensionIndex >= 0 ? filename.slice(extensionIndex) : "";

    if (
      segments.some((segment) => EXCLUDED_DIRECTORIES.has(segment)) ||
      EXCLUDED_FILENAMES.has(filename) ||
      filename.endsWith(".lock") ||
      /(?:^|[.-])[^/]*\.min\.(?:js|css)$/.test(filename) ||
      /\.(?:generated|g|pb)\.[^.]+$/.test(filename) ||
      /(?:^|[-_])(?:generated|bundle)\.[^.]+$/.test(filename) ||
      !SOURCE_EXTENSIONS.has(extension) ||
      (Number.isFinite(item.size) && item.size > MAX_SOURCE_FILE_BYTES)
    ) {
      continue;
    }

    files.push(item);
  }

  return {
    files,
    totalFiles: blobs.length,
    skippedFiles: blobs.length - files.length,
  };
}

/**
 * GitHub repo URL se owner aur repo name nikalta hai
 * e.g. "https://github.com/vercel/next.js" -> { owner: "vercel", repo: "next.js" }
 */
export function parseGithubUrl(url) {
  const cleaned = url.replace(/\.git$/, "").replace(/\/$/, "");
  const match = cleaned.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)$/i);
  if (!match) throw new Error("Invalid GitHub URL");
  return { owner: match[1], repo: match[2] };
}

/**
 * Repo ka basic metadata: stars, description, language, etc.
 */
export async function getRepoMetadata(owner, repo) {
  const { data } = await octokit.repos.get({ owner, repo });
  return {
    fullName: data.full_name,
    description: data.description,
    primaryLanguage: data.language,
    stars: data.stargazers_count,
    forks: data.forks_count,
    defaultBranch: data.default_branch,
  };
}

/**
 * Poore repo ka file tree (recursive) - sirf important code files
 * Bahut bade repos ke liye size limit lagate hain
 */
export async function getFileTree(owner, repo, branch) {
  const { data } = await octokit.git.getTree({
    owner,
    repo,
    tree_sha: branch,
    recursive: "true",
  });

  const filtered = filterSourceFiles(data.tree);
  const files = filtered.files.slice(0, MAX_ANALYZED_FILES);
  const skippedFiles = filtered.totalFiles - files.length;

  console.info(
    "[analysis] GitHub tree files=%d source_candidates=%d selected=%d skipped=%d truncated=%s",
    filtered.totalFiles,
    filtered.files.length,
    files.length,
    skippedFiles,
    Boolean(data.truncated)
  );

  return {
    ...filtered,
    files,
    skippedFiles,
    truncated: Boolean(data.truncated),
  };
}

/**
 * Ek file ka content fetch karta hai (base64 decode karke)
 */
export async function getFileContent(owner, repo, path) {
  const { data } = await octokit.repos.getContent({ owner, repo, path });
  if (Array.isArray(data) || data.type !== "file" || !data.content) {
    throw new Error(`Cannot read file content: ${path}`);
  }
  const content = Buffer.from(data.content, "base64").toString("utf-8");
  if (Buffer.byteLength(content, "utf8") > MAX_SOURCE_FILE_BYTES) {
    throw new Error(`Source file exceeds the 50 KB analysis limit: ${path}`);
  }
  if (content.includes("\u0000")) {
    throw new Error(`Binary file is not supported for analysis: ${path}`);
  }
  return content;
}

/**
 * Repo ka latest commit SHA - ye batata hai ki repo mein naya code aaya hai ya nahi.
 * Ye call sasta hai (GitHub API rate limit mein counted hota hai but AI credit nahi lagti),
 * isliye har request pe check karna safe hai.
 */
export async function getLatestCommitSha(owner, repo, branch) {
  const { data } = await octokit.repos.getBranch({ owner, repo, branch });
  return data.commit.sha;
}

/**
 * Recent commit history - activity analysis ke liye
 */
export async function getRecentCommits(owner, repo, limit = 20) {
  const { data } = await octokit.repos.listCommits({ owner, repo, per_page: limit });
  return data.map((c) => ({
    sha: c.sha,
    message: c.commit.message,
    author: c.commit.author?.name,
    date: c.commit.author?.date,
  }));
}

/**
 * README fetch karta hai quality rating ke liye
 */
export async function getReadme(owner, repo) {
  try {
    const { data } = await octokit.repos.getReadme({ owner, repo });
    return Buffer.from(data.content, "base64").toString("utf-8");
  } catch {
    return null; // README nahi mila
  }
}
