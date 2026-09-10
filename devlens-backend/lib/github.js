import { Octokit } from "@octokit/rest";

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

/**
 * GitHub repo URL se owner aur repo name nikalta hai
 * e.g. "https://github.com/vercel/next.js" -> { owner: "vercel", repo: "next.js" }
 */
export function parseGithubUrl(url) {
  const cleaned = url.replace(/\.git$/, "").replace(/\/$/, "");
  const match = cleaned.match(/github\.com\/([^/]+)\/([^/]+)/);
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

  // Sirf code files rakho, binary/lockfiles/node_modules skip karo
  const CODE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".py", ".java", ".go", ".rb", ".php", ".cs", ".cpp", ".c"];
  const SKIP_PATTERNS = ["node_modules/", "dist/", "build/", ".next/", "vendor/", "package-lock.json"];

  return data.tree.filter((item) => {
    if (item.type !== "blob" || !item.path) return false;
    if (SKIP_PATTERNS.some((p) => item.path.includes(p))) return false;
    return CODE_EXTENSIONS.some((ext) => item.path.endsWith(ext));
  });
}

/**
 * Ek file ka content fetch karta hai (base64 decode karke)
 */
export async function getFileContent(owner, repo, path) {
  const { data } = await octokit.repos.getContent({ owner, repo, path });
  if (Array.isArray(data) || data.type !== "file" || !data.content) {
    throw new Error(`Cannot read file content: ${path}`);
  }
  return Buffer.from(data.content, "base64").toString("utf-8");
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
