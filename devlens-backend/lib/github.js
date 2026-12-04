import { Octokit } from "@octokit/rest";
import { createHash } from "node:crypto";

/* ========================================
   GitHub Configuration
   ======================================== */

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
});

export const MAX_SOURCE_FILE_BYTES = 50 * 1024;

export const MAX_ANALYZED_FILES = 15;

export const MAX_MANIFEST_FILES = 10;

export const MAX_MANIFEST_BYTES = 50 * 1024;

/* ========================================
   Multi-Language Support
   ======================================== */

const LANGUAGE_EXTENSIONS = {
  // JavaScript
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".mjs": "JavaScript",
  ".cjs": "JavaScript",

  // TypeScript
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
  ".mts": "TypeScript",
  ".cts": "TypeScript",

  // Python
  ".py": "Python",
  ".pyw": "Python",
  ".pyi": "Python",

  // Java and JVM
  ".java": "Java",
  ".kt": "Kotlin",
  ".kts": "Kotlin",
  ".scala": "Scala",
  ".groovy": "Groovy",

  // C and C++
  ".c": "C",
  ".h": "C/C++",
  ".cpp": "C++",
  ".cc": "C++",
  ".cxx": "C++",
  ".hpp": "C++",
  ".hh": "C++",
  ".hxx": "C++",

  // Microsoft
  ".cs": "C#",
  ".vb": "Visual Basic",
  ".fs": "F#",
  ".fsx": "F#",

  // Backend Languages
  ".php": "PHP",
  ".rb": "Ruby",
  ".go": "Go",
  ".rs": "Rust",
  ".ex": "Elixir",
  ".exs": "Elixir",
  ".erl": "Erlang",
  ".hrl": "Erlang",

  // Mobile Development
  ".swift": "Swift",
  ".m": "Objective-C",
  ".mm": "Objective-C++",
  ".dart": "Dart",

  // Frontend
  ".html": "HTML",
  ".htm": "HTML",
  ".css": "CSS",
  ".scss": "SCSS",
  ".sass": "Sass",
  ".less": "Less",
  ".vue": "Vue",
  ".svelte": "Svelte",
  ".astro": "Astro",

  // Database
  ".sql": "SQL",
  ".psql": "SQL",
  ".plsql": "PL/SQL",
  ".prisma": "Prisma",
  ".graphql": "GraphQL",
  ".gql": "GraphQL",

  // Scripting
  ".sh": "Shell",
  ".bash": "Shell",
  ".zsh": "Shell",
  ".fish": "Fish",
  ".ps1": "PowerShell",
  ".bat": "Batch",
  ".cmd": "Batch",
  ".lua": "Lua",
  ".pl": "Perl",
  ".pm": "Perl",

  // Blockchain
  ".sol": "Solidity",
  ".vy": "Vyper",
  ".move": "Move",
  ".cairo": "Cairo",

  // Data Science
  ".r": "R",
  ".rmd": "R Markdown",
  ".jl": "Julia",

  // Functional Programming
  ".hs": "Haskell",
  ".lhs": "Haskell",
  ".ml": "OCaml",
  ".mli": "OCaml",
  ".clj": "Clojure",
  ".cljs": "Clojure",
  ".lisp": "Lisp",
  ".scm": "Scheme",

  // Other Programming Languages
  ".zig": "Zig",
  ".nim": "Nim",
  ".cr": "Crystal",
  ".v": "Verilog",
  ".sv": "SystemVerilog",
  ".vhd": "VHDL",
  ".vhdl": "VHDL",
  ".asm": "Assembly",
  ".s": "Assembly",
  ".f": "Fortran",
  ".f90": "Fortran",
  ".cob": "COBOL",
  ".pas": "Pascal",

  // Infrastructure
  ".tf": "Terraform",
  ".hcl": "HCL",
  ".bicep": "Bicep",
  ".proto": "Protocol Buffers",

  // Templates
  ".ejs": "EJS",
  ".hbs": "Handlebars",
  ".jinja": "Jinja",
  ".jinja2": "Jinja",
  ".twig": "Twig",
  ".jsp": "JSP",
  ".cshtml": "Razor",
  ".razor": "Razor",
  ".pug": "Pug",
};

/* ========================================
   Configuration File Languages
   ======================================== */

const CONFIG_EXTENSIONS = {
  ".json": "JSON",
  ".yaml": "YAML",
  ".yml": "YAML",
  ".toml": "TOML",
  ".xml": "XML",
  ".ini": "INI",
  ".cfg": "Configuration",
  ".conf": "Configuration",
  ".md": "Markdown",
  ".rst": "reStructuredText",
  ".txt": "Text",
  ".properties": "Properties",
  ".gradle": "Gradle",
  ".mod": "Go Module",
  ".csproj": "XML",
  ".fsproj": "XML",
  ".vbproj": "XML",
  ".sln": "Solution",
};

/* ========================================
   Special Filenames
   ======================================== */

