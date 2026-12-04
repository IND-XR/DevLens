
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  GitBranch,
  Workflow,
  Code2,
  FileCode2,
  Database,
  Server,
  Globe,
  Monitor,
  ShieldCheck,
  Braces,
  Play,
  RotateCcw,
  Search,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Info,
  Layers,
  Loader2,
  RefreshCw,
  Network,
  Terminal,
  CheckCircle2,
  X,
} from "lucide-react";

/* ========================================
   Execution Stage Configuration
   ======================================== */

const STAGE_TYPES = {
  entry: {
    label: "Entry point",
    icon: Play,
    color: "var(--dl-accent)",
  },

  frontend: {
    label: "Frontend",
    icon: Monitor,
    color: "var(--dl-info)",
  },

  request: {
    label: "API request",
    icon: Globe,
    color: "var(--dl-syntax)",
  },

  middleware: {
    label: "Middleware",
    icon: ShieldCheck,
    color: "var(--dl-warning)",
  },

  controller: {
    label: "Controller",
    icon: Server,
    color: "var(--dl-info)",
  },

  service: {
    label: "Service",
    icon: Layers,
    color: "var(--dl-syntax)",
  },

  function: {
    label: "Function",
    icon: Braces,
    color: "var(--dl-syntax)",
  },

  database: {
    label: "Database",
    icon: Database,
    color: "var(--dl-success)",
  },

  external: {
    label: "External service",
    icon: Network,
    color: "var(--dl-info)",
  },

  condition: {
    label: "Decision",
    icon: GitBranch,
    color: "var(--dl-warning)",
  },

  response: {
    label: "Response",
    icon: ArrowUpRight,
    color: "var(--dl-success)",
  },

  error: {
    label: "Error handling",
    icon: AlertTriangle,
    color: "var(--dl-error)",
  },

  process: {
    label: "Processing",
    icon: Activity,
    color: "var(--dl-text-secondary)",
  },
};

const METHOD_COLORS = {
  GET: "var(--dl-success)",
  POST: "var(--dl-info)",
  PUT: "var(--dl-warning)",
  PATCH: "var(--dl-syntax)",
  DELETE: "var(--dl-error)",
};

/* ========================================
   Utility Functions
   ======================================== */

function getStageType(type) {
  const normalized = String(
    type || "process"
  ).toLowerCase();

  return Object.prototype.hasOwnProperty.call(
    STAGE_TYPES,
    normalized
  )
    ? normalized
    : "process";
}

function getStageConfig(type) {
  return STAGE_TYPES[getStageType(type)];
}

function normalizeText(value) {
  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "";
    }
  }

  return "";
}

function normalizeList(value) {
  return Array.isArray(value)
    ? value.map(normalizeText).filter(Boolean)
    : [];
}

/* ========================================
   Normalize Execution Flow Data
   ======================================== */

function normalizeFlows(flows) {
  if (!Array.isArray(flows)) {
    return [];
  }

  return flows
    .filter(
      (flow) =>
        flow &&
        typeof flow === "object"
    )
    .map((flow, flowIndex) => {
      const steps = Array.isArray(flow.steps)
        ? flow.steps
            .filter(
              (step) =>
                step &&
                typeof step === "object"
            )
            .map((step, stepIndex) => {
              const line = Number(step.line);

              return {
                ...step,

                id: String(
                  step.id ?? stepIndex + 1
                ),

                title:
                  normalizeText(step.title) ||
                  `Step ${stepIndex + 1}`,

                type: getStageType(step.type),

                description:
                  normalizeText(step.description),

                file: normalizeText(step.file),

                functionName:
                  normalizeText(step.functionName),

                line:
                  Number.isInteger(line) &&
                  line > 0
                    ? line
                    : null,

                method: normalizeText(
                  step.method
                ).toUpperCase(),

                endpoint:
                  normalizeText(step.endpoint),

                input: normalizeText(step.input),

                output: normalizeText(step.output),

                code: normalizeText(step.code),

                calls: normalizeList(step.calls),

                conditions:
                  normalizeList(step.conditions),

                notes: normalizeList(step.notes),
              };
            })
        : [];

      return {
        ...flow,

        id: String(flow.id ?? flowIndex + 1),

        title:
          normalizeText(flow.title) ||
          `Execution flow ${flowIndex + 1}`,

        description:
          normalizeText(flow.description),

        category:
          normalizeText(flow.category) ||
          "Application flow",

        trigger: normalizeText(flow.trigger),

        entryPoint:
          normalizeText(flow.entryPoint),

        limitations:
          normalizeList(flow.limitations),

        steps,
      };
    });
}

