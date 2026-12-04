
import { useRef, useState } from "react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  Github,
  ArrowRight,
  ArrowLeft,
  GitBranch,
  FileCode2,
  FolderGit2,
  ScanSearch,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Terminal,
  Workflow,
  FileText,
  Info,
  Clipboard,
  Loader2,
  Code2,
  Layers,
} from "lucide-react";

import Layout from "../components/Layout";
import { request } from "../services/api";

/* ========================================
   Analysis Capabilities
   ======================================== */

const capabilities = [
  {
    icon: FileCode2,
    title: "Source code inspection",
    description:
      "Examine eligible source files and identify potential implementation problems.",
    color: "var(--dl-info)",
  },
  {
    icon: ShieldCheck,
    title: "Security analysis",
    description:
      "Identify potentially unsafe coding practices and security-related findings.",
    color: "var(--dl-error)",
  },
  {
    icon: Code2,
    title: "Code quality assessment",
    description:
      "Review readability, maintainability and potential code improvements.",
    color: "var(--dl-accent)",
  },
  {
    icon: FileText,
    title: "Technical recommendations",
    description:
      "Review reported findings, source evidence and suggested improvements.",
    color: "var(--dl-warning)",
  },
];

/* ========================================
   Analysis Workflow
   ======================================== */

const analysisSteps = [
  {
    number: "01",
    icon: Github,
    title: "Repository connection",
    description:
      "Validate the public repository and retrieve GitHub metadata.",
  },
  {
    number: "02",
    icon: FolderGit2,
    title: "Source file collection",
    description:
      "Discover and retrieve eligible source files.",
  },
  {
    number: "03",
    icon: Code2,
    title: "Static source analysis",
    description:
      "Inspect source structure, functions, classes and code metrics.",
  },
  {
    number: "04",
    icon: Workflow,
    title: "Architecture analysis",
    description:
      "Identify technologies, dependencies and inferred execution flows.",
  },
  {
    number: "05",
    icon: ScanSearch,
    title: "AI-assisted review",
    description:
      "Enhance the analysis when AI providers and request quotas are available.",
  },
  {
    number: "06",
    icon: FileText,
    title: "Report generation",
    description:
      "Save available analysis results and prepare the repository report.",
  },
];
/* ========================================
   GitHub URL Validation
   ======================================== */

function validateRepositoryUrl(value) {
  const input = value.trim();

  if (!input) {
    return {
      valid: false,
      message: "Enter a GitHub repository URL.",
    };
  }

  try {
    const parsedUrl = new URL(input);

    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname.toLowerCase() !==
        "github.com" ||
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.port ||
      parsedUrl.search ||
      parsedUrl.hash
    ) {
      return {
        valid: false,
        message:
          "Enter a valid HTTPS GitHub repository URL.",
      };
    }

    const segments = parsedUrl.pathname
      .split("/")
      .filter(Boolean);

    if (segments.length !== 2) {
      return {
        valid: false,
        message:
          "Use the repository homepage URL, not a branch, file or folder URL.",
      };
    }

    const owner = segments[0];

    const repository = segments[1].replace(
      /\.git$/i,
      ""
    );

    const validOwner =
      /^[a-zA-Z0-9-]+$/.test(owner);

    const validRepository =
      /^[a-zA-Z0-9_.-]+$/.test(repository);

    if (
      !validOwner ||
      !validRepository ||
      repository === "." ||
      repository === ".."
    ) {
      return {
        valid: false,
        message:
          "The repository owner or name is invalid.",
      };
    }

    return {
      valid: true,
      owner,
      repository,
      normalizedUrl:
        `https://github.com/${owner}/${repository}`,
    };
  } catch {
    return {
      valid: false,
      message:
        "Enter a complete GitHub repository URL.",
    };
  }
}