const SPECIAL_FILENAMES = {
  dockerfile: "Dockerfile",
  containerfile: "Containerfile",
  makefile: "Makefile",
  gnumakefile: "Makefile",
  rakefile: "Ruby",
  gemfile: "Ruby",
  podfile: "Ruby",
  jenkinsfile: "Groovy",
  vagrantfile: "Ruby",
  cmakelists: "CMake",
  "cmakelists.txt": "CMake",
  procfile: "Configuration",
  justfile: "Just",
};

/* ========================================
   Dependency Manifest Detection
   ======================================== */

const MANIFEST_FILES = {
  // JavaScript and TypeScript
  "package.json": "npm",
  "deno.json": "Deno",
  "deno.jsonc": "Deno",
  "bunfig.toml": "Bun",

  // Python
  "requirements.txt": "pip",
  "requirements-dev.txt": "pip",
  "pyproject.toml": "Python",
  "setup.py": "Python",
  "setup.cfg": "Python",
  pipfile: "Pipenv",
  "environment.yml": "Conda",
  "environment.yaml": "Conda",

  // Java and Kotlin
  "pom.xml": "Maven",
  "build.gradle": "Gradle",
  "build.gradle.kts": "Gradle",
  "settings.gradle": "Gradle",
  "settings.gradle.kts": "Gradle",

  // PHP
  "composer.json": "Composer",

  // Ruby
  gemfile: "RubyGems",

  // Go
  "go.mod": "Go Modules",

  // Rust
  "cargo.toml": "Cargo",

  // Dart and Flutter
  "pubspec.yaml": "Pub",

  // Swift and iOS
  "package.swift": "Swift Package Manager",
  podfile: "CocoaPods",

  // Microsoft
  "directory.packages.props": "NuGet",
  "packages.config": "NuGet",

  // Elixir
  "mix.exs": "Mix",

  // Clojure
  "deps.edn": "Clojure",
  "project.clj": "Leiningen",

  // C and C++
  "cmakelists.txt": "CMake",
  "conanfile.txt": "Conan",
  "conanfile.py": "Conan",
  "vcpkg.json": "vcpkg",

  // Blockchain
  "foundry.toml": "Foundry",
  "move.toml": "Move",
  "scarb.toml": "Scarb",

  // Julia
  "project.toml": "Julia",

  // Infrastructure
  dockerfile: "Docker",
  "docker-compose.yml": "Docker Compose",
  "docker-compose.yaml": "Docker Compose",
  "compose.yml": "Docker Compose",
  "compose.yaml": "Docker Compose",
};

/* ========================================
   Excluded Directories
   ======================================== */

const EXCLUDED_DIRECTORIES = new Set([
  ".git",
  ".svn",
  ".hg",

  "node_modules",
  "bower_components",
  "vendor",

  ".next",
  ".nuxt",
  ".svelte-kit",
  ".angular",
  ".expo",
  ".dart_tool",

  "build",
  "dist",
  "out",
  "target",
  "bin",
  "obj",

  "coverage",
  ".nyc_output",

  ".cache",
  ".parcel-cache",
  ".turbo",

  "__pycache__",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",

  "venv",
  ".venv",
  "virtualenv",
  "site-packages",

  ".gradle",
  ".m2",

  "pods",
  "deriveddata",

  "generated",
  "gen",

  ".idea",
  ".vscode",

  ".terraform",
]);

/* ========================================
   Excluded Lock Files
   ======================================== */

const EXCLUDED_FILENAMES = new Set([
  "package-lock.json",
  "npm-shrinkwrap.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "bun.lockb",

  "cargo.lock",
  "composer.lock",
  "gemfile.lock",

  "poetry.lock",
  "pipfile.lock",
  "uv.lock",

  "go.sum",
  "pubspec.lock",
  "podfile.lock",
  "mix.lock",

  "thumbs.db",
  ".ds_store",
]);

/* ========================================
   Sensitive File Protection
   ======================================== */

const SENSITIVE_FILENAMES = new Set([
  ".npmrc",
  ".pypirc",
  ".netrc",
  ".git-credentials",

  "credentials.json",
  "credentials.xml",
  "credentials.yaml",
  "credentials.yml",

  "secrets.json",
  "secrets.yaml",
  "secrets.yml",

  "service-account.json",
  "serviceaccount.json",

  "google-services.json",
  "googleservice-info.plist",

  "id_rsa",
  "id_dsa",
  "id_ed25519",

  "kubeconfig",
]);

const SENSITIVE_EXTENSIONS = new Set([
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".jks",
  ".keystore",
  ".kdbx",
  ".tfstate",
  ".tfvars",
]);

/* ========================================
   Utility Functions
   ======================================== */

