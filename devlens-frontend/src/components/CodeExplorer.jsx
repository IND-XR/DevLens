
import {
  sourceAPI,
  isRequestCancelled,
} from "../services/api";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  FileText,
  File,
  ChevronRight,
  ChevronDown,
  Search,
  Code2,
  Copy,
  Check,
  AlertTriangle,
  ShieldAlert,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Braces,
  BookOpen,
  Loader2,
  RefreshCw,
  Info,
  WrapText,
  Download,
  X,
} from "lucide-react";

/* ========================================
   File Language Configuration
   ======================================== */

const LANGUAGES = {
  js: "JavaScript",
  jsx: "JavaScript JSX",
  ts: "TypeScript",
  tsx: "TypeScript JSX",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  java: "Java",
  cpp: "C++",
  c: "C",
  h: "C/C++ Header",
  cs: "C#",
  php: "PHP",
  go: "Go",
  rs: "Rust",
  rb: "Ruby",
  html: "HTML",
  css: "CSS",
  scss: "SCSS",
  json: "JSON",
  sql: "SQL",
  md: "Markdown",
  yaml: "YAML",
  yml: "YAML",
  xml: "XML",
  sh: "Shell",
  txt: "Plain Text",
};

const SEVERITY_COLORS = {
  CRITICAL: "var(--dl-error)",
  HIGH: "#fb923c",
  MEDIUM: "var(--dl-warning)",
  LOW: "var(--dl-info)",
  UNKNOWN: "var(--dl-text-muted)",
};

const SEVERITY_PRIORITY = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  UNKNOWN: 4,
};

/* ========================================
   Utility Functions
   ======================================== */

function getExtension(path = "") {
  const name = path.split("/").pop() || "";

  return name.includes(".")
    ? name.split(".").pop().toLowerCase()
    : "";
}

function getLanguage(path) {
  return (
    LANGUAGES[getExtension(path)] ||
    "Plain Text"
  );
}

function getFileName(path = "") {
  return path.split("/").pop() || path;
}

function normalizeSeverity(value) {
  const severity = String(
    value || "UNKNOWN"
  ).toUpperCase();

  return severity in SEVERITY_PRIORITY
    ? severity
    : "UNKNOWN";
}

function getSeverityColor(severity) {
  return SEVERITY_COLORS[
    normalizeSeverity(severity)
  ];
}

function formatFileSize(bytes) {
  if (
    typeof bytes !== "number" ||
    !Number.isFinite(bytes)
  ) {
    return "Unavailable";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  return `${(bytes / 1024).toFixed(1)} KB`;
}

/* ========================================
   Normalize Source Files

   Supported formats:

   ["src/App.jsx"]

   OR

   [{
     path: "src/App.jsx",
     content: "...",
     language: "JavaScript",
     explanation: {...}
   }]
   ======================================== */

function normalizeFiles(files) {
  if (!Array.isArray(files)) {
    return [];
  }

  const uniqueFiles = new Map();

  files.forEach((file) => {
    const normalized =
      typeof file === "string"
        ? { path: file }
        : file;

    if (
      !normalized ||
      typeof normalized.path !== "string" ||
      !normalized.path.trim()
    ) {
      return;
    }

    const path = normalized.path
      .replaceAll("\\", "/")
      .replace(/^\/+/, "");

    if (!path) return;

    uniqueFiles.set(path, {
      ...normalized,
      path,
    });
  });

  return [...uniqueFiles.values()].sort(
    (first, second) =>
      first.path.localeCompare(second.path)
  );
}

/* ========================================
   Build Repository File Tree
   ======================================== */

function buildFileTree(files) {
  const root = {
    name: "root",
    path: "",
    type: "directory",
    children: [],
  };

  files.forEach((file) => {
    const parts = file.path
      .split("/")
      .filter(Boolean);

    let current = root;

    parts.forEach((part, index) => {
      const isFile =
        index === parts.length - 1;

      const path = parts
        .slice(0, index + 1)
        .join("/");

      let node = current.children.find(
        (child) =>
          child.name === part &&
          child.type ===
            (isFile ? "file" : "directory")
      );

      if (!node) {
        node = {
          name: part,
          path,
          type: isFile
            ? "file"
            : "directory",
          children: [],
        };

        current.children.push(node);
      }

      current = node;
    });
  });

  function sortNodes(nodes) {
    nodes.sort((first, second) => {
      if (first.type !== second.type) {
        return first.type === "directory"
          ? -1
          : 1;
      }

      return first.name.localeCompare(
        second.name
      );
    });

    nodes.forEach((node) => {
      if (node.children.length) {
        sortNodes(node.children);
      }
    });
  }

  sortNodes(root.children);

  return root.children;
}

/* ========================================
   File Icon
   ======================================== */

function FileIcon({
  path,
  size = 15,
}) {
  const extension = getExtension(path);

  const codeExtensions = [
    "js", "jsx", "ts", "tsx",
    "mjs", "cjs", "py", "java",
    "cpp", "c", "cs", "php",
    "go", "rs", "rb", "html",
    "css", "scss", "sql", "sh",
  ];

  if (extension === "json") {
    return (
      <FileJson
        size={size}
        className="
          shrink-0
          text-[var(--dl-accent)]
        "
      />
    );
  }

  if (codeExtensions.includes(extension)) {
    return (
      <FileCode2
        size={size}
        className="
          shrink-0
          text-[var(--dl-info)]
        "
      />
    );
  }

  if (
    ["md", "txt", "yaml", "yml"].includes(
      extension
    )
  ) {
    return (
      <FileText
        size={size}
        className="
          shrink-0
          text-[var(--dl-text-secondary)]
        "
      />
    );
  }

  return (
    <File
      size={size}
      className="
        shrink-0
        text-[var(--dl-text-muted)]
      "
    />
  );
}

/* ========================================
   Lightweight Syntax Highlighting

   Source code is rendered as React text.
   No dangerouslySetInnerHTML is used.
   ======================================== */

const KEYWORDS = new Set(
  `
  const let var function async await
  return if else switch case break
  continue for while do try catch
  finally throw new class extends
  constructor super this import export
  default from as public private protected
  static final abstract interface implements
  package void int float double long short
  boolean char byte String def lambda
  elif except raise pass yield with
  in is not and or global nonlocal
  assert del print struct enum namespace
  using template typename auto include
  null undefined true false None True False
  type readonly keyof typeof instanceof
  require module exports
  SELECT FROM WHERE INSERT INTO UPDATE
  DELETE JOIN LEFT RIGHT INNER OUTER
  CREATE TABLE DROP ALTER GROUP BY
  ORDER HAVING DISTINCT LIMIT VALUES
  `.trim().split(/\s+/)
);

const TOKEN_PATTERN =
  /(\/\/.*$|#.*$|--\s.*$|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b)/g;

function HighlightedLine({
  text,
  language,
}) {
  if (
    language === "Plain Text" ||
    language === "Markdown"
  ) {
    return <>{text || " "}</>;
  }

  const tokens = [];
  const pattern = new RegExp(
    TOKEN_PATTERN.source,
    "g"
  );

  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text))) {
    const token = match[0];

    if (match.index > lastIndex) {
      tokens.push({
        text: text.slice(
          lastIndex,
          match.index
        ),
        color: null,
      });
    }

    let color = null;

    if (
      token.startsWith("//") ||
      token.startsWith("/*") ||
      token.startsWith("#") ||
      token.startsWith("--")
    ) {
      color = "var(--dl-code-comment)";
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith("`")
    ) {
      color = "var(--dl-code-string)";
    } else if (/^\d/.test(token)) {
      color = "var(--dl-code-number)";
    } else if (KEYWORDS.has(token)) {
      color = "var(--dl-code-keyword)";
    } else if (
      /^\s*\(/.test(
        text.slice(pattern.lastIndex)
      )
    ) {
      color = "var(--dl-code-function)";
    }

    tokens.push({
      text: token,
      color,
    });

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({
      text: text.slice(lastIndex),
      color: null,
    });
  }

  return (
    <>
      {tokens.length
        ? tokens.map((token, index) => (
            <span
              key={index}
              style={{
                color: token.color || undefined,
              }}
            >
              {token.text}
            </span>
          ))
        : " "}
    </>
  );
}