function getAnalysisErrorMessage(error) {
  const status = Number(
    error?.status ??
    error?.statusCode ??
    error?.response?.status
  );

  const message = String(error?.message || "");
  const code = String(error?.code || "").toUpperCase();

  const details = `${code} ${message}`.toLowerCase();

  if (
    details.includes("queue full") ||
    details.includes("queue is full") ||
    details.includes("queue_full")
  ) {
    return "The analysis queue is currently full. Please try again in a few minutes.";
  }

  if (
    details.includes("timeout") ||
    details.includes("timed out") ||
    status === 408 ||
    status === 504
  ) {
    return "The analysis request timed out. Check your repository history before submitting another request.";
  }

  switch (status) {
    case 400:
      return message || "Enter a valid GitHub repository URL.";

    case 401:
      return "Your session has expired. Please sign in again.";

    case 403:
      return "This repository is not accessible. Please use an accessible public GitHub repository.";

    case 404:
      return "The repository could not be found. Check the GitHub URL.";

    case 409:
      return "An analysis for this repository is already running. Please wait before trying again.";

    case 413:
      return "The repository analysis exceeds the supported processing or storage limit.";

    case 422:
      return message || "No supported source files could be analyzed.";

    case 429:
      return message || "The analysis request limit has been reached. Please try again later.";

    case 502:
    case 503:
      return message || "The analysis service is temporarily unavailable. Please try again later.";

    default:
      break;
  }

  if (
    error?.name === "AbortError" ||
    details.includes("aborted")
  ) {
    return "The connection was interrupted. Check repository history before trying again.";
  }

  if (
    details.includes("failed to fetch") ||
    details.includes("networkerror") ||
    details.includes("network error")
  ) {
    return "Unable to connect to the analysis server. Check your internet connection and try again.";
  }

  return message ||
    "Repository analysis failed. Please try again.";
}


/* ========================================
   Repository Preview
   ======================================== */

function RepositoryPreview({ repository }) {
  if (!repository?.valid) {
    return null;
  }

  return (
    <div
      className="
        mt-5 flex flex-wrap
        items-center justify-between gap-4
        rounded-md border
        border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        p-4
      "
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-md border
            border-[var(--dl-border)]
            bg-[var(--dl-surface)]
          "
        >
          <Github size={22} />
        </div>

        <div className="min-w-0">
          <p
            className="
              truncate text-sm
              font-semibold
              text-[var(--dl-text)]
            "
          >
            {repository.repository}
          </p>

          <p
            className="
              mt-1 truncate text-xs
              text-[var(--dl-text-muted)]
            "
          >
            {repository.owner}
          </p>
        </div>
      </div>

      <span className="dl-status dl-status-success">
        <CheckCircle2 size={13} />
        Valid URL format
      </span>
    </div>
  );
}

/* ========================================
   Analysis Error
   ======================================== */

function AnalysisError({ message }) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="
        mt-5 flex items-start gap-3
        rounded-md border
        border-[var(--dl-error)]
        bg-[var(--dl-error-bg)]
        p-4
      "
    >
      <AlertCircle
        size={19}
        className="
          mt-0.5 shrink-0
          text-[var(--dl-error)]
        "
      />

      <div className="min-w-0">
        <h3
          className="
            text-xs font-semibold
            text-[var(--dl-error)]
          "
        >
          Unable to start or complete analysis
        </h3>

        <p
          className="
            mt-2 break-words
            text-xs leading-relaxed
            text-[var(--dl-text-secondary)]
          "
        >
          {message}
        </p>

        <p
          className="
            mt-3 text-[11px]
            text-[var(--dl-text-muted)]
          "
        >
          Check the repository URL, repository
          access and backend configuration
          before trying again.
        </p>
      </div>
    </div>
  );
}

/* ========================================
   Analysis Loading State

   The existing backend uses a synchronous
   request. Individual progress events are
   not currently available.
   ======================================== */