function getFilename(filePath) {
  return String(filePath || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop();
}

export function getFileExtension(filePath) {
  const filename = getFilename(filePath);

  const index = filename.lastIndexOf(".");

  return index > 0
    ? filename.slice(index).toLowerCase()
    : "";
}

export function detectLanguage(filePath) {
  const filename = getFilename(filePath).toLowerCase();

  const extension = getFileExtension(filePath);

  if (SPECIAL_FILENAMES[filename]) {
    return SPECIAL_FILENAMES[filename];
  }

  if (filename.startsWith("dockerfile.")) {
    return "Dockerfile";
  }

  return (
    LANGUAGE_EXTENSIONS[extension] ||
    CONFIG_EXTENSIONS[extension] ||
    "Unknown"
  );
}

export function isSupportedSourceFile(filePath) {
  const filename = getFilename(filePath).toLowerCase();

  const extension = getFileExtension(filePath);

  return Boolean(
    LANGUAGE_EXTENSIONS[extension] ||
    SPECIAL_FILENAMES[filename] ||
    filename.startsWith("dockerfile.")
  );
}

export function detectPackageManager(filePath) {
  const filename = getFilename(filePath).toLowerCase();

  const extension = getFileExtension(filePath);

  if (MANIFEST_FILES[filename]) {
    return MANIFEST_FILES[filename];
  }

  if (
    [".csproj", ".fsproj", ".vbproj"].includes(extension)
  ) {
    return "NuGet";
  }

  if (/^requirements[-_.].*\.txt$/.test(filename)) {
    return "pip";
  }

  return null;
}

export function isManifestFile(filePath) {
  return Boolean(detectPackageManager(filePath));
}

export function isSensitiveFile(filePath) {
  const normalized = String(filePath || "")
    .replace(/\\/g, "/")
    .toLowerCase();

  const filename = getFilename(normalized);

  const extension = getFileExtension(normalized);

  const segments = normalized.split("/");

  if (
    segments.some((segment) =>
      [".ssh", ".aws", ".gnupg", "secrets"].includes(segment)
    )
  ) {
    return true;
  }

  if (
    filename === ".env" ||
    filename.startsWith(".env.") ||
    filename.endsWith(".env")
  ) {
    return true;
  }

  if (SENSITIVE_FILENAMES.has(filename)) {
    return true;
  }

  if (SENSITIVE_EXTENSIONS.has(extension)) {
    return true;
  }

  if (
    /(?:private[-_]?key|service[-_]?account|credentials|secrets?)[-_.]/i
      .test(filename)
  ) {
    return true;
  }

  return false;
}

/* ========================================
   Generated File Detection
   ======================================== */

function isGeneratedFile(filePath) {
  const filename = getFilename(filePath).toLowerCase();

  return (
    filename.endsWith(".lock") ||
    filename.endsWith(".map") ||
    /\.(min|bundle)\.(js|css)$/.test(filename) ||
    /\.(generated|g|pb)\.[^.]+$/.test(filename) ||
    /(?:^|[-_])(?:generated|bundle)\.[^.]+$/.test(filename) ||
    filename.endsWith(".designer.cs")
  );
}

/* ========================================
   File Exclusion Reason
   ======================================== */

function getExclusionReason(item) {
  const path = String(item.path || "").toLowerCase();

  const segments = path.split("/");

  const filename = getFilename(path);

  if (item.mode === "120000") {
    return "Symbolic link";
  }

  if (isSensitiveFile(path)) {
    return "Potentially sensitive file";
  }

  if (
    segments.some((segment) =>
      EXCLUDED_DIRECTORIES.has(segment)
    )
  ) {
    return "Excluded directory";
  }

  if (EXCLUDED_FILENAMES.has(filename)) {
    return "Dependency lock or system file";
  }

  if (isGeneratedFile(path)) {
    return "Generated or minified file";
  }

  if (
    Number.isFinite(item.size) &&
    item.size > MAX_SOURCE_FILE_BYTES
  ) {
    return "File exceeds size limit";
  }

  return null;
}

/* ========================================
   Source File Priority
   ======================================== */

function getFilePriority(filePath) {
  const path = String(filePath || "").toLowerCase();

  const filename = getFilename(path);

  const basename = filename.replace(/\.[^.]+$/, "");

  let score = 0;

  // Application entry points
  if (
    [
      "main",
      "app",
      "server",
      "index",
      "program",
      "application",
      "startup",
      "manage",
      "wsgi",
      "asgi",
      "__main__",
    ].includes(basename)
  ) {
    score += 100;
  }

  // Authentication and security
  if (
    /auth|security|permission|middleware|login/.test(path)
  ) {
    score += 80;
  }

  // API and application logic
  if (
    /controller|service|routes?|handlers?|endpoints?|views?/
      .test(path)
  ) {
    score += 65;
  }

  // Database and business logic
  if (
    /models?|schemas?|database|repositories|entity|domain/
      .test(path)
  ) {
    score += 60;
  }

  // Core source folders
  if (
    /(^|\/)(src|app|lib|core|internal|backend|frontend)(\/|$)/
      .test(path)
  ) {
    score += 25;
  }

  // Configuration
  if (/config|settings/.test(path)) {
    score += 15;
  }

  // Lower priority, but still supported
  if (
    /(^|\/)(tests?|__tests__|spec|examples?|samples?|fixtures)(\/|$)/
      .test(path) ||
    /\.(test|spec)\.[^.]+$/.test(filename)
  ) {
    score -= 20;
  }

  if (
    ["CSS", "SCSS", "Sass", "Less"].includes(
      detectLanguage(filePath)
    )
  ) {
    score -= 15;
  }

  return score;
}

/* ========================================
   File Classification
   ======================================== */

export function classifyFile(filePath) {
  const path = String(filePath || "").toLowerCase();

  const filename = getFilename(path);

  if (isManifestFile(path)) {
    return "manifest";
  }

  if (
    /(^|\/)(tests?|__tests__|spec)(\/|$)/.test(path) ||
    /\.(test|spec)\.[^.]+$/.test(filename) ||
    /^test_/.test(filename) ||
    /_test\.[^.]+$/.test(filename)
  ) {
    return "test";
  }

  if (/middleware/.test(path)) {
    return "middleware";
  }

  if (/auth|security|permission/.test(path)) {
    return "security";
  }

  if (/controller/.test(path)) {
    return "controller";
  }

  if (/routes?|endpoints?/.test(path)) {
    return "route";
  }

  if (/services?/.test(path)) {
    return "service";
  }

  if (/models?|schemas?|entities/.test(path)) {
    return "model";
  }

  if (/database|migrations?|repositories/.test(path)) {
    return "database";
  }

  if (/components?|widgets?/.test(path)) {
    return "component";
  }

  if (/pages?|screens?|views?|templates?/.test(path)) {
    return "interface";
  }

  if (/config|settings/.test(path)) {
    return "configuration";
  }

  if (/utils?|helpers?/.test(path)) {
    return "utility";
  }

  if (
    /^(main|app|server|index|program|application)\./
      .test(filename)
  ) {
    return "entry-point";
  }

  return "source";
}

/* ========================================
   Source File Filtering
   ======================================== */

export function filterSourceFiles(tree) {
  const blobs = (Array.isArray(tree) ? tree : [])
    .filter((item) =>
      item &&
      item.type === "blob" &&
      item.path
    );

  const files = [];

  const skippedDetails = [];

  for (const item of blobs) {
    const language = detectLanguage(item.path);

    const exclusionReason = getExclusionReason(item);

    if (exclusionReason) {
      skippedDetails.push({
        path: item.path,
        language,
        reason: exclusionReason,
      });

      continue;
    }

    if (!isSupportedSourceFile(item.path)) {
      skippedDetails.push({
        path: item.path,
        language,
        reason: "Not a supported source file",
      });

      continue;
    }

    files.push({
      ...item,

      language,

      extension: getFileExtension(item.path),

      role: classifyFile(item.path),

      priority: getFilePriority(item.path),
    });
  }

  return {
    files,

    totalFiles: blobs.length,

    skippedFiles: blobs.length - files.length,

    skippedDetails,
  };
}

/* ========================================
   Dependency Manifest Filtering
   ======================================== */

export function filterManifestFiles(tree) {
  return (Array.isArray(tree) ? tree : [])
    .filter((item) =>
      item &&
      item.type === "blob" &&
      item.path
    )
    .filter((item) =>
      !getExclusionReason(item) &&
      isManifestFile(item.path)
    )
    .map((item) => ({
      ...item,

      language: detectLanguage(item.path),

      packageManager: detectPackageManager(item.path),

      role: "manifest",
    }))
    .sort((a, b) =>
      a.path.split("/").length -
      b.path.split("/").length
    )
    .slice(0, MAX_MANIFEST_FILES);
}

/* ========================================
   Language Statistics
   ======================================== */

export function buildLanguageStatistics(files) {
  const languages = new Map();

  for (const file of files || []) {
    const language =
      file.language ||
      detectLanguage(file.path);

    if (!languages.has(language)) {
      languages.set(language, {
        name: language,
        extensions: new Set(),
        fileCount: 0,
        totalBytes: 0,
      });
    }

    const item = languages.get(language);

    item.fileCount += 1;

    item.totalBytes += Number(file.size) || 0;

    const extension = getFileExtension(file.path);

    if (extension) {
      item.extensions.add(extension);
    }
  }

  const totalFiles = [...languages.values()]
    .reduce(
      (total, item) => total + item.fileCount,
      0
    );

  return [...languages.values()]
    .map((item) => ({
      ...item,

      extensions: [...item.extensions],

      percentage: totalFiles
        ? Number(
            (
              (item.fileCount / totalFiles) *
              100
            ).toFixed(2)
          )
        : 0,
    }))
    .sort((a, b) =>
      b.fileCount - a.fileCount
    );
}

/* ========================================
   Multi-Language File Selection

   Select important files while giving
   different detected languages a chance
   to be included in the analysis.
   ======================================== */

export function selectAnalysisFiles(
  files,
  limit = MAX_ANALYZED_FILES
) {
  const safeLimit = Math.min(
    MAX_ANALYZED_FILES,
    Math.max(0, Math.floor(Number(limit) || 0))
  );

  const sorted = [...(files || [])].sort(
    (a, b) =>
      (b.priority || 0) -
      (a.priority || 0) ||
      a.path.localeCompare(b.path)
  );

  const selected = [];

  const selectedPaths = new Set();

  const selectedLanguages = new Set();

  const languageSlots = Math.ceil(safeLimit / 2);

  // First pass: language diversity
  for (const file of sorted) {
    if (selected.length >= languageSlots) {
      break;
    }

    const language =
      file.language ||
      detectLanguage(file.path);

    if (selectedLanguages.has(language)) {
      continue;
    }

    selected.push(file);

    selectedPaths.add(file.path);

    selectedLanguages.add(language);
  }

  // Second pass: highest-priority files
  for (const file of sorted) {
    if (selected.length >= safeLimit) {
      break;
    }

    if (selectedPaths.has(file.path)) {
      continue;
    }

    selected.push(file);

    selectedPaths.add(file.path);
  }

  return selected;
}

/* ========================================
   GitHub URL Validation
   ======================================== */

export function parseGithubUrl(url) {
  if (typeof url !== "string" || !url.trim()) {
    throw new Error("GitHub repository URL is required");
  }

  let parsed;

  try {
    parsed = new URL(url.trim());
  } catch {
    throw new Error("Invalid GitHub URL");
  }

  if (
    !["https:", "http:"].includes(parsed.protocol) ||
    parsed.hostname.toLowerCase() !== "github.com" ||
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("Invalid GitHub URL");
  }

  const segments = parsed.pathname
    .split("/")
    .filter(Boolean);

  if (segments.length !== 2) {
    throw new Error(
      "Provide a GitHub repository URL, not a file or branch URL"
    );
  }

  const owner = segments[0];

  const repo = segments[1].replace(/\.git$/i, "");

  if (
    !/^[a-zA-Z0-9-]+$/.test(owner) ||
    !/^[a-zA-Z0-9_.-]+$/.test(repo) ||
    repo === "." ||
    repo === ".."
  ) {
    throw new Error("Invalid GitHub repository name");
  }

  return {
    owner,
    repo,
  };
}

/* ========================================
   Repository Metadata
   ======================================== */

export async function getRepoMetadata(owner, repo) {
  const { data } = await octokit.repos.get({
    owner,
    repo,
  });

  // Allow public GitHub repositories only
  if (
    data.private !== false ||
    data.visibility !== "public"
  ) {
    throw Object.assign(
      new Error(
        "Only public GitHub repositories are supported."
      ),
      {
        statusCode: 403,
        code: "PRIVATE_REPOSITORY_NOT_ALLOWED",
      }
    );
  }

  return {
    // Existing fields
    fullName: data.full_name,

    description: data.description,

    primaryLanguage: data.language,

    stars: data.stargazers_count,

    forks: data.forks_count,

    defaultBranch: data.default_branch,

    // Extended metadata
    owner: data.owner?.login,

    repoName: data.name,

    githubUrl: data.html_url,

    isPrivate: data.private,

    isFork: data.fork,

    isArchived: data.archived,

    openIssues: data.open_issues_count,

    watchers: data.subscribers_count,

    sizeKB: data.size,

    topics: data.topics || [],

    license: data.license?.spdx_id || null,

    createdAt: data.created_at,

    updatedAt: data.updated_at,

    pushedAt: data.pushed_at,
  };
}

/* ========================================
   GitHub Language Distribution

   GitHub reports language sizes in bytes.
   ======================================== */

export async function getRepositoryLanguages(
  owner,
  repo
) {
  const { data } = await octokit.repos.listLanguages({
    owner,
    repo,
  });

  const entries = Object.entries(data);

  const totalBytes = entries.reduce(
    (total, [, bytes]) => total + bytes,
    0
  );

  return entries
    .map(([name, bytes]) => ({
      name,

      totalBytes: bytes,

      percentage: totalBytes
        ? Number(
            ((bytes / totalBytes) * 100).toFixed(2)
          )
        : 0,
    }))
    .sort((a, b) =>
      b.totalBytes - a.totalBytes
    );
}

/* ========================================
   Latest Commit SHA
   ======================================== */

export async function getLatestCommitSha(
  owner,
  repo,
  branch
) {
  const { data } = await octokit.repos.getBranch({
    owner,
    repo,
    branch,
  });

  return data.commit.sha;
}

/* ========================================
   Commit Tree SHA
   ======================================== */

export async function getCommitTreeSha(
  owner,
  repo,
  commitReference
) {
  const { data } = await octokit.repos.getCommit({
    owner,
    repo,
    ref: commitReference,
  });

  return data.commit.tree.sha;
}

/* ========================================
   Repository File Tree

   Supports branch names and commit SHA.
   ======================================== */

export async function getFileTree(
  owner,
  repo,
  ref
) {
  const treeSha = await getCommitTreeSha(
    owner,
    repo,
    ref
  );

  const { data } = await octokit.git.getTree({
    owner,
    repo,
    tree_sha: treeSha,
    recursive: "true",
  });

  const rawTree = Array.isArray(data.tree)
    ? data.tree
    : [];

  const filtered = filterSourceFiles(rawTree);

  const files = selectAnalysisFiles(
    filtered.files,
    MAX_ANALYZED_FILES
  );

  const manifests = filterManifestFiles(rawTree);

  const selectedPaths = new Set(
    files.map((file) => file.path)
  );

  const limitSkipped = filtered.files
    .filter((file) =>
      !selectedPaths.has(file.path)
    )
    .map((file) => ({
      path: file.path,
      language: file.language,
      reason: "Analysis file selection limit",
    }));

  const skippedFiles =
    filtered.totalFiles - files.length;

  const languageStats = buildLanguageStatistics(
    filtered.files
  );

  console.info(
    "[analysis] GitHub tree files=%d candidates=%d selected=%d manifests=%d skipped=%d truncated=%s",

    filtered.totalFiles,

    filtered.files.length,

    files.length,

    manifests.length,

    skippedFiles,

    Boolean(data.truncated)
  );

  return {
    // Existing response fields
    files,

    totalFiles: filtered.totalFiles,

    skippedFiles,

    truncated: Boolean(data.truncated),

    // Extended response fields
    treeSha,

    supportedFileCount: filtered.files.length,

    manifests,

    languageStats,

    detectedLanguages: languageStats.map(
      (item) => item.name
    ),

    skippedDetails: [
      ...filtered.skippedDetails,
      ...limitSkipped,
    ],

    allSourceFiles: filtered.files.map((file) => ({
      path: file.path,
      sha: file.sha,
      size: file.size,
      language: file.language,
      extension: file.extension,
      role: file.role,
    })),
  };
}

/* ========================================
   Potential Secret Detection

   Best-effort detection only.
   Not a complete secret scanner.
   ======================================== */

export function containsPotentialSecrets(content) {
  const text = String(content || "");

  const patterns = [
    // Private keys
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/,

    // GitHub tokens
    /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,

    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,

    // AWS access keys
    /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,

    // Common API key formats
    /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,

    /\bgsk_[A-Za-z0-9]{20,}\b/,

    // Google API keys
    /\bAIza[A-Za-z0-9_-]{35}\b/,

    // Slack tokens
    /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,

    // Connection strings with credentials
    /(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql):\/\/[^:\s]+:[^@\s]+@/i,

    // Common hardcoded secret assignments
    /(?:password|api[_-]?key|client[_-]?secret|access[_-]?token|jwt[_-]?secret)\s*[:=]\s*["'][^"'\r\n]{8,}["']/i,
  ];

  return patterns.some((pattern) =>
    pattern.test(text)
  );
}

/* ========================================
   Source Content Validation
   ======================================== */

function validateSourceContent(
  content,
  filePath,
  maxBytes
) {
  if (
    Buffer.byteLength(content, "utf8") > maxBytes
  ) {
    throw new Error(
      `File exceeds the analysis size limit: ${filePath}`
    );
  }

  if (content.includes("\u0000")) {
    throw new Error(
      `Binary file is not supported: ${filePath}`
    );
  }

  if (content.includes("\uFFFD")) {
    throw new Error(
      `Unsupported or invalid UTF-8 encoding: ${filePath}`
    );
  }

  if (
    content.startsWith(
      "version https://git-lfs.github.com/spec/v1"
    )
  ) {
    throw new Error(
      `Git LFS pointer is not supported: ${filePath}`
    );
  }

  if (containsPotentialSecrets(content)) {
    throw new Error(
      `Potential sensitive credentials detected: ${filePath}`
    );
  }
}

/* ========================================
   Internal GitHub Text Fetcher
   ======================================== */

async function fetchTextFile(
  owner,
  repo,
  path,
  ref,
  maxBytes
) {
  if (isSensitiveFile(path)) {
    throw new Error(
      `Sensitive file is excluded from analysis: ${path}`
    );
  }

  const params = {
    owner,
    repo,
    path,
  };

  if (ref) {
    params.ref = ref;
  }

  const { data } = await octokit.repos.getContent(
    params
  );

  if (
    Array.isArray(data) ||
    data.type !== "file" ||
    typeof data.content !== "string" ||
    data.encoding !== "base64"
  ) {
    throw new Error(
      `Cannot read file content: ${path}`
    );
  }

  if (
    Number.isFinite(data.size) &&
    data.size > maxBytes
  ) {
    throw new Error(
      `File exceeds the analysis size limit: ${path}`
    );
  }

  const buffer = Buffer.from(
    data.content,
    "base64"
  );

  if (buffer.length > maxBytes) {
    throw new Error(
      `File exceeds the analysis size limit: ${path}`
    );
  }

  const content = buffer.toString("utf8");

  validateSourceContent(
    content,
    path,
    maxBytes
  );

  return {
    content,

    sha: data.sha,

    size: buffer.length,
  };
}

/* ========================================
   Fetch Source Code

   Existing function signature preserved.
   Optional ref pins the requested revision.
   ======================================== */

export async function getFileContent(
  owner,
  repo,
  path,
  ref
) {
  const result = await fetchTextFile(
    owner,
    repo,
    path,
    ref,
    MAX_SOURCE_FILE_BYTES
  );

  return result.content;
}

/* ========================================
   Content Hash
   ======================================== */

export function createContentHash(content) {
  return createHash("sha256")
    .update(String(content || ""), "utf8")
    .digest("hex");
}

/* ========================================
   Source Code Snapshot
   ======================================== */

export async function getSourceFile(
  owner,
  repo,
  file,
  commitReference
) {
  const path =
    typeof file === "string"
      ? file
      : file.path;

  const result = await fetchTextFile(
    owner,
    repo,
    path,
    commitReference,
    MAX_SOURCE_FILE_BYTES
  );

  const lines = result.content
    .split(/\r\n|\n|\r/);

  const lineCount = result.content.length
    ? lines.length -
      (lines[lines.length - 1] === "" ? 1 : 0)
    : 0;

  return {
    path,

    name: getFilename(path),

    extension: getFileExtension(path),

    language: detectLanguage(path),

    role: classifyFile(path),

    content: result.content,

    contentHash: createContentHash(result.content),

    blobSha: result.sha,

    commitReference: commitReference || null,

    size: result.size,

    lineCount,

    analysisStatus: "pending",
  };
}

/* ========================================
   Fetch Multiple Source Files

   Controlled concurrency avoids sending
   all GitHub requests simultaneously.
   ======================================== */

export async function getSourceFiles(
  owner,
  repo,
  files,
  commitReference,
  concurrency = 4
) {
  const sourceFiles = [];

  const failedFiles = [];

  const batchSize = Math.min(
    5,
    Math.max(
      1,
      Math.floor(Number(concurrency) || 4)
    )
  );

  const selected = (files || [])
    .slice(0, MAX_ANALYZED_FILES);

  for (
    let index = 0;
    index < selected.length;
    index += batchSize
  ) {
    const batch = selected.slice(
      index,
      index + batchSize
    );

    const results = await Promise.allSettled(
      batch.map((file) =>
        getSourceFile(
          owner,
          repo,
          file,
          commitReference
        )
      )
    );

    results.forEach((result, resultIndex) => {
      const file = batch[resultIndex];

      const path =
        typeof file === "string"
          ? file
          : file.path;

      if (result.status === "fulfilled") {
        if (result.value.content.trim()) {
          sourceFiles.push(result.value);
        } else {
          failedFiles.push({
            path,

            language: detectLanguage(path),

            reason: "Empty source file",
          });
        }
      } else {
        failedFiles.push({
          path,

          language: detectLanguage(path),

          reason:
            result.reason?.message ||
            "Source file could not be fetched",
        });
      }
    });
  }

  return {
    files: sourceFiles,

    failedFiles,

    analyzedFileCount: sourceFiles.length,

    failedFileCount: failedFiles.length,

    sourceSizeBytes: sourceFiles.reduce(
      (total, file) => total + file.size,
      0
    ),
  };
}

/* ========================================
   Fetch Dependency Manifests
   ======================================== */

export async function getManifestFiles(
  owner,
  repo,
  manifests,
  commitReference
) {
  const files = [];

  const failedFiles = [];

  const selected = (manifests || [])
    .slice(0, MAX_MANIFEST_FILES);

  for (const manifest of selected) {
    const path =
      typeof manifest === "string"
        ? manifest
        : manifest.path;

    try {
      const result = await fetchTextFile(
        owner,
        repo,
        path,
        commitReference,
        MAX_MANIFEST_BYTES
      );

      files.push({
        path,

        name: getFilename(path),

        language: detectLanguage(path),

        packageManager: detectPackageManager(path),

        content: result.content,

        size: result.size,

        contentHash: createContentHash(result.content),

        commitReference: commitReference || null,
      });
    } catch (error) {
      failedFiles.push({
        path,

        reason:
          error.message ||
          "Manifest could not be fetched",
      });
    }
  }

  return {
    files,
    failedFiles,
  };
}

/* ========================================
   Recent Commit History
   ======================================== */

export async function getRecentCommits(
  owner,
  repo,
  limit = 20,
  ref
) {
  const safeLimit = Math.min(
    100,
    Math.max(
      1,
      Math.floor(Number(limit) || 20)
    )
  );

  const params = {
    owner,
    repo,
    per_page: safeLimit,
  };

  if (ref) {
    params.sha = ref;
  }

  const { data } = await octokit.repos.listCommits(
    params
  );

  return data.map((commit) => ({
    sha: commit.sha,

    message: commit.commit.message,

    author: commit.commit.author?.name,

    date: commit.commit.author?.date,

    url: commit.html_url,
  }));
}

/* ========================================
   README Extraction
   ======================================== */

export async function getReadme(
  owner,
  repo,
  ref
) {
  try {
    const params = {
      owner,
      repo,
    };

    if (ref) {
      params.ref = ref;
    }

    const { data } = await octokit.repos.getReadme(
      params
    );

    if (
      typeof data.content !== "string" ||
      data.encoding !== "base64"
    ) {
      return null;
    }

    if (
      Number.isFinite(data.size) &&
      data.size > MAX_SOURCE_FILE_BYTES
    ) {
      return null;
    }

    const content = Buffer.from(
      data.content,
      "base64"
    ).toString("utf8");

    validateSourceContent(
      content,
      data.path || "README.md",
      MAX_SOURCE_FILE_BYTES
    );

    return content;
  } catch {
    return null;
  }
}

/* ========================================
   Complete Repository Extraction

   Main entry point for the upgraded
   analysis pipeline.
   ======================================== */

export async function extractRepository(
  githubUrl
) {
  const { owner, repo } = parseGithubUrl(
    githubUrl
  );
const allowedOwner =
  process.env.GITHUB_ALLOWED_OWNER?.trim();

if (!allowedOwner) {
  throw Object.assign(
    new Error(
      "GITHUB_ALLOWED_OWNER must be configured"
    ),
    { statusCode: 503 }
  );
}

if (
  owner.toLowerCase() !==
  allowedOwner.toLowerCase()
) {
  throw Object.assign(
    new Error(
      "Repository owner is not permitted"
    ),
    { statusCode: 403 }
  );
}
  const metadata = await getRepoMetadata(
    owner,
    repo
  );

  const commitReference =
    await getLatestCommitSha(
      owner,
      repo,
      metadata.defaultBranch
    );

  const tree = await getFileTree(
    owner,
    repo,
    commitReference
  );

  const [
    sourceResult,
    manifestResult,
    readme,
    githubLanguages,
  ] = await Promise.all([
    getSourceFiles(
      owner,
      repo,
      tree.files,
      commitReference
    ),

    getManifestFiles(
      owner,
      repo,
      tree.manifests,
      commitReference
    ),

    getReadme(
      owner,
      repo,
      commitReference
    ),

    getRepositoryLanguages(
      owner,
      repo
    ).catch(() => []),
  ]);

  const languageStats = tree.languageStats.map(
    (language) => {
      const analyzed = sourceResult.files.filter(
        (file) =>
          file.language === language.name
      );

      return {
        ...language,

        analyzedFileCount: analyzed.length,

        totalLines: analyzed.reduce(
          (total, file) =>
            total + file.lineCount,
          0
        ),
      };
    }
  );

  const limitations = [
    `Analysis is limited to ${MAX_ANALYZED_FILES} source files.`,

    `Individual source files are limited to ${MAX_SOURCE_FILE_BYTES / 1024} KB.`,

    "Language detection is primarily based on file extensions.",

    "File roles and priorities are heuristic estimates.",

    "Secret detection is best-effort and cannot guarantee that all credentials are excluded.",

    "GitHub language statistics may reflect the current default branch rather than the analyzed commit.",
  ];

  if (tree.truncated) {
    limitations.push(
      "GitHub returned a truncated repository tree."
    );
  }

  return {
    owner,

    repo,

    metadata,

    branch: metadata.defaultBranch,

    commitReference,

    sourceCommitVerified: false,

    sourceCommitPinned: true,

    sourceFiles: sourceResult.files,

    manifests: manifestResult.files,

    readme,

    languages: languageStats,

    githubLanguages,

    detectedLanguages: tree.detectedLanguages,

    allSourceFiles: tree.allSourceFiles,

    failedFiles: sourceResult.failedFiles,

    failedManifests: manifestResult.failedFiles,

    analysisStats: {
      analyzedFileCount:
        sourceResult.analyzedFileCount,

      skippedFileCount:
        Math.max(
          0,
          tree.totalFiles -
          sourceResult.analyzedFileCount
        ),

      totalRepositoryFiles:
        tree.totalFiles,

      supportedFileCount:
        tree.supportedFileCount,

      failedFileCount:
        sourceResult.failedFileCount,

      sourceSizeBytes:
        sourceResult.sourceSizeBytes,

      treeTruncated:
        tree.truncated,

      languageCount:
        languageStats.length,

      totalLines:
        sourceResult.files.reduce(
          (total, file) =>
            total + file.lineCount,
          0
        ),

      skippedFiles: [
        ...tree.skippedDetails,
        ...sourceResult.failedFiles,
      ].slice(0, 500),

      limitations,
    },
  };
}