/* ========================================
   Repository Tree Node
   ======================================== */

function TreeNode({
  node,
  depth = 0,
  selectedPath,
  expandedFolders,
  onToggleFolder,
  onSelectFile,
  issueCounts,
  searching,
}) {
  const isDirectory =
    node.type === "directory";

  const expanded =
    searching ||
    expandedFolders.has(node.path);

  const selected =
    selectedPath === node.path;

  const count =
    issueCounts.get(node.path) || 0;

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (isDirectory) {
            onToggleFolder(node.path);
          } else {
            onSelectFile(node.path);
          }
        }}
        aria-expanded={
          isDirectory
            ? expanded
            : undefined
        }
        aria-current={
          selected
            ? "true"
            : undefined
        }
        title={node.path}
        style={{
          paddingLeft: 10 + depth * 13,
        }}
        className={`
          flex min-h-[32px] w-full
          items-center gap-2
          rounded-sm pr-2 text-left
          text-[11px]
          ${
            selected
              ? "bg-[var(--dl-info-bg)] text-[var(--dl-info)]"
              : "text-[var(--dl-text-secondary)] hover:bg-[var(--dl-surface-hover)]"
          }
        `}
      >
        {isDirectory ? (
          <>
            {expanded ? (
              <ChevronDown
                size={12}
                className="shrink-0"
              />
            ) : (
              <ChevronRight
                size={12}
                className="shrink-0"
              />
            )}

            {expanded ? (
              <FolderOpen
                size={15}
                className="
                  shrink-0
                  text-[var(--dl-warning)]
                "
              />
            ) : (
              <Folder
                size={15}
                className="
                  shrink-0
                  text-[var(--dl-warning)]
                "
              />
            )}
          </>
        ) : (
          <>
            <span className="w-3 shrink-0" />

            <FileIcon path={node.path} />
          </>
        )}

        <span className="min-w-0 flex-1 truncate">
          {node.name}
        </span>

        {!isDirectory && count > 0 && (
          <span
            className="
              rounded-sm px-1.5 py-0.5
              text-[10px] tabular-nums
              bg-[var(--dl-warning-bg)]
              text-[var(--dl-warning)]
            "
          >
            {count}
          </span>
        )}
      </button>

      {isDirectory &&
        expanded &&
        node.children.map((child) => (
          <TreeNode
            key={child.path}
            node={child}
            depth={depth + 1}
            selectedPath={selectedPath}
            expandedFolders={expandedFolders}
            onToggleFolder={onToggleFolder}
            onSelectFile={onSelectFile}
            issueCounts={issueCounts}
            searching={searching}
          />
        ))}
    </div>
  );
}

/* ========================================
   Left Panel — File Explorer
   ======================================== */