function AnalysisLoading({ repository }) {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="
        dl-panel mt-6 overflow-hidden
      "
    >
      <div
        className="
          flex items-center gap-3
          border-b border-[var(--dl-border)]
          px-5 py-4
        "
      >
        <Loader2
          size={19}
          className="
            animate-spin
            text-[var(--dl-accent)]
          "
        />

        <div>
          <h2 className="text-sm font-semibold">
            Analysis in progress
          </h2>

          <p
            className="
              mt-1 text-xs
              text-[var(--dl-text-muted)]
            "
          >
            Waiting for the analysis server
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div
          className="
            rounded-md border
            border-[var(--dl-border)]
            bg-[var(--dl-editor-bg)]
            p-4
          "
        >
          <div className="flex items-center gap-2">
            <Terminal
              size={16}
              className="text-[var(--dl-accent)]"
            />

            <span
              className="
                dl-mono text-xs
                text-[var(--dl-text-secondary)]
              "
            >
              Repository analysis request
            </span>
          </div>

          <p
            className="
              dl-mono mt-4 break-all
              text-xs
              text-[var(--dl-accent)]
            "
          >
            {repository?.owner}/
            {repository?.repository}
          </p>

          <div
            className="
              mt-4 flex items-center gap-2
              text-xs
              text-[var(--dl-text-muted)]
            "
          >
            <span
              className="
                h-2 w-2 animate-pulse
                rounded-full
                bg-[var(--dl-accent)]
              "
            />

            Waiting for server response...
          </div>
        </div>

        <div className="mt-6">
          <div
            className="
              mb-4 flex items-center
              justify-between gap-3
            "
          >
            <p className="dl-section-label">
              Analysis pipeline
            </p>

            <span
              className="
                text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              Expected workflow
            </span>
          </div>

          <div className="space-y-3">
            {analysisSteps.map((step) => {
              const Icon = step.icon;

              return (
                <div
                  key={step.number}
                  className="
                    flex items-center gap-3
                    rounded-md border
                    border-[var(--dl-border)]
                    bg-[var(--dl-surface-secondary)]
                    p-3
                  "
                >
                  <div
                    className="
                      flex h-9 w-9 shrink-0
                      items-center justify-center
                      rounded-md
                      bg-[var(--dl-surface-hover)]
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    <Icon size={17} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">
                      {step.title}
                    </p>

                    <p
                      className="
                        mt-1 text-[11px]
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {step.description}
                    </p>
                  </div>

                  <span
                    className="
                      dl-mono text-[11px]
                      text-[var(--dl-text-muted)]
                    "
                  >
                    {step.number}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="
            mt-6 flex items-start gap-3
            border-t border-[var(--dl-border)]
            pt-5
          "
        >
          <Clock
            size={17}
            className="
              mt-0.5 shrink-0
              text-[var(--dl-warning)]
            "
          />

          <div>
            <p className="text-xs font-medium">
              Analysis may take some time
            </p>

            <p
              className="
                mt-2 text-[11px]
                leading-relaxed
                text-[var(--dl-text-muted)]
              "
            >
             Processing time depends on server queue,
repository size and AI availability.
If AI services are unavailable, DevLens
can generate a static-only report.
Keep this page open until your report is ready.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Repository Input Panel
   ======================================== */

function RepositoryForm({
  url,
  onUrlChange,
  onSubmit,
  loading,
  validation,
  error,
}) {
  const [clipboardError, setClipboardError] =
    useState("");

  async function pasteRepositoryUrl() {
    setClipboardError("");

    try {
      const text =
        await navigator.clipboard.readText();

      if (!text.trim()) {
        setClipboardError(
          "Your clipboard is empty."
        );

        return;
      }

      onUrlChange(text.trim());
    } catch {
      setClipboardError(
        "Clipboard access is unavailable. Paste the URL manually using Ctrl + V."
      );
    }
  }

  return (
    <section className="dl-panel overflow-hidden">
      {/* Panel Heading */}

      <div
        className="
          flex items-center gap-3
          border-b border-[var(--dl-border)]
          px-5 py-4 sm:px-6
        "
      >
        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-md border
            border-[var(--dl-border)]
            bg-[var(--dl-surface-secondary)]
            text-[var(--dl-accent)]
          "
        >
          <Github size={21} />
        </div>

        <div>
          <h2 className="text-sm font-semibold">
            Connect GitHub repository
          </h2>

          <p
            className="
              mt-1 text-xs
              text-[var(--dl-text-muted)]
            "
          >
            Configure a new analysis request
          </p>
        </div>
      </div>

      {/* Repository Form */}

      <form
        onSubmit={onSubmit}
        className="p-5 sm:p-6"
        aria-busy={loading}
      >
        <label
          htmlFor="github-url"
          className="
            mb-3 block text-xs
            font-medium
            text-[var(--dl-text-secondary)]
          "
        >
          Repository URL

          <span className="ml-1 text-[var(--dl-error)]">
            *
          </span>
        </label>

        <div
          className="
            flex flex-col gap-2
            sm:flex-row
          "
        >
          <div className="relative min-w-0 flex-1">
            <Github
              size={18}
              className="
                pointer-events-none
                absolute left-3 top-1/2
                -translate-y-1/2
                text-[var(--dl-text-muted)]
              "
            />

            <input
              id="github-url"
              name="githubUrl"
              type="url"
              required
              value={url}
              disabled={loading}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="repository-url-help"
              onChange={(event) => {
                setClipboardError("");
                onUrlChange(event.target.value);
              }}
              placeholder="https://github.com/owner/repository"
              className="
                field min-h-[48px]
                w-full pl-10 pr-4
                font-mono text-xs
              "
            />
          </div>

          <button
            type="button"
            onClick={pasteRepositoryUrl}
            disabled={loading}
            className="
              dl-button dl-button-secondary
              min-h-[48px] shrink-0
            "
          >
            <Clipboard size={16} />
            Paste URL
          </button>
        </div>

        <p
          id="repository-url-help"
          className="
            mt-3 text-[11px]
            leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          Enter the main GitHub repository URL.
          Repository access is subject to
          server-side configuration.
        </p>

        {clipboardError && (
          <p
            role="status"
            className="
              mt-3 text-xs
              text-[var(--dl-warning)]
            "
          >
            {clipboardError}
          </p>
        )}

        {/* URL Validation */}

        {url.trim() && !validation.valid && (
          <div
            className="
              mt-3 flex items-start
              gap-2 text-xs
              text-[var(--dl-warning)]
            "
          >
            <AlertTriangle
              size={15}
              className="shrink-0"
            />

            {validation.message}
          </div>
        )}

        <RepositoryPreview
          repository={validation}
        />

        {/* Analysis Configuration */}

        <div
          className="
            mt-7 border-t
            border-[var(--dl-border)]
            pt-6
          "
        >
          <p className="dl-section-label">
            Analysis configuration
          </p>

          <div
            className="
              mt-4 divide-y
              divide-[var(--dl-border)]
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-surface-secondary)]
            "
          >
            <div
              className="
                flex items-center
                justify-between gap-4
                px-4 py-4
              "
            >
              <div className="flex items-center gap-3">
                <ScanSearch
                  size={17}
                  className="
                    shrink-0
                    text-[var(--dl-accent)]
                  "
                />

                <div>
                  <p className="text-xs font-medium">
                    Analysis mode
                  </p>

                  <p
                    className="
                      mt-1 text-[10px]
                      text-[var(--dl-text-muted)]
                    "
                  >
                    Static analysis with optional AI enhancement
                  </p>
                </div>
              </div>

              <span
                className="
                  text-right text-xs
                  text-[var(--dl-text-secondary)]
                "
              >
                Hybrid analysis
              </span>
            </div>

            <div
              className="
                flex items-center
                justify-between gap-4
                px-4 py-4
              "
            >
              <div className="flex items-center gap-3">
                <GitBranch
                  size={17}
                  className="
                    shrink-0
                    text-[var(--dl-info)]
                  "
                />

                <div>
                  <p className="text-xs font-medium">
                    Repository branch
                  </p>

                  <p
                    className="
                      mt-1 text-[10px]
                      text-[var(--dl-text-muted)]
                    "
                  >
                    Automatically resolved
                  </p>
                </div>
              </div>

              <span
                className="
                  text-right text-xs
                  text-[var(--dl-text-secondary)]
                "
              >
                Default branch
              </span>
            </div>

            <div
              className="
                flex items-center
                justify-between gap-4
                px-4 py-4
              "
            >
              <div className="flex items-center gap-3">
                <FileCode2
                  size={17}
                  className="
                    shrink-0
                    text-[var(--dl-syntax)]
                  "
                />

                <div>
                  <p className="text-xs font-medium">
                    Source selection
                  </p>

                  <p
                    className="
                      mt-1 text-[10px]
                      text-[var(--dl-text-muted)]
                    "
                  >
                    Server-defined file limits
                  </p>
                </div>
              </div>

              <span
                className="
                  text-right text-xs
                  text-[var(--dl-text-secondary)]
                "
              >
                Automatic
              </span>
            </div>
          </div>
        </div>

        <AnalysisError message={error} />

        {/* Submit Actions */}

        <div
          className="
            mt-7 flex flex-col-reverse
            items-stretch justify-between
            gap-3 border-t
            border-[var(--dl-border)]
            pt-6 sm:flex-row sm:items-center
          "
        >
          <Link
            to="/repositories"
            className="
              dl-button dl-button-ghost
            "
          >
            <ArrowLeft size={16} />
            Repository history
          </Link>

          <button
            type="submit"
            disabled={
              loading || !validation.valid
            }
            className="
              dl-button dl-button-primary
              min-h-[46px] px-5
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {loading ? (
              <>
                <Loader2
                  size={17}
                  className="animate-spin"
                />

                Analyzing repository...
              </>
            ) : (
              <>
                <ScanSearch size={18} />

                Start analysis

                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

/* ========================================
   Analysis Capabilities Panel
   ======================================== */

function CapabilitiesPanel() {
  return (
    <section className="dl-panel overflow-hidden">
      <div
        className="
          flex items-center gap-3
          border-b border-[var(--dl-border)]
          px-5 py-4
        "
      >
        <Layers
          size={18}
          className="text-[var(--dl-accent)]"
        />

        <h2 className="text-sm font-semibold">
          What DevLens analyzes
        </h2>
      </div>

      <div
        className="
          divide-y
          divide-[var(--dl-border)]
          px-5
        "
      >
        {capabilities.map((capability) => {
          const Icon = capability.icon;

          return (
            <article
              key={capability.title}
              className="flex items-start gap-3 py-5"
            >
              <div
                className="
                  flex h-9 w-9 shrink-0
                  items-center justify-center
                  rounded-md border
                  border-[var(--dl-border)]
                  bg-[var(--dl-surface-secondary)]
                "
                style={{
                  color: capability.color,
                }}
              >
                <Icon size={18} strokeWidth={1.8} />
              </div>

              <div>
                <h3 className="text-xs font-semibold">
                  {capability.title}
                </h3>

                <p
                  className="
                    mt-2 text-[11px]
                    leading-relaxed
                    text-[var(--dl-text-muted)]
                  "
                >
                  {capability.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ========================================
   Analysis Pipeline Panel
   ======================================== */

function PipelinePanel() {
  return (
    <section className="dl-panel overflow-hidden">
      <div
        className="
          flex items-center gap-3
          border-b border-[var(--dl-border)]
          px-5 py-4
        "
      >
        <Workflow
          size={18}
          className="text-[var(--dl-info)]"
        />

        <h2 className="text-sm font-semibold">
          Analysis pipeline
        </h2>
      </div>

      <div className="p-5">
        {analysisSteps.map((step, index) => {
          const Icon = step.icon;

          return (
            <div
              key={step.number}
              className="relative flex gap-3"
            >
              <div
                className="
                  relative flex w-9
                  shrink-0 flex-col
                  items-center
                "
              >
                <div
                  className="
                    z-10 flex h-9 w-9
                    items-center justify-center
                    rounded-md border
                    border-[var(--dl-border)]
                    bg-[var(--dl-surface-secondary)]
                    text-[var(--dl-text-secondary)]
                  "
                >
                  <Icon size={16} />
                </div>

                {index !==
                  analysisSteps.length - 1 && (
                  <div
                    className="
                      min-h-[30px] w-px
                      flex-1
                      bg-[var(--dl-border)]
                    "
                  />
                )}
              </div>

              <div
                className={
                  index !== analysisSteps.length - 1
                    ? "pb-6"
                    : ""
                }
              >
                <p
                  className="
                    dl-mono text-[10px]
                    text-[var(--dl-accent)]
                  "
                >
                  STEP {step.number}
                </p>

                <h3 className="mt-1 text-xs font-medium">
                  {step.title}
                </h3>

                <p
                  className="
                    mt-2 text-[11px]
                    leading-relaxed
                    text-[var(--dl-text-muted)]
                  "
                >
                  {step.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ========================================
   Analysis Limitations
   ======================================== */


   function AnalysisNotice() {
  return (
    <div
      className="
        flex items-start gap-3
        rounded-md border
        border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        p-4
      "
    >
      <Info
        size={18}
        className="
          mt-0.5 shrink-0
          text-[var(--dl-info)]
        "
      />

      <div>
        <h3 className="text-xs font-medium">
          Before starting an analysis
        </h3>

        <div
          className="
            mt-3 space-y-2
            text-[11px] leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          <p>
            DevLens supports accessible public GitHub
            repositories from different owners.
          </p>

          <p>
            Analysis is limited to eligible source files
            and configured processing limits.
          </p>

          <p>
            Analysis requests may wait in a queue
            when the server is busy.
          </p>

          <p>
            AI enhancement depends on provider
            availability and free-tier request quotas.
          </p>

          <p>
            If AI services are unavailable, a static-only
            report can still provide source information,
            architecture and inferred execution flows.
          </p>

          <p>
            Unchanged repositories may reuse an eligible
            cached analysis report.
          </p>

          <p>
            Selected source code may be processed by
            configured AI providers. Only submit
            repositories you are authorized to analyze.
          </p>

          <p>
            AI findings require manual verification.
            Partial analysis does not guarantee complete
            security or code quality coverage.
          </p>
        </div>
      </div>
    </div>
  );
}


/* ========================================
   Main Analyze Page
   ======================================== */

export default function AnalyzePage() {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const [url, setUrl] = useState(
    searchParams.get("url") || ""
  );

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [activeRepository, setActiveRepository] =
    useState(null);

  const submittingRef = useRef(false);

  const validation =
    validateRepositoryUrl(url);

  /* Update Repository URL */

  function handleUrlChange(value) {
    setUrl(value);
    setError("");
  }

  /* Submit Repository Analysis */

  async function submitRepository(event) {
  event.preventDefault();

  if (submittingRef.current) {
    return;
  }

  setError("");

  const repository = validateRepositoryUrl(url);

  if (!repository.valid) {
    setError(repository.message);
    return;
  }

  submittingRef.current = true;

  setLoading(true);
  setActiveRepository(repository);

  try {
    const result = await request(
      "/repositories/analyze",
      {
        method: "POST",

        body: JSON.stringify({
          githubUrl: repository.normalizedUrl,
        }),
      }
    );

    const reviewId = result?.review?._id;

    if (!reviewId) {
      throw new Error(
        "The server returned an incomplete analysis response."
      );
    }

    navigate(`/analysis/${reviewId}`, {
      state: {
        cached: result.cached === true,

        analysisStatus:
          result.review.status || "unknown",

        analysisMethod:
          result.review.analysisMethod || "unknown",

        aiAnalysisStatus:
          result.review.aiAnalysisStatus || "unknown",
      },
    });

  } catch (requestError) {
    setError(
      getAnalysisErrorMessage(requestError)
    );

  } finally {
    submittingRef.current = false;

    setLoading(false);
    setActiveRepository(null);
  }
}

  return (
    <Layout>
      <div
        className="
          mx-auto max-w-[1440px]
          px-4 py-7
          sm:px-6 lg:px-8
        "
      >
        {/* Page Heading */}

        <header className="mb-8">
          <div
            className="
              mb-4 flex items-center
              gap-2
            "
          >
            <ScanSearch
              size={15}
              className="text-[var(--dl-accent)]"
            />

            <span
              className="
                dl-section-label
                text-[var(--dl-accent)]
              "
            >
              Repository intelligence
            </span>
          </div>

          <h1
            className="
              dl-heading text-3xl
              md:text-4xl
            "
          >
            Analyze a repository
          </h1>

          <p
            className="
              dl-description mt-3
              max-w-2xl text-sm
            "
          >
            Connect a public GitHub repository to
inspect source code, understand architecture
and generate a technical analysis report
with AI enhancement when available.
          </p>
        </header>

        {/* Analysis Workspace */}

        <div
          className="
            grid items-start gap-6
            xl:grid-cols-[minmax(0,1fr)_340px]
          "
        >
          {/* Main Analysis Area */}

          <div className="min-w-0 space-y-6">
            <RepositoryForm
              url={url}
              onUrlChange={handleUrlChange}
              onSubmit={submitRepository}
              loading={loading}
              validation={validation}
              error={error}
            />

            {loading && (
              <AnalysisLoading
                repository={activeRepository}
              />
            )}

            <AnalysisNotice />
          </div>

          {/* Analysis Information */}

          <aside className="space-y-6">
            <CapabilitiesPanel />

            <PipelinePanel />
          </aside>
        </div>
      </div>
    </Layout>
  );
}