/* ========================================
   Reusable Method Badge
   ======================================== */

function MethodBadge({ method }) {
  if (!method) return null;

  return (
    <span
      className="
        rounded-sm border px-1.5 py-1
        font-mono text-[10px] font-semibold
      "
      style={{
        color:
          METHOD_COLORS[method] ||
          "var(--dl-text-secondary)",

        borderColor:
          METHOD_COLORS[method] ||
          "var(--dl-border)",
      }}
    >
      {method}
    </span>
  );
}

/* ========================================
   Empty Execution Flow
   ======================================== */

function EmptyFlow({
  loading,
  error,
  onGenerate,
}) {
  return (
    <section
      className="
        dl-panel flex min-h-[380px]
        flex-col items-center
        justify-center px-6 py-12
        text-center
      "
    >
      {loading ? (
        <Loader2
          size={38}
          className="
            animate-spin
            text-[var(--dl-accent)]
          "
        />
      ) : error ? (
        <AlertTriangle
          size={38}
          className="text-[var(--dl-error)]"
        />
      ) : (
        <Workflow
          size={42}
          strokeWidth={1.4}
          className="text-[var(--dl-text-muted)]"
        />
      )}

      <h2 className="mt-5 text-lg font-semibold">
        {loading
          ? "Generating execution flows"
          : error
            ? "Execution analysis unavailable"
            : "No execution flows available"}
      </h2>

      <p
        className="
          mt-3 max-w-md text-sm
          leading-relaxed
          text-[var(--dl-text-muted)]
        "
      >
        {loading
          ? "Inspecting repository structure and source relationships."
          : error ||
            "Execution flow information must be generated from the repository source code. This report does not currently contain execution analysis."}
      </p>

      {!loading && onGenerate && (
        <button
          type="button"
          onClick={onGenerate}
          className="
            dl-button dl-button-primary
            mt-6
          "
        >
          {error ? (
            <RefreshCw size={16} />
          ) : (
            <Workflow size={16} />
          )}

          {error
            ? "Try again"
            : "Generate execution flows"}
        </button>
      )}
    </section>
  );
}

/* ========================================
   Flow Selection Sidebar
   ======================================== */