function FileExplorerPanel({
  files,
  selectedPath,
  onSelectFile,
  issues,
  onClose,
}) {
  const [search, setSearch] =
    useState("");

  const [
    expandedFolders,
    setExpandedFolders,
  ] = useState(new Set());

  useEffect(() => {
    if (!selectedPath) return;

    const parts = selectedPath.split("/");

    setExpandedFolders((previous) => {
      const next = new Set(previous);

      for (
        let index = 1;
        index < parts.length;
        index++
      ) {
        next.add(
          parts.slice(0, index).join("/")
        );
      }

      return next;
    });
  }, [selectedPath]);

  const filteredFiles = useMemo(() => {
    const query = search.trim().toLowerCase();

    return files.filter((file) =>
      file.path.toLowerCase().includes(query)
    );
  }, [files, search]);

  const tree = useMemo(
    () => buildFileTree(filteredFiles),
    [filteredFiles]
  );

  const issueCounts = useMemo(() => {
    const counts = new Map();

    issues.forEach((issue) => {
      if (issue.file) {
        counts.set(
          issue.file,
          (counts.get(issue.file) || 0) + 1
        );
      }
    });

    return counts;
  }, [issues]);

  function toggleFolder(path) {
    setExpandedFolders((previous) => {
      const next = new Set(previous);

      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }

      return next;
    });
  }

  return (
    <aside
      className="
        flex min-h-0 flex-col
        border-b border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        lg:border-b-0 lg:border-r
      "
    >
      <div
        className="
          flex h-12 shrink-0
          items-center justify-between
          border-b border-[var(--dl-border)]
          px-3
        "
      >
        <span className="dl-section-label">
          Explorer
        </span>

        <button
          type="button"
          onClick={onClose}
          title="Hide file explorer"
          aria-label="Hide file explorer"
          className="dl-icon-button"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      {/* File Search */}

      {/* File Search */}

<div className="p-3">
  <div
    className="
      flex h-10 w-full items-center gap-3
      rounded-lg border border-[var(--dl-border)]
      bg-[var(--dl-surface)] px-3
      transition-colors
      focus-within:border-[var(--dl-accent)]
    "
  >
    <Search
      size={16}
      strokeWidth={1.8}
      className="
        pointer-events-none shrink-0
        text-[var(--dl-text-muted)]
      "
    />

    <input
      type="search"
      value={search}
      onChange={(event) =>
        setSearch(event.target.value)
      }
      aria-label="Search repository files"
      placeholder="Find a file..."
      className="
        min-w-0 flex-1
        text-xs
        text-[var(--dl-text)]
        placeholder:text-[var(--dl-text-muted)]
      "
      style={{
        width: "100%",
        padding: 0,
        margin: 0,
        border: "none",
        borderRadius: 0,
        background: "transparent",
        outline: "none",
        boxShadow: "none",
      }}
    />

    {search && (
      <button
        type="button"
        onClick={() => setSearch("")}
        title="Clear search"
        aria-label="Clear file search"
        className="
          shrink-0
          text-[var(--dl-text-muted)]
          hover:text-[var(--dl-text)]
        "
      >
        <X size={14} />
      </button>
    )}
  </div>
</div>

      <div
        className="
          flex items-center justify-between
          px-3 pb-3 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        <span>Source files</span>

        <span className="tabular-nums">
          {filteredFiles.length}
        </span>
      </div>

      {/* File Tree */}

      <div
        className="
          min-h-[160px] max-h-[280px]
          flex-1 overflow-auto px-2 pb-4
          lg:max-h-none
        "
      >
        {tree.length ? (
          tree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              selectedPath={selectedPath}
              expandedFolders={expandedFolders}
              onToggleFolder={toggleFolder}
              onSelectFile={onSelectFile}
              issueCounts={issueCounts}
              searching={Boolean(search.trim())}
            />
          ))
        ) : (
          <p
            className="
              px-3 py-8 text-center
              text-xs
              text-[var(--dl-text-muted)]
            "
          >
            No matching files.
          </p>
        )}
      </div>

      <div
        className="
          shrink-0 border-t
          border-[var(--dl-border)]
          p-3 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        {files.length} available file paths
      </div>
    </aside>
  );
}

/* ========================================
   Copy Source Button
   ======================================== */

function CopySourceButton({ content }) {
  const [status, setStatus] =
    useState("idle");

  useEffect(() => {
    if (status === "idle") return;

    const timeout = setTimeout(() => {
      setStatus("idle");
    }, 2000);

    return () => clearTimeout(timeout);
  }, [status]);

  async function copySource() {
    try {
      await navigator.clipboard.writeText(
        content
      );

      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={copySource}
      title="Copy source code"
      className="
        dl-button dl-button-ghost
        text-[11px]
      "
    >
      {status === "copied" ? (
        <>
          <Check
            size={14}
            className="text-[var(--dl-success)]"
          />
          Copied
        </>
      ) : status === "failed" ? (
        "Copy failed"
      ) : (
        <>
          <Copy size={14} />
          Copy
        </>
      )}
    </button>
  );
}

/* ========================================
   Download Source File
   ======================================== */

function downloadSource(path, content) {
  const blob = new Blob(
    [content],
    {
      type: "text/plain;charset=utf-8",
    }
  );

  const url = URL.createObjectURL(blob);

  const anchor =
    document.createElement("a");

  anchor.href = url;

  anchor.download =
    getFileName(path) || "source.txt";

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/* ========================================
   Source Code Editor
   ======================================== */

function SourceEditor({
  file,
  issues,
  loading,
  error,
  onRetry,
  selectedLine,
  onSelectLine,
}) {
  const [wordWrap, setWordWrap] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const editorRef = useRef(null);

  const hasContent =
    typeof file?.content === "string";

  const content = hasContent
    ? file.content
    : "";

  const language =
    file?.language ||
    getLanguage(file?.path);

  const lines = useMemo(
    () => hasContent
      ? content.split(/\r?\n/)
      : [],
    [content, hasContent]
  );

  const lineIssues = useMemo(() => {
    const map = new Map();

    issues.forEach((issue) => {
      const line = Number(issue.line);

      if (
        Number.isInteger(line) &&
        line > 0
      ) {
        const existing =
          map.get(line) || [];

        map.set(line, [
          ...existing,
          issue,
        ]);
      }
    });

    return map;
  }, [issues]);

  const searchMatches = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return lines
      .map((line, index) => ({
        line,
        number: index + 1,
      }))
      .filter((item) =>
        item.line.toLowerCase().includes(query)
      )
      .map((item) => item.number);
  }, [lines, search]);

  const searchMatchSet = useMemo(
    () => new Set(searchMatches),
    [searchMatches]
  );

  useEffect(() => {
    setSearch("");
  }, [file?.path]);

  useEffect(() => {
    if (!selectedLine || !editorRef.current) {
      return;
    }

    const target =
      editorRef.current.querySelector(
        `[data-line="${Number(selectedLine)}"]`
      );

    target?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [selectedLine, file?.path, loading]);

  function nextSearchMatch() {
    if (!searchMatches.length) return;

    const next = searchMatches.find(
      (line) => line > (selectedLine || 0)
    );

    onSelectLine(
      next || searchMatches[0]
    );
  }

  return (
    <section
      className="
        flex min-h-[500px] min-w-0
        flex-col
        bg-[var(--dl-editor-bg)]
      "
    >
      {/* Editor Toolbar */}

      <div
        className="
          flex min-h-[48px] shrink-0
          flex-wrap items-center
          justify-between gap-2
          border-b border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-3 py-2
        "
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileIcon path={file?.path || ""} />

          <span
            className="
              max-w-[180px] truncate
              text-xs font-medium
            "
            title={file?.path}
          >
            {file
              ? getFileName(file.path)
              : "No file selected"}
          </span>
        </div>

        {hasContent && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setWordWrap(
                  (previous) => !previous
                )
              }
              aria-pressed={wordWrap}
              aria-label="Toggle word wrap"
              title="Toggle word wrap"
              className="dl-icon-button"
              style={{
                color: wordWrap
                  ? "var(--dl-accent)"
                  : undefined,
              }}
            >
              <WrapText size={16} />
            </button>

            <CopySourceButton
              content={content}
            />

            <button
              type="button"
              onClick={() =>
                downloadSource(
                  file.path,
                  content
                )
              }
              title="Download source file"
              aria-label="Download source file"
              className="dl-icon-button"
            >
              <Download size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Breadcrumb */}

      {file && (
        <div
          className="
            flex shrink-0 flex-wrap
            items-center gap-1.5
            border-b border-[var(--dl-border)]
            px-4 py-3
            text-[10px]
            text-[var(--dl-text-muted)]
          "
        >
          {file.path.split("/").map(
            (part, index) => (
              <span
                key={`${part}-${index}`}
                className="
                  flex items-center gap-1.5
                "
              >
                {index > 0 && (
                  <ChevronRight size={11} />
                )}

                {part}
              </span>
            )
          )}
        </div>
      )}

      {/* Search Within Source */}

      {hasContent && (
        <div
          className="
            flex shrink-0 items-center gap-2
            border-b border-[var(--dl-border)]
            px-3 py-2
          "
        >
          <Search
            size={14}
            className="
              shrink-0
              text-[var(--dl-text-muted)]
            "
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                nextSearchMatch();
              }
            }}
            placeholder="Search in source code..."
            aria-label="Search source code"
            className="
              min-w-0 flex-1 bg-transparent
              text-[11px] outline-none
            "
          />

          {search.trim() && (
            <>
              <span
                className="
                  shrink-0 text-[10px]
                  text-[var(--dl-text-muted)]
                "
              >
                {searchMatches.length} lines
              </span>

              <button
                type="button"
                onClick={nextSearchMatch}
                disabled={!searchMatches.length}
                title="Next matching line"
                aria-label="Next matching line"
                className="dl-icon-button"
              >
                <ChevronDown size={14} />
              </button>

              <button
                type="button"
                onClick={() => setSearch("")}
                title="Clear search"
                aria-label="Clear source search"
                className="dl-icon-button"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      )}

      {/* Editor Content */}

      {loading ? (
        <div
          role="status"
          className="
            flex min-h-[360px] flex-1
            flex-col items-center
            justify-center gap-3
          "
        >
          <Loader2
            size={25}
            className="
              animate-spin
              text-[var(--dl-accent)]
            "
          />

          <p className="dl-muted text-xs">
            Loading source file...
          </p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="
            flex min-h-[360px] flex-1
            flex-col items-center
            justify-center px-6 text-center
          "
        >
          <AlertTriangle
            size={28}
            className="text-[var(--dl-error)]"
          />

          <h3 className="mt-4 text-sm font-semibold">
            Unable to load source
          </h3>

          <p className="dl-muted mt-2 max-w-sm text-xs">
            {error}
          </p>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="
                dl-button dl-button-secondary
                mt-5
              "
            >
              <RefreshCw size={14} />
              Try again
            </button>
          )}
        </div>
      ) : !hasContent ? (
        <div
          className="
            flex min-h-[360px] flex-1
            flex-col items-center
            justify-center px-6 text-center
          "
        >
          <Code2
            size={38}
            strokeWidth={1.3}
            className="text-[var(--dl-text-muted)]"
          />

          <h3 className="mt-5 text-sm font-semibold">
            {file
              ? "Source content unavailable"
              : "Select a source file"}
          </h3>

          <p
            className="
              mt-3 max-w-sm text-xs
              leading-relaxed
              text-[var(--dl-text-muted)]
            "
          >
            {file
              ? "This report contains the file path but does not contain the complete source code. Source retrieval must be enabled in the backend."
              : "Choose a file from the repository explorer to inspect its source code and reported findings."}
          </p>
        </div>
      ) : (
        <div
          ref={editorRef}
          className="
            min-h-[360px] max-h-[650px]
            flex-1 overflow-auto
            py-3 font-mono
            text-[12px] leading-6
          "
        >
          {lines.map((line, index) => {
            const lineNumber = index + 1;

            const findings =
              lineIssues.get(lineNumber) || [];

            const selected =
              selectedLine === lineNumber;

            const matches =
              searchMatchSet.has(lineNumber);

            const highestSeverity = findings
              .map((issue) =>
                normalizeSeverity(issue.severity)
              )
              .sort(
                (first, second) =>
                  SEVERITY_PRIORITY[first] -
                  SEVERITY_PRIORITY[second]
              )[0];

            const markerColor =
              highestSeverity
                ? getSeverityColor(
                    highestSeverity
                  )
                : "transparent";

            return (
              <div
                key={lineNumber}
                data-line={lineNumber}
                className={`
                  flex min-h-[24px]
                  ${
                    wordWrap
                      ? "w-full"
                      : "min-w-max"
                  }
                  ${
                    selected
                      ? "bg-[var(--dl-info-bg)]"
                      : matches
                        ? "bg-[var(--dl-warning-bg)]"
                        : findings.length
                          ? "bg-[var(--dl-warning-bg)]"
                          : ""
                  }
                `}
                style={{
                  borderLeft:
                    `2px solid ${markerColor}`,
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectLine(lineNumber)
                  }
                  title={
                    findings.length
                      ? `${findings.length} reported findings`
                      : `Select line ${lineNumber}`
                  }
                  className="
                    flex w-14 shrink-0
                    select-none items-start
                    justify-end gap-1
                    pr-3 text-[11px]
                    text-[var(--dl-text-muted)]
                  "
                >
                  {findings.length > 0 && (
                    <AlertTriangle
                      size={11}
                      className="mt-1.5 shrink-0"
                      style={{
                        color: markerColor,
                      }}
                    />
                  )}

                  {lineNumber}
                </button>

                <code
                  className={`
                    flex-1 pr-5
                    text-[var(--dl-text)]
                    ${
                      wordWrap
                        ? "min-w-0 whitespace-pre-wrap break-all"
                        : "whitespace-pre"
                    }
                  `}
                  style={{
                    tabSize: 2,
                  }}
                >
                  <HighlightedLine
                    text={line}
                    language={language}
                  />
                </code>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Status Bar */}

      <div
        className="
          flex min-h-[30px] shrink-0
          flex-wrap items-center
          justify-between gap-2
          border-t border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-3 py-2 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        <span>
          {hasContent
            ? `${lines.length} lines`
            : "Source unavailable"}
        </span>

        <div className="flex items-center gap-3">
          {selectedLine && (
            <span>Ln {selectedLine}</span>
          )}

          <span>{language}</span>

          {hasContent && <span>UTF-8</span>}
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Inspector Section
   ======================================== */

function InspectorSection({
  title,
  icon: Icon,
  children,
}) {
  return (
    <section
      className="
        border-b border-[var(--dl-border)]
        p-4
      "
    >
      <div className="mb-4 flex items-center gap-2">
        <Icon
          size={15}
          className="text-[var(--dl-accent)]"
        />

        <h3 className="text-xs font-semibold">
          {title}
        </h3>
      </div>

      {children}
    </section>
  );
}

/* ========================================
   File Explanation
   ======================================== */

function FileExplanation({
  explanation,
  loading,
  error,
  onExplain,
  level,
  onLevelChange,
}) {
  const levels = [
    {
      id: "beginner",
      label: "Beginner",
    },
    {
      id: "intermediate",
      label: "Intermediate",
    },
    {
      id: "advanced",
      label: "Advanced",
    },
  ];

  const summary =
    typeof explanation === "string"
      ? explanation
      : explanation?.summary;

  const purpose =
    explanation?.purpose;

  const responsibilities =
    Array.isArray(explanation?.responsibilities)
      ? explanation.responsibilities
      : [];

  const dependencies =
    Array.isArray(explanation?.dependencies)
      ? explanation.dependencies
      : [];

  const functions =
    Array.isArray(explanation?.functions)
      ? explanation.functions
      : [];

  return (
    <InspectorSection
      title="Code explanation"
      icon={BookOpen}
    >
      {/* Explanation Level */}

      <div
        className="
          mb-4 grid grid-cols-3
          gap-1 rounded-md border
          border-[var(--dl-border)]
          bg-[var(--dl-bg)] p-1
        "
      >
        {levels.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              onLevelChange(item.id)
            }
            aria-pressed={level === item.id}
            disabled={loading}
            className={`
              rounded-sm px-1 py-2
              text-[9px]
              ${
                level === item.id
                  ? "bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]"
                  : "text-[var(--dl-text-muted)]"
              }
            `}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div
          role="status"
          className="
            flex items-center gap-2
            py-5 text-xs
            text-[var(--dl-text-muted)]
          "
        >
          <Loader2
            size={16}
            className="
              animate-spin
              text-[var(--dl-accent)]
            "
          />

          Generating explanation...
        </div>
      ) : error ? (
        <p
          role="alert"
          className="
            text-xs leading-relaxed
            text-[var(--dl-error)]
          "
        >
          {error}
        </p>
      ) : explanation ? (
        <div className="space-y-5">
          {summary && (
            <p
              className="
                whitespace-pre-wrap
                break-words text-xs
                leading-relaxed
                text-[var(--dl-text-secondary)]
              "
            >
              {summary}
            </p>
          )}

          {purpose && (
            <div>
              <p className="dl-section-label mb-2">
                File purpose
              </p>

              <p
                className="
                  text-xs leading-relaxed
                  text-[var(--dl-text-secondary)]
                "
              >
                {purpose}
              </p>
            </div>
          )}

          {responsibilities.length > 0 && (
            <div>
              <p className="dl-section-label mb-3">
                Responsibilities
              </p>

              <ul className="space-y-2">
                {responsibilities.map(
                  (item, index) => (
                    <li
                      key={index}
                      className="
                        flex items-start gap-2
                        text-xs leading-relaxed
                        text-[var(--dl-text-secondary)]
                      "
                    >
                      <span
                        className="
                          mt-1.5 h-1.5 w-1.5
                          shrink-0 rounded-full
                          bg-[var(--dl-accent)]
                        "
                      />

                      {typeof item === "string"
                        ? item
                        : item.description ||
                          item.name ||
                          "Unspecified responsibility"}
                    </li>
                  )
                )}
              </ul>
            </div>
          )}

          {dependencies.length > 0 && (
            <div>
              <p className="dl-section-label mb-3">
                Dependencies
              </p>

              <div className="flex flex-wrap gap-2">
                {dependencies.map(
                  (dependency, index) => (
                    <span
                      key={index}
                      className="
                        max-w-full break-all
                        rounded-sm border
                        border-[var(--dl-border)]
                        px-2 py-1 font-mono
                        text-[10px]
                        text-[var(--dl-info)]
                      "
                    >
                      {typeof dependency === "string"
                        ? dependency
                        : dependency.name ||
                          dependency.path ||
                          "Unknown"}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

          {functions.length > 0 && (
            <div>
              <p className="dl-section-label mb-3">
                Functions
              </p>

              <div className="space-y-3">
                {functions.map(
                  (item, index) => (
                    <article
                      key={index}
                      className="
                        rounded-md border
                        border-[var(--dl-border)]
                        bg-[var(--dl-bg)] p-3
                      "
                    >
                      <p
                        className="
                          break-all font-mono
                          text-[11px]
                          text-[var(--dl-syntax)]
                        "
                      >
                        {item.name ||
                          "Unnamed function"}
                      </p>

                      {item.description && (
                        <p
                          className="
                            mt-2 text-[11px]
                            leading-relaxed
                            text-[var(--dl-text-secondary)]
                          "
                        >
                          {item.description}
                        </p>
                      )}

                      {item.parameters && (
                        <p
                          className="
                            mt-2 break-words
                            text-[10px]
                            text-[var(--dl-text-muted)]
                          "
                        >
                          Parameters:{" "}
                          {Array.isArray(
                            item.parameters
                          )
                            ? item.parameters
                                .map((parameter) =>
                                  typeof parameter ===
                                  "string"
                                    ? parameter
                                    : parameter.name ||
                                      "Unknown"
                                )
                                .join(", ")
                            : String(item.parameters)}
                        </p>
                      )}

                      {item.returns && (
                        <p
                          className="
                            mt-2 text-[10px]
                            text-[var(--dl-text-muted)]
                          "
                        >
                          Returns:{" "}
                          {String(item.returns)}
                        </p>
                      )}
                    </article>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p
          className="
            text-xs leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          No detailed explanation is
          available for this source file
          at the selected level.
        </p>
      )}

      {onExplain ? (
        <button
          type="button"
          onClick={onExplain}
          disabled={loading}
          className="
            dl-button dl-button-primary
            mt-4 w-full text-[11px]
          "
        >
          {loading ? (
            <Loader2
              size={15}
              className="animate-spin"
            />
          ) : (
            <Braces size={15} />
          )}

          {explanation
            ? "Regenerate explanation"
            : "Explain source code"}
        </button>
      ) : (
        <p
          className="
            mt-4 rounded-md
            border border-[var(--dl-border)]
            p-3 text-[10px]
            leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          AI explanation service is not
          connected for this report.
        </p>
      )}
    </InspectorSection>
  );
}

/* ========================================
   File Findings
   ======================================== */

function FileFindings({
  issues,
  selectedLine,
  onSelectLine,
}) {
  const sortedIssues = [...issues].sort(
    (first, second) =>
      SEVERITY_PRIORITY[
        normalizeSeverity(first.severity)
      ] -
      SEVERITY_PRIORITY[
        normalizeSeverity(second.severity)
      ]
  );

  return (
    <InspectorSection
      title={`Reported findings (${issues.length})`}
      icon={ShieldAlert}
    >
      {sortedIssues.length ? (
        <div className="space-y-3">
          {sortedIssues.map((issue, index) => {
            const color =
              getSeverityColor(issue.severity);

            const active =
              Number(issue.line) === selectedLine;

            return (
              <article
                key={issue._id || index}
                className="
                  overflow-hidden rounded-md
                  border
                  bg-[var(--dl-bg)]
                "
                style={{
                  borderColor: active
                    ? color
                    : "var(--dl-border)",
                }}
              >
                <button
                  type="button"
                  disabled={
                    !Number.isInteger(
                      Number(issue.line)
                    ) ||
                    Number(issue.line) < 1
                  }
                  onClick={() =>
                    onSelectLine(
                      Number(issue.line)
                    )
                  }
                  className="
                    w-full p-3 text-left
                    hover:bg-[var(--dl-surface-hover)]
                  "
                >
                  <div
                    className="
                      flex flex-wrap
                      items-center
                      justify-between gap-2
                    "
                  >
                    <span
                      className="
                        flex items-center gap-1
                        text-[10px] font-medium
                      "
                      style={{ color }}
                    >
                      <AlertTriangle size={12} />

                      {normalizeSeverity(
                        issue.severity
                      )}
                    </span>

                    {issue.line > 0 && (
                      <span
                        className="
                          font-mono text-[10px]
                          text-[var(--dl-info)]
                        "
                      >
                        Ln {issue.line}
                      </span>
                    )}
                  </div>

                  <h4
                    className="
                      mt-3 break-words
                      text-xs font-medium
                    "
                  >
                    {issue.title ||
                      "Untitled finding"}
                  </h4>
                </button>

                <div className="space-y-3 px-3 pb-3">
                  {issue.description && (
                    <p
                      className="
                        break-words text-[11px]
                        leading-relaxed
                        text-[var(--dl-text-secondary)]
                      "
                    >
                      {issue.description}
                    </p>
                  )}

                  {issue.evidence && (
                    <pre
                      className="
                        overflow-x-auto
                        rounded-sm
                        bg-[var(--dl-editor-bg)]
                        p-2 text-[10px]
                        text-[var(--dl-warning)]
                      "
                    >
                      <code>
                        {String(issue.evidence)}
                      </code>
                    </pre>
                  )}

                  {issue.recommendation && (
                    <div
                      className="
                        border-t
                        border-[var(--dl-border)]
                        pt-3
                      "
                    >
                      <p
                        className="
                          mb-2 text-[10px]
                          font-medium
                          text-[var(--dl-accent)]
                        "
                      >
                        Recommended improvement
                      </p>

                      <p
                        className="
                          break-words
                          text-[11px]
                          leading-relaxed
                          text-[var(--dl-text-secondary)]
                        "
                      >
                        {issue.recommendation}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex items-start gap-2">
          <Info
            size={15}
            className="
              mt-0.5 shrink-0
              text-[var(--dl-info)]
            "
          />

          <p
            className="
              text-[11px] leading-relaxed
              text-[var(--dl-text-muted)]
            "
          >
            No findings were reported for
            this file. This does not guarantee
            that the file is free of issues.
          </p>
        </div>
      )}
    </InspectorSection>
  );
}

/* ========================================
   Right Panel — Code Inspector
   ======================================== */

function CodeInspector({
  file,
  issues,
  selectedLine,
  onSelectLine,
  explanation,
  explanationLoading,
  explanationError,
  onExplain,
  level,
  onLevelChange,
  onClose,
}) {
  const hasContent =
    typeof file?.content === "string";

  const lineCount = hasContent
    ? file.content.split(/\r?\n/).length
    : null;

  const fileSize = hasContent
    ? new TextEncoder().encode(
        file.content
      ).length
    : file?.size;

  return (
    <aside
      className="
        flex min-h-0 flex-col
        border-t border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        xl:border-l xl:border-t-0
      "
    >
      <div
        className="
          flex h-12 shrink-0
          items-center justify-between
          border-b border-[var(--dl-border)]
          px-3
        "
      >
        <span className="dl-section-label">
          Code inspector
        </span>

        <button
          type="button"
          onClick={onClose}
          title="Hide code inspector"
          aria-label="Hide code inspector"
          className="dl-icon-button"
        >
          <PanelRightClose size={16} />
        </button>
      </div>

      <div
        className="
          max-h-[750px]
          flex-1 overflow-auto
        "
      >
        {file ? (
          <>
            {/* File Metadata */}

            <InspectorSection
              title="File information"
              icon={FileCode2}
            >
              <dl className="space-y-3">
                {[
                  [
                    "File",
                    getFileName(file.path),
                  ],
                  [
                    "Language",
                    file.language ||
                      getLanguage(file.path),
                  ],
                  [
                    "Lines",
                    lineCount ?? "Unavailable",
                  ],
                  [
                    "Size",
                    formatFileSize(fileSize),
                  ],
                  [
                    "Findings",
                    issues.length,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="
                      flex items-start
                      justify-between gap-3
                      text-[11px]
                    "
                  >
                    <dt
                      className="
                        shrink-0
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {label}
                    </dt>

                    <dd
                      className="
                        break-all text-right
                        font-medium
                      "
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </InspectorSection>

            {/* AI Explanation */}

            <FileExplanation
              explanation={explanation}
              loading={explanationLoading}
              error={explanationError}
              onExplain={onExplain}
              level={level}
              onLevelChange={onLevelChange}
            />

            {/* File Issues */}

            <FileFindings
              issues={issues}
              selectedLine={selectedLine}
              onSelectLine={onSelectLine}
            />

            <div
              className="
                flex items-start gap-2
                p-4 text-[10px]
                leading-relaxed
                text-[var(--dl-text-muted)]
              "
            >
              <Info
                size={14}
                className="shrink-0"
              />

              AI-generated explanations and
              findings require manual
              verification.
            </div>
          </>
        ) : (
          <p
            className="
              p-6 text-center text-xs
              text-[var(--dl-text-muted)]
            "
          >
            Select a file to view its details.
          </p>
        )}
      </div>
    </aside>
  );
}

/* ========================================
   Main Code Explorer Component

   Props:

   files:
     Array of source paths or source objects

   issues:
     Array of reported findings

   loadFile:
     Optional async function(path)

   explainFile:
     Optional async function({
       path,
       content,
       level
     })

   initialFile:
     Optional initial source path
   ======================================== */

export default function CodeExplorer({
  files = [],
  issues = [],
  loadFile,
  explainFile,
  initialFile = "",
  initialLine = null,
  reviewId = "",
}) {
  const normalizedFiles = useMemo(
    () => normalizeFiles(files),
    [files]
  );

  const validIssues = useMemo(
    () =>
      Array.isArray(issues)
        ? issues.filter(Boolean).map((issue) => ({
            ...issue,
            file: issue.file || issue.filePath,
            line: issue.lineNumber ?? issue.line ?? null,
          }))
        : [],
    [issues]
  );

  const [selectedPath, setSelectedPath] =
    useState(initialFile);

  const [selectedLine, setSelectedLine] =
  useState(initialLine);

  const [showExplorer, setShowExplorer] =
    useState(true);

  const [showInspector, setShowInspector] =
    useState(true);

  const [fileCache, setFileCache] =
    useState({});

  const [fileLoading, setFileLoading] =
    useState(false);

  const [fileError, setFileError] =
    useState("");

  const [retryCount, setRetryCount] =
    useState(0);

  const [level, setLevel] =
    useState("beginner");

  const [
    explanationCache,
    setExplanationCache,
  ] = useState({});

  const [
    explanationLoading,
    setExplanationLoading,
  ] = useState(false);

  const [
    explanationError,
    setExplanationError,
  ] = useState("");

  const explanationRequestRef = useRef(0);

    useEffect(() => {
    setFileCache({});
    setExplanationCache({});
    setSelectedLine(null);
    setFileError("");
    setExplanationError("");
    setRetryCount(0);

    explanationRequestRef.current += 1;
  }, [reviewId]);

  /* Select Initial File */

  useEffect(() => {
    setSelectedPath((previous) => {
      if (
        normalizedFiles.some(
          (file) => file.path === previous
        )
      ) {
        return previous;
      }

      if (
        initialFile &&
        normalizedFiles.some(
          (file) => file.path === initialFile
        )
      ) {
        return initialFile;
      }

      return normalizedFiles[0]?.path || "";
    });
  }, [normalizedFiles, initialFile]);

  /* Selected Source Metadata */

  const selectedMetadata = useMemo(
    () => normalizedFiles.find(
      (file) => file.path === selectedPath
    ),
    [normalizedFiles, selectedPath]
  );

  const selectedFile = selectedMetadata
    ? {
        ...selectedMetadata,
        ...fileCache[selectedPath],
        path: selectedPath,
      }
    : null;

  const hasSource =
    typeof selectedFile?.content === "string";

  /* Findings For Selected File */

  const selectedIssues = useMemo(
    () => validIssues.filter(
      (issue) => issue.file === selectedPath
    ),
    [validIssues, selectedPath]
  );

    /* Retrieve Source Content */

  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    setFileError("");
    setFileLoading(false);

    if (
      !selectedMetadata ||
      hasSource ||
      (!reviewId && typeof loadFile !== "function")
    ) {
      return;
    }

    setFileLoading(true);

    async function retrieveSource() {
      try {
        const result = reviewId
          ? await sourceAPI.getFile(
              reviewId,
              selectedPath,
              {
                signal: controller.signal,
              }
            )
          : await loadFile(selectedPath, {
              signal: controller.signal,
            });

        if (!active || controller.signal.aborted) {
          return;
        }

        const payload =
          result?.file ??
          result?.sourceFile ??
          result;

        const source =
          typeof payload === "string"
            ? { content: payload }
            : payload;

        if (typeof source?.content !== "string") {
          throw new Error(
            "The server did not return source content."
          );
        }

        setFileCache((previous) => ({
          ...previous,
          [selectedPath]: {
            ...source,
            path: selectedPath,
          },
        }));
      } catch (error) {
        if (
          !active ||
          controller.signal.aborted ||
          isRequestCancelled(error)
        ) {
          return;
        }

        setFileError(
          error?.message ||
            "Unable to retrieve source file."
        );
      } finally {
        if (active && !controller.signal.aborted) {
          setFileLoading(false);
        }
      }
    }

    retrieveSource();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    reviewId,
    selectedPath,
    selectedMetadata,
    hasSource,
    loadFile,
    retryCount,
  ]);
  /* Reset Explanation State */

  useEffect(() => {
    explanationRequestRef.current += 1;

    setExplanationLoading(false);
    setExplanationError("");

    return () => {
      explanationRequestRef.current += 1;
    };
  }, [selectedPath, level]);

  /* Select Source File */

  function selectFile(path) {
    setSelectedPath(path);
    setSelectedLine(null);
    setFileError("");
    setExplanationError("");
  }

  /* Select Source Line */

  function selectLine(line) {
    const number = Number(line);

    if (
      Number.isInteger(number) &&
      number > 0
    ) {
      setSelectedLine(number);
    }
  }

  /* Explanation Cache Key */

  const explanationKey =
    `${selectedPath}::${level}`;

    const storedExplanation =
    selectedFile?.explanation?.[level] ??
    selectedFile?.explanations?.[level] ??
    (
      selectedFile?.explanation?.level === level
        ? selectedFile.explanation
        : null
    );

  const currentExplanation =
    explanationCache[explanationKey] ??
    storedExplanation ??
    null;

  /* Generate AI Explanation */

  async function generateExplanation() {
    if (
      !selectedFile ||
      !hasSource ||
      typeof explainFile !== "function" ||
      explanationLoading
    ) {
      return;
    }

    const requestId =
      ++explanationRequestRef.current;

    const cacheKey = explanationKey;

    setExplanationLoading(true);
    setExplanationError("");

    try {
      const result = await explainFile({
        path: selectedFile.path,
        content: selectedFile.content,
        level,
      });

      if (
        requestId !==
        explanationRequestRef.current
      ) {
        return;
      }

      const explanation =
        result?.explanation ?? result;

      if (
        !explanation ||
        (
          typeof explanation !== "string" &&
          typeof explanation !== "object"
        )
      ) {
        throw new Error(
          "No valid explanation was returned."
        );
      }

      setExplanationCache((previous) => ({
        ...previous,
        [cacheKey]: explanation,
      }));
    } catch (error) {
      if (
        requestId ===
        explanationRequestRef.current
      ) {
        setExplanationError(
          error?.message ||
            "Unable to generate explanation."
        );
      }
    } finally {
      if (
        requestId ===
        explanationRequestRef.current
      ) {
        setExplanationLoading(false);
      }
    }
  }

  /* Responsive Workspace Columns */

  const gridClass =
    showExplorer && showInspector
      ? "lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_300px]"
      : showExplorer
        ? "lg:grid-cols-[220px_minmax(0,1fr)]"
        : showInspector
          ? "xl:grid-cols-[minmax(0,1fr)_300px]"
          : "grid-cols-1";

  return (
    <section
      className="
        overflow-hidden rounded-lg
        border border-[var(--dl-border)]
        bg-[var(--dl-surface)]
        text-[var(--dl-text)]
      "
    >
      {/* Workspace Header */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-b border-[var(--dl-border)]
          px-4 py-3
        "
      >
        <div className="flex items-center gap-3">
          <Code2
            size={20}
            className="text-[var(--dl-accent)]"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Code intelligence workspace
            </h2>

            <p
              className="
                mt-1 text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              Source inspection and
              code understanding
            </p>
          </div>
        </div>

        {/* Panel Visibility Controls */}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setShowExplorer(
                (previous) => !previous
              )
            }
            aria-pressed={showExplorer}
            title="Toggle file explorer"
            aria-label="Toggle file explorer"
            className="dl-icon-button"
            style={{
              color: showExplorer
                ? "var(--dl-accent)"
                : undefined,
            }}
          >
            <PanelLeftOpen size={17} />
          </button>

          <button
            type="button"
            onClick={() =>
              setShowInspector(
                (previous) => !previous
              )
            }
            aria-pressed={showInspector}
            title="Toggle code inspector"
            aria-label="Toggle code inspector"
            className="dl-icon-button"
            style={{
              color: showInspector
                ? "var(--dl-accent)"
                : undefined,
            }}
          >
            <PanelRightOpen size={17} />
          </button>
        </div>
      </header>

      {/* Three Panel Workspace */}

      <div
        className={`
          grid min-h-[600px]
          grid-cols-1
          ${gridClass}
        `}
      >
        {/* Left Panel */}

        {showExplorer && (
          <FileExplorerPanel
            files={normalizedFiles}
            selectedPath={selectedPath}
            onSelectFile={selectFile}
            issues={validIssues}
            onClose={() =>
              setShowExplorer(false)
            }
          />
        )}

        {/* Center Editor */}

        <SourceEditor
          file={selectedFile}
          issues={selectedIssues}
          loading={fileLoading}
          error={fileError}
          selectedLine={selectedLine}
          onSelectLine={selectLine}
          onRetry={
  reviewId || typeof loadFile === "function"
    ? () =>
        setRetryCount(
          (previous) => previous + 1
        )
    : undefined
}
        />

        {/* Right Panel */}

        {showInspector && (
          <div
            className={`
              min-w-0
              ${
                showExplorer
                  ? "lg:col-span-2 xl:col-span-1"
                  : ""
              }
            `}
          >
            <CodeInspector
              file={selectedFile}
              issues={selectedIssues}
              selectedLine={selectedLine}
              onSelectLine={selectLine}
              explanation={currentExplanation}
              explanationLoading={
                explanationLoading
              }
              explanationError={
                explanationError
              }
              onExplain={
                hasSource &&
                typeof explainFile === "function"
                  ? generateExplanation
                  : undefined
              }
              level={level}
              onLevelChange={setLevel}
              onClose={() =>
                setShowInspector(false)
              }
            />
          </div>
        )}
      </div>

      {/* Workspace Footer */}

      <footer
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-t border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-4 py-2 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        <span className="flex items-center gap-2">
          <span
            className="
              h-1.5 w-1.5 rounded-full
              bg-[var(--dl-accent)]
            "
          />

          DevLens Code Intelligence
        </span>

        <span>
          {normalizedFiles.length} files ·{" "}
          {validIssues.length} reported findings
        </span>
      </footer>
    </section>
  );
}