function FlowSelector({
  flows,
  selectedId,
  onSelect,
}) {
  const [search, setSearch] = useState("");

  const filteredFlows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return flows.filter((flow) => {
      return [
        flow.title,
        flow.description,
        flow.category,
        flow.entryPoint,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [flows, search]);

  return (
    <aside
      className="
        min-w-0 border-b
        border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        lg:border-b-0 lg:border-r
      "
    >
      <div
        className="
          flex items-center
          justify-between gap-2
          border-b border-[var(--dl-border)]
          px-4 py-4
        "
      >
        <span className="dl-section-label">
          Execution flows
        </span>

        <span
          className="
            font-mono text-[10px]
            text-[var(--dl-text-muted)]
          "
        >
          {flows.length}
        </span>
      </div>

      {/* Search */}

      <div className="p-3">
        <div className="relative">
          <Search
            size={14}
            className="
              absolute left-3 top-1/2
              -translate-y-1/2
              text-[var(--dl-text-muted)]
            "
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Find execution flow..."
            aria-label="Search execution flows"
            className="
              field min-h-[38px]
              w-full pl-9 text-xs
            "
          />
        </div>
      </div>

      {/* Flow List */}

      <div
        className="
          max-h-[300px] space-y-2
          overflow-auto p-3
          lg:max-h-[720px]
        "
      >
        {filteredFlows.map((flow) => {
          const selected =
            selectedId === flow.id;

          return (
            <button
              key={flow.id}
              type="button"
              onClick={() => onSelect(flow.id)}
              aria-pressed={selected}
              className={`
                w-full rounded-md border
                p-3 text-left
                transition-colors
                ${
                  selected
                    ? "border-[var(--dl-accent)] bg-[var(--dl-accent-soft)]"
                    : "border-[var(--dl-border)] hover:bg-[var(--dl-surface-hover)]"
                }
              `}
            >
              <div className="flex items-start gap-2">
                <Workflow
                  size={16}
                  className="
                    mt-0.5 shrink-0
                    text-[var(--dl-accent)]
                  "
                />

                <span
                  className="
                    min-w-0 break-words
                    text-xs font-medium
                  "
                >
                  {flow.title}
                </span>
              </div>

              <div
                className="
                  mt-3 flex flex-wrap
                  items-center
                  justify-between gap-2
                  text-[10px]
                  text-[var(--dl-text-muted)]
                "
              >
                <span>{flow.category}</span>

                <span>
                  {flow.steps.length} steps
                </span>
              </div>
            </button>
          );
        })}

        {!filteredFlows.length && (
          <p
            className="
              py-8 text-center text-xs
              text-[var(--dl-text-muted)]
            "
          >
            No matching execution flows.
          </p>
        )}
      </div>
    </aside>
  );
}

/* ========================================
   Flow Overview
   ======================================== */

function FlowOverview({ flow }) {
  const stageCounts = useMemo(() => {
    const counts = new Map();

    flow.steps.forEach((step) => {
      counts.set(
        step.type,
        (counts.get(step.type) || 0) + 1
      );
    });

    return [...counts.entries()];
  }, [flow]);

  return (
    <section
      className="
        border-b border-[var(--dl-border)]
        p-5
      "
    >
      <div className="flex items-start gap-3">
        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-md
            bg-[var(--dl-accent-soft)]
            text-[var(--dl-accent)]
          "
        >
          <Workflow size={21} />
        </div>

        <div className="min-w-0">
          <p className="dl-section-label">
            {flow.category}
          </p>

          <h2
            className="
              mt-2 break-words
              text-xl font-semibold
            "
          >
            {flow.title}
          </h2>
        </div>
      </div>

      {flow.description && (
        <p
          className="
            mt-4 whitespace-pre-wrap
            break-words text-xs
            leading-6
            text-[var(--dl-text-secondary)]
          "
        >
          {flow.description}
        </p>
      )}

      {/* Trigger and Entry Point */}

      {(flow.trigger || flow.entryPoint) && (
        <div
          className="
            mt-5 grid gap-3
            sm:grid-cols-2
          "
        >
          {flow.trigger && (
            <div
              className="
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-3
              "
            >
              <p className="dl-section-label">
                Execution trigger
              </p>

              <p
                className="
                  mt-2 break-words text-xs
                  leading-relaxed
                "
              >
                {flow.trigger}
              </p>
            </div>
          )}

          {flow.entryPoint && (
            <div
              className="
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-3
              "
            >
              <p className="dl-section-label">
                Entry point
              </p>

              <p
                className="
                  mt-2 break-all
                  font-mono text-xs
                  text-[var(--dl-info)]
                "
              >
                {flow.entryPoint}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Stage Distribution */}

      <div className="mt-5 flex flex-wrap gap-2">
        {stageCounts.map(([type, count]) => {
          const config = getStageConfig(type);
          const Icon = config.icon;

          return (
            <span
              key={type}
              className="
                inline-flex items-center gap-2
                rounded-md border
                border-[var(--dl-border)]
                px-2.5 py-2 text-[10px]
              "
            >
              <Icon
                size={13}
                style={{ color: config.color }}
              />

              {config.label}

              <span
                className="
                  font-mono
                  text-[var(--dl-text-muted)]
                "
              >
                {count}
              </span>
            </span>
          );
        })}
      </div>
    </section>
  );
}

/* ========================================
   Execution Step Node
   ======================================== */

function ExecutionNode({
  step,
  index,
  active,
  onSelect,
}) {
  const config = getStageConfig(step.type);
  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className="
        w-full rounded-md border
        p-4 text-left
        transition-colors
        hover:bg-[var(--dl-surface-hover)]
      "
      style={{
        borderColor: active
          ? config.color
          : "var(--dl-border)",

        backgroundColor: active
          ? "var(--dl-surface-hover)"
          : "var(--dl-surface)",
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-md border
            bg-[var(--dl-bg)]
          "
          style={{
            color: config.color,
            borderColor: config.color,
          }}
        >
          <Icon size={17} strokeWidth={1.8} />
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="
              flex flex-wrap
              items-center gap-2
            "
          >
            <span
              className="
                font-mono text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              STEP {String(index + 1).padStart(2, "0")}
            </span>

            <span
              className="text-[10px] font-medium"
              style={{ color: config.color }}
            >
              {config.label}
            </span>
          </div>

          <h3
            className="
              mt-2 break-words
              text-sm font-medium
            "
          >
            {step.title}
          </h3>

          {step.functionName && (
            <p
              className="
                mt-2 break-all
                font-mono text-[11px]
                text-[var(--dl-syntax)]
              "
            >
              {step.functionName}
            </p>
          )}

          {step.file && (
            <p
              className="
                mt-2 flex items-start gap-1.5
                font-mono text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              <FileCode2
                size={12}
                className="mt-0.5 shrink-0"
              />

              <span className="break-all">
                {step.file}
                {step.line
                  ? `:${step.line}`
                  : ""}
              </span>
            </p>
          )}

          {(step.method || step.endpoint) && (
            <div
              className="
                mt-3 flex flex-wrap
                items-center gap-2
              "
            >
              <MethodBadge method={step.method} />

              <span
                className="
                  break-all font-mono
                  text-[11px]
                  text-[var(--dl-info)]
                "
              >
                {step.endpoint}
              </span>
            </div>
          )}
        </div>

        <ChevronRight
          size={16}
          className="shrink-0"
          style={{
            color: active
              ? config.color
              : "var(--dl-text-muted)",
          }}
        />
      </div>
    </button>
  );
}

/* ========================================
   Step Navigation Controls
   ======================================== */

function StepNavigation({
  activeIndex,
  totalSteps,
  onPrevious,
  onNext,
  onReset,
}) {
  const progress = totalSteps
    ? ((activeIndex + 1) / totalSteps) * 100
    : 0;

  return (
    <div
      className="
        border-b border-[var(--dl-border)]
        p-4
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
        "
      >
        <div>
          <p className="text-xs font-medium">
            Step-by-step inspection
          </p>

          <p
            className="
              mt-1 font-mono text-[10px]
              text-[var(--dl-text-muted)]
            "
          >
            Step {totalSteps ? activeIndex + 1 : 0}
            {" "}of {totalSteps}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            disabled={!totalSteps}
            title="Return to first step"
            aria-label="Return to first step"
            className="dl-icon-button"
          >
            <RotateCcw size={15} />
          </button>

          <button
            type="button"
            onClick={onPrevious}
            disabled={activeIndex <= 0}
            className="
              dl-button dl-button-secondary
              text-[11px]
              disabled:opacity-40
            "
          >
            <ArrowLeft size={14} />

            Previous
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={
              !totalSteps ||
              activeIndex >= totalSteps - 1
            }
            className="
              dl-button dl-button-primary
              text-[11px]
              disabled:opacity-40
            "
          >
            Next

            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Flow inspection progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="
          mt-4 h-1.5 overflow-hidden
          rounded-sm
          bg-[var(--dl-surface-hover)]
        "
      >
        <div
          className="
            h-full rounded-sm
            bg-[var(--dl-accent)]
            transition-all
          "
          style={{
            width: `${progress}%`,
          }}
        />
      </div>
    </div>
  );
}

/* ========================================
   Visual Execution Timeline
   ======================================== */

function ExecutionTimeline({
  steps,
  activeIndex,
  onSelectStep,
}) {
  return (
    <section
      className="
        min-w-0 bg-[var(--dl-bg)]
        p-4 sm:p-6
      "
    >
      <div className="mb-6 flex items-center gap-2">
        <GitBranch
          size={16}
          className="text-[var(--dl-accent)]"
        />

        <h3 className="text-xs font-semibold">
          Execution sequence
        </h3>
      </div>

      {steps.length ? (
        <div className="mx-auto max-w-2xl">
          {steps.map((step, index) => (
            <div key={`${step.id}-${index}`}>
              <ExecutionNode
                step={step}
                index={index}
                active={activeIndex === index}
                onSelect={() => onSelectStep(index)}
              />

              {index < steps.length - 1 && (
                <div
                  className="
                    flex h-10
                    items-center justify-center
                  "
                >
                  <div
                    className="
                      flex flex-col items-center
                      text-[var(--dl-text-muted)]
                    "
                  >
                    <div
                      className="
                        h-4 w-px
                        bg-[var(--dl-border)]
                      "
                    />

                    <ArrowDown size={15} />
                  </div>
                </div>
              )}
            </div>
          ))}

          <div
            className="
              mt-5 flex items-center
              justify-center gap-2
              text-[11px]
              text-[var(--dl-text-muted)]
            "
          >
            <CheckCircle2 size={14} />

            End of documented sequence
          </div>
        </div>
      ) : (
        <p
          className="
            py-16 text-center text-xs
            text-[var(--dl-text-muted)]
          "
        >
          No execution steps were provided.
        </p>
      )}
    </section>
  );
}

/* ========================================
   Inspector Section
   ======================================== */

function DetailSection({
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
      <div className="mb-3 flex items-center gap-2">
        <Icon
          size={15}
          className="text-[var(--dl-accent)]"
        />

        <h4 className="text-xs font-semibold">
          {title}
        </h4>
      </div>

      {children}
    </section>
  );
}

/* ========================================
   Data Preview
   ======================================== */

function DataPreview({
  title,
  value,
  color,
}) {
  if (!value) return null;

  return (
    <div>
      <p
        className="
          mb-2 text-[10px] font-medium
        "
        style={{ color }}
      >
        {title}
      </p>

      <pre
        className="
          max-h-[240px] overflow-auto
          rounded-md border
          border-[var(--dl-border)]
          bg-[var(--dl-editor-bg)]
          p-3 text-[11px]
          leading-5
          text-[var(--dl-text-secondary)]
        "
      >
        <code>{value}</code>
      </pre>
    </div>
  );
}

/* ========================================
   Execution Step Inspector
   ======================================== */

function StepInspector({
  step,
  index,
  onOpenFile,
}) {
  if (!step) {
    return (
      <aside
        className="
          border-t border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          p-6 xl:border-l xl:border-t-0
        "
      >
        <p className="dl-muted text-xs">
          Select an execution step to inspect
          its details.
        </p>
      </aside>
    );
  }

  const config = getStageConfig(step.type);
  const Icon = config.icon;

  return (
    <aside
      className="
        min-w-0 border-t
        border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        xl:border-l xl:border-t-0
      "
    >
      {/* Inspector Header */}

      <div
        className="
          border-b border-[var(--dl-border)]
          p-4
        "
      >
        <p className="dl-section-label">
          Execution inspector
        </p>

        <div className="mt-4 flex items-start gap-3">
          <Icon
            size={21}
            className="shrink-0"
            style={{ color: config.color }}
          />

          <div className="min-w-0">
            <p
              className="text-[10px]"
              style={{ color: config.color }}
            >
              Step {index + 1} · {config.label}
            </p>

            <h3
              className="
                mt-2 break-words
                text-sm font-semibold
              "
            >
              {step.title}
            </h3>
          </div>
        </div>
      </div>

      {/* Step Explanation */}

      <DetailSection
        title="What happens here?"
        icon={Info}
      >
        <p
          className="
            whitespace-pre-wrap break-words
            text-xs leading-6
            text-[var(--dl-text-secondary)]
          "
        >
          {step.description ||
            "No detailed explanation was provided for this execution step."}
        </p>
      </DetailSection>

      {/* Source Location */}

      {(step.file || step.functionName) && (
        <DetailSection
          title="Source location"
          icon={FileCode2}
        >
          {step.file && (
            <div>
              <p className="dl-section-label">
                Source file
              </p>

              <p
                className="
                  mt-2 break-all
                  font-mono text-[11px]
                  text-[var(--dl-info)]
                "
              >
                {step.file}
              </p>
            </div>
          )}

          {step.functionName && (
            <div className="mt-4">
              <p className="dl-section-label">
                Function or method
              </p>

              <p
                className="
                  mt-2 break-all
                  font-mono text-[11px]
                  text-[var(--dl-syntax)]
                "
              >
                {step.functionName}
              </p>
            </div>
          )}

          {step.line && (
            <p
              className="
                mt-3 font-mono text-[11px]
                text-[var(--dl-text-muted)]
              "
            >
              Line {step.line}
            </p>
          )}

          {step.file &&
            typeof onOpenFile === "function" && (
              <button
                type="button"
                onClick={() =>
                  onOpenFile(
                    step.file,
                    step.line
                  )
                }
                className="
                  dl-button dl-button-secondary
                  mt-4 w-full text-[11px]
                "
              >
                <Code2 size={14} />

                Open source file

                <ArrowUpRight size={13} />
              </button>
            )}
        </DetailSection>
      )}

      {/* API Request Details */}

      {(step.method || step.endpoint) && (
        <DetailSection
          title="API interaction"
          icon={Globe}
        >
          <div className="flex flex-wrap items-center gap-2">
            <MethodBadge method={step.method} />

            <span
              className="
                break-all font-mono
                text-[11px]
                text-[var(--dl-info)]
              "
            >
              {step.endpoint}
            </span>
          </div>
        </DetailSection>
      )}

      {/* Input and Output */}

      {(step.input || step.output) && (
        <DetailSection
          title="Data transformation"
          icon={Database}
        >
          <div className="space-y-4">
            <DataPreview
              title="Input"
              value={step.input}
              color="var(--dl-info)"
            />

            {step.input && step.output && (
              <div className="flex justify-center">
                <ArrowDown
                  size={16}
                  className="text-[var(--dl-text-muted)]"
                />
              </div>
            )}

            <DataPreview
              title="Output"
              value={step.output}
              color="var(--dl-success)"
            />
          </div>

          <p
            className="
              mt-3 text-[10px]
              leading-relaxed
              text-[var(--dl-text-muted)]
            "
          >
            Described data structures, not
            captured runtime values.
          </p>
        </DetailSection>
      )}

      {/* Function Calls */}

      {step.calls.length > 0 && (
        <DetailSection
          title="Related function calls"
          icon={Braces}
        >
          <div className="space-y-2">
            {step.calls.map((call, callIndex) => (
              <div
                key={callIndex}
                className="
                  flex items-start gap-2
                  rounded-md border
                  border-[var(--dl-border)]
                  bg-[var(--dl-bg)] p-3
                "
              >
                <ArrowRight
                  size={13}
                  className="
                    mt-0.5 shrink-0
                    text-[var(--dl-accent)]
                  "
                />

                <span
                  className="
                    whitespace-pre-wrap
                    break-all font-mono
                    text-[11px]
                    text-[var(--dl-syntax)]
                  "
                >
                  {call}
                </span>
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {/* Conditions and Branches */}

      {step.conditions.length > 0 && (
        <DetailSection
          title="Conditions and branches"
          icon={GitBranch}
        >
          <div className="space-y-3">
            {step.conditions.map(
              (condition, conditionIndex) => (
                <div
                  key={conditionIndex}
                  className="
                    flex items-start gap-2
                    rounded-md border
                    border-[var(--dl-border)]
                    bg-[var(--dl-warning-bg)]
                    p-3
                  "
                >
                  <GitBranch
                    size={14}
                    className="
                      mt-0.5 shrink-0
                      text-[var(--dl-warning)]
                    "
                  />

                  <p
                    className="
                      whitespace-pre-wrap
                      break-words text-[11px]
                      leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {condition}
                  </p>
                </div>
              )
            )}
          </div>
        </DetailSection>
      )}

      {/* Source Code */}

      {step.code && (
        <DetailSection
          title="Reported code excerpt"
          icon={Terminal}
        >
          <pre
            className="
              max-h-[320px] overflow-auto
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-editor-bg)]
              p-3 text-[11px]
              leading-6
            "
          >
            <code>{step.code}</code>
          </pre>

          <p
            className="
              mt-3 text-[10px]
              text-[var(--dl-text-muted)]
            "
          >
            Verify this excerpt against
            the repository source.
          </p>
        </DetailSection>
      )}

      {/* Additional Notes */}

      {step.notes.length > 0 && (
        <DetailSection
          title="Developer notes"
          icon={AlertTriangle}
        >
          <div className="space-y-3">
            {step.notes.map((note, noteIndex) => (
              <div
                key={noteIndex}
                className="flex items-start gap-2"
              >
                <Info
                  size={13}
                  className="
                    mt-0.5 shrink-0
                    text-[var(--dl-info)]
                  "
                />

                <p
                  className="
                    break-words text-[11px]
                    leading-relaxed
                    text-[var(--dl-text-secondary)]
                  "
                >
                  {note}
                </p>
              </div>
            ))}
          </div>
        </DetailSection>
      )}
    </aside>
  );
}

/* ========================================
   Detailed Execution Table
   ======================================== */

function ExecutionTable({
  steps,
  activeIndex,
  onSelectStep,
}) {
  return (
    <div className="overflow-x-auto">
      <table
        className="
          w-full border-collapse
          text-left text-xs
        "
      >
        <thead
          className="
            bg-[var(--dl-surface-secondary)]
            text-[var(--dl-text-muted)]
          "
        >
          <tr>
            {[
              "Step",
              "Operation",
              "Type",
              "Source",
            ].map((heading) => (
              <th
                key={heading}
                scope="col"
                className="
                  border-b
                  border-[var(--dl-border)]
                  px-4 py-3
                  text-[10px] font-medium
                "
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {steps.map((step, index) => {
            const config =
              getStageConfig(step.type);

            const Icon = config.icon;

            return (
              <tr
                key={`${step.id}-${index}`}
                className={`
                  border-b
                  border-[var(--dl-border)]
                  ${
                    activeIndex === index
                      ? "bg-[var(--dl-accent-soft)]"
                      : "hover:bg-[var(--dl-surface-hover)]"
                  }
                `}
              >
                <td
                  className="
                    px-4 py-4 font-mono
                    text-[var(--dl-text-muted)]
                  "
                >
                  {String(index + 1).padStart(2, "0")}
                </td>

                <td className="min-w-[150px] px-4 py-4">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectStep(index)
                    }
                    className="
                      text-left font-medium
                      hover:text-[var(--dl-accent)]
                    "
                  >
                    {step.title}
                  </button>

                  {step.functionName && (
                    <p
                      className="
                        mt-2 break-all
                        font-mono text-[10px]
                        text-[var(--dl-syntax)]
                      "
                    >
                      {step.functionName}
                    </p>
                  )}
                </td>

                <td className="px-4 py-4">
                  <span
                    className="
                      flex items-center gap-2
                      whitespace-nowrap
                      text-[11px]
                    "
                    style={{
                      color: config.color,
                    }}
                  >
                    <Icon size={14} />

                    {config.label}
                  </span>
                </td>

                <td
                  className="
                    min-w-[150px] break-all
                    px-4 py-4 font-mono
                    text-[10px]
                    text-[var(--dl-info)]
                  "
                >
                  {step.file || "Unavailable"}

                  {step.file && step.line
                    ? `:${step.line}`
                    : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!steps.length && (
        <p
          className="
            py-12 text-center text-xs
            text-[var(--dl-text-muted)]
          "
        >
          No execution steps available.
        </p>
      )}
    </div>
  );
}

/* ========================================
   Analysis Limitations
   ======================================== */

function FlowLimitations({ limitations }) {
  const [expanded, setExpanded] =
    useState(false);

  return (
    <div
      className="
        border-t border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
      "
    >
      <button
        type="button"
        onClick={() =>
          setExpanded((previous) => !previous)
        }
        aria-expanded={expanded}
        className="
          flex w-full items-center
          justify-between gap-3
          p-4 text-left
        "
      >
        <div className="flex items-center gap-2">
          <Info
            size={15}
            className="text-[var(--dl-info)]"
          />

          <span className="text-xs font-medium">
            Understanding execution analysis
          </span>
        </div>

        {expanded ? (
          <ChevronDown size={15} />
        ) : (
          <ChevronRight size={15} />
        )}
      </button>

      {expanded && (
        <div
          className="
            space-y-3 px-4 pb-5
            text-[11px] leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          <p>
            This visualization describes a
            source-derived execution sequence.
            It is not a recorded runtime trace.
          </p>

          <p>
            Dynamic dispatch, asynchronous
            operations, conditional branches,
            external services and runtime
            configuration may change the
            actual execution order.
          </p>

          {limitations.map((item, index) => (
            <div
              key={index}
              className="flex items-start gap-2"
            >
              <AlertTriangle
                size={13}
                className="
                  mt-0.5 shrink-0
                  text-[var(--dl-warning)]
                "
              />

              <span>{item}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ========================================
   Main Execution Flow Component

   Props:

   flows:
     Array of execution flow objects

   loading:
     External loading state

   error:
     External error message

   onGenerate:
     Optional async function to request
     execution analysis

   onOpenFile:
     Optional function(filePath, lineNumber)

   initialFlow:
     Optional execution flow ID
   ======================================== */

export default function ExecutionFlow({
  flows = [],
  loading = false,
  error = "",
  onGenerate,
  onOpenFile,
  initialFlow = "",
}) {
  const normalizedFlows = useMemo(
    () => normalizeFlows(flows),
    [flows]
  );

  const [selectedId, setSelectedId] =
    useState(String(initialFlow || ""));

  const [activeIndex, setActiveIndex] =
    useState(0);

  const [viewMode, setViewMode] =
    useState("visual");

  const [generating, setGenerating] =
    useState(false);

  const [generationError, setGenerationError] =
    useState("");

  const busy = loading || generating;

  /* Select Available Flow */

  useEffect(() => {
    setSelectedId((previous) => {
      if (
        normalizedFlows.some(
          (flow) => flow.id === previous
        )
      ) {
        return previous;
      }

      const requestedId =
        String(initialFlow || "");

      if (
        requestedId &&
        normalizedFlows.some(
          (flow) => flow.id === requestedId
        )
      ) {
        return requestedId;
      }

      return normalizedFlows[0]?.id || "";
    });
  }, [normalizedFlows, initialFlow]);

  const selectedFlow =
    normalizedFlows.find(
      (flow) => flow.id === selectedId
    ) ||
    normalizedFlows[0] ||
    null;

  const steps = selectedFlow?.steps || [];

  const totalSteps = steps.length;

  const currentIndex = Math.max(
    0,
    Math.min(
      activeIndex,
      totalSteps - 1
    )
  );

  const selectedStep =
    steps[currentIndex] || null;

  /* Reset Step Selection */

  useEffect(() => {
    setActiveIndex(0);
  }, [selectedFlow?.id]);

  /* Generate Execution Analysis */

  async function generateFlows() {
    if (
      typeof onGenerate !== "function" ||
      busy
    ) {
      return;
    }

    setGenerating(true);
    setGenerationError("");

    try {
      await onGenerate();
    } catch (requestError) {
      setGenerationError(
        requestError?.message ||
          "Unable to generate execution flows."
      );
    } finally {
      setGenerating(false);
    }
  }

  /* Select Flow */

  function selectFlow(id) {
    setSelectedId(id);
    setActiveIndex(0);
  }

  /* Select Execution Step */

  function selectStep(index) {
    if (
      Number.isInteger(index) &&
      index >= 0 &&
      index < totalSteps
    ) {
      setActiveIndex(index);
    }
  }

  function previousStep() {
    selectStep(currentIndex - 1);
  }

  function nextStep() {
    selectStep(currentIndex + 1);
  }

  /* Empty State */

  if (!selectedFlow) {
    return (
      <EmptyFlow
        loading={busy}
        error={generationError || error}
        onGenerate={
          typeof onGenerate === "function"
            ? generateFlows
            : undefined
        }
      />
    );
  }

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
          justify-between gap-4
          border-b border-[var(--dl-border)]
          p-4
        "
      >
        <div className="flex items-center gap-3">
          <Workflow
            size={22}
            className="text-[var(--dl-accent)]"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Execution intelligence
            </h2>

            <p
              className="
                mt-1 text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              Understand application behavior
              and source relationships
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode */}

          <div
            className="
              flex gap-1 rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-bg)] p-1
            "
          >
            {[
              {
                id: "visual",
                label: "Flow diagram",
                icon: GitBranch,
              },
              {
                id: "table",
                label: "Step list",
                icon: Layers,
              },
            ].map((mode) => {
              const ModeIcon = mode.icon;

              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    setViewMode(mode.id)
                  }
                  aria-pressed={
                    viewMode === mode.id
                  }
                  className={`
                    flex items-center gap-2
                    rounded-sm px-3 py-2
                    text-[10px]
                    ${
                      viewMode === mode.id
                        ? "bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]"
                        : "text-[var(--dl-text-muted)]"
                    }
                  `}
                >
                  <ModeIcon size={14} />

                  {mode.label}
                </button>
              );
            })}
          </div>

          {typeof onGenerate === "function" && (
            <button
              type="button"
              onClick={generateFlows}
              disabled={busy}
              className="
                dl-button dl-button-secondary
                text-[11px]
              "
            >
              {busy ? (
                <Loader2
                  size={14}
                  className="animate-spin"
                />
              ) : (
                <RefreshCw size={14} />
              )}

              {busy
                ? "Generating..."
                : "Regenerate"}
            </button>
          )}
        </div>
      </header>

      {/* Error Notification */}

      {(generationError || error) && (
        <div
          role="alert"
          className="
            flex items-start
            justify-between gap-3
            border-b border-[var(--dl-border)]
            bg-[var(--dl-error-bg)]
            p-4
          "
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              size={16}
              className="
                mt-0.5 shrink-0
                text-[var(--dl-error)]
              "
            />

            <p
              className="
                text-xs leading-relaxed
                text-[var(--dl-error)]
              "
            >
              {generationError || error}
            </p>
          </div>

          {generationError && (
            <button
              type="button"
              onClick={() =>
                setGenerationError("")
              }
              aria-label="Dismiss error"
              className="dl-icon-button"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      {/* Main Workspace */}

      <div
        className="
          grid min-h-[650px]
          grid-cols-1
          lg:grid-cols-[220px_minmax(0,1fr)]
        "
      >
        {/* Left Sidebar */}

        <FlowSelector
          flows={normalizedFlows}
          selectedId={selectedFlow.id}
          onSelect={selectFlow}
        />

        {/* Execution Workspace */}

        <div className="min-w-0">
          <FlowOverview flow={selectedFlow} />

          <StepNavigation
            activeIndex={currentIndex}
            totalSteps={totalSteps}
            onPrevious={previousStep}
            onNext={nextStep}
            onReset={() => setActiveIndex(0)}
          />

          <div
            className="
              grid grid-cols-1
              xl:grid-cols-[minmax(0,1fr)_310px]
            "
          >
            {/* Center Flow Viewer */}

            <div className="min-w-0">
              {viewMode === "visual" ? (
                <ExecutionTimeline
                  steps={steps}
                  activeIndex={currentIndex}
                  onSelectStep={selectStep}
                />
              ) : (
                <ExecutionTable
                  steps={steps}
                  activeIndex={currentIndex}
                  onSelectStep={selectStep}
                />
              )}
            </div>

            {/* Right Inspector */}

            <StepInspector
              step={selectedStep}
              index={currentIndex}
              onOpenFile={onOpenFile}
            />
          </div>
        </div>
      </div>

      {/* Analysis Limitations */}

      <FlowLimitations
        limitations={selectedFlow.limitations}
      />

      {/* Workspace Status Bar */}

      <footer
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-t border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-4 py-3 text-[10px]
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

          DevLens Execution Intelligence
        </span>

        <span>
          {normalizedFlows.length} flows
          {" · "}
          {totalSteps} documented steps
          {" · "}
          Static analysis
        </span>
      </footer>
    </section>
  );
}
