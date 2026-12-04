
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Layers,
  Network,
  Monitor,
  Server,
  Database,
  Globe,
  ShieldCheck,
  Code2,
  FileCode2,
  Package,
  GitBranch,
  ArrowRight,
  ArrowUpRight,
  Search,
  Info,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Box,
  Workflow,
  Terminal,
  FolderTree,
  CheckCircle2,
  ChevronRight,
  X,
} from "lucide-react";

/* ========================================
   Architecture Layer Configuration
   ======================================== */

const LAYER_TYPES = {
  client: {
    label: "Client layer",
    icon: Monitor,
    color: "var(--dl-info)",
  },

  frontend: {
    label: "Frontend",
    icon: Monitor,
    color: "var(--dl-info)",
  },

  api: {
    label: "API layer",
    icon: Globe,
    color: "var(--dl-syntax)",
  },

  middleware: {
    label: "Middleware",
    icon: ShieldCheck,
    color: "var(--dl-warning)",
  },

  backend: {
    label: "Backend",
    icon: Server,
    color: "var(--dl-syntax)",
  },

  service: {
    label: "Business logic",
    icon: Layers,
    color: "var(--dl-warning)",
  },

  database: {
    label: "Database",
    icon: Database,
    color: "var(--dl-success)",
  },

  external: {
    label: "External services",
    icon: Network,
    color: "var(--dl-info)",
  },

  infrastructure: {
    label: "Infrastructure",
    icon: Terminal,
    color: "var(--dl-text-secondary)",
  },

  module: {
    label: "Application module",
    icon: Box,
    color: "var(--dl-accent)",
  },
};

const TABS = [
  {
    id: "blueprint",
    label: "Blueprint",
    icon: Network,
  },
  {
    id: "stack",
    label: "Technology stack",
    icon: Layers,
  },
  {
    id: "modules",
    label: "Modules",
    icon: FolderTree,
  },
  {
    id: "dependencies",
    label: "Dependencies",
    icon: GitBranch,
  },
  {
    id: "database",
    label: "Database",
    icon: Database,
  },
];

/* ========================================
   Utility Functions
   ======================================== */

function asText(value) {
  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  return "";
}

function asArray(value) {
  return Array.isArray(value)
    ? value.filter(Boolean)
    : [];
}

function textList(value) {
  return asArray(value)
    .map(asText)
    .filter(Boolean);
}

function getLayerType(type) {
  const normalized = asText(type).toLowerCase();

  return Object.prototype.hasOwnProperty.call(
    LAYER_TYPES,
    normalized
  )
    ? normalized
    : "module";
}

function getLayerConfig(type) {
  return LAYER_TYPES[getLayerType(type)];
}

/* ========================================
   Normalize Architecture Data
   ======================================== */

function normalizeArchitecture(data) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    return null;
  }

  const usedIds = new Set();

  const nodes = asArray(data.nodes)
    .filter(
      (node) =>
        typeof node === "object"
    )
    .map((node, index) => ({
      id: String(node.id ?? index + 1),

      title:
        asText(node.title) ||
        asText(node.name) ||
        `Module ${index + 1}`,

      type: getLayerType(node.type),

      description: asText(node.description),

      responsibilities:
        textList(node.responsibilities),

      technologies:
        textList(node.technologies),

      files: textList(node.files),

      layer:
        Number.isInteger(node.layer) &&
        node.layer >= 0
          ? node.layer
          : null,
    }))
    .filter((node) => {
      if (usedIds.has(node.id)) {
        return false;
      }

      usedIds.add(node.id);

      return true;
    });

  const connections = asArray(data.connections)
    .filter(
      (connection) =>
        typeof connection === "object"
    )
    .map((connection, index) => ({
      id: String(connection.id ?? index + 1),

      source: String(connection.source ?? ""),

      target: String(connection.target ?? ""),

      label: asText(connection.label),

      description:
        asText(connection.description),

      type:
        asText(connection.type) ||
        "Dependency",

      evidence: asText(connection.evidence),
    }))
    .filter(
      (connection) =>
        usedIds.has(connection.source) &&
        usedIds.has(connection.target)
    );

  const technologies = asArray(data.technologies)
    .map((technology) => {
      if (typeof technology === "string") {
        return {
          name: technology,
          category: "Other",
          version: "",
          purpose: "",
          evidence: "",
        };
      }

      return {
        name: asText(technology.name),

        category:
          asText(technology.category) ||
          "Other",

        version: asText(technology.version),

        purpose: asText(technology.purpose),

        evidence: asText(technology.evidence),
      };
    })
    .filter((technology) => technology.name);

  const modules = asArray(data.modules)
    .filter(
      (module) =>
        typeof module === "object"
    )
    .map((module, index) => ({
      id: String(module.id ?? index + 1),

      name:
        asText(module.name) ||
        `Module ${index + 1}`,

      path: asText(module.path),

      description:
        asText(module.description),

      responsibilities:
        textList(module.responsibilities),

      dependencies:
        textList(module.dependencies),

      files: textList(module.files),
    }));

  const dependencies = asArray(data.dependencies)
    .filter(
      (dependency) =>
        typeof dependency === "object"
    )
    .map((dependency) => ({
      name: asText(dependency.name),

      version: asText(dependency.version),

      type:
        asText(dependency.type) ||
        "Unclassified",

      purpose: asText(dependency.purpose),

      source: asText(dependency.source),
    }))
    .filter((dependency) => dependency.name);

  const rawDatabase =
    data.database &&
    typeof data.database === "object"
      ? data.database
      : {};

  const entities = asArray(rawDatabase.entities)
    .filter(
      (entity) =>
        typeof entity === "object"
    )
    .map((entity, index) => ({
      id: String(entity.id ?? index + 1),

      name:
        asText(entity.name) ||
        `Entity ${index + 1}`,

      description:
        asText(entity.description),

      source: asText(entity.source),

      fields: asArray(entity.fields)
        .filter(
          (field) =>
            typeof field === "object"
        )
        .map((field) => ({
          name: asText(field.name),

          type:
            asText(field.type) ||
            "Unknown",

          required:
            typeof field.required === "boolean"
              ? field.required
              : null,

          description:
            asText(field.description),
        }))
        .filter((field) => field.name),
    }));

  const relationships = asArray(
    rawDatabase.relationships
  )
    .filter(
      (relationship) =>
        typeof relationship === "object"
    )
    .map((relationship) => ({
      source: asText(relationship.source),

      target: asText(relationship.target),

      type: asText(relationship.type),

      description:
        asText(relationship.description),
    }))
    .filter(
      (relationship) =>
        relationship.source &&
        relationship.target
    );

  return {
    title:
      asText(data.title) ||
      "Repository architecture",

    summary: asText(data.summary),

    architectureType:
      asText(data.architectureType) ||
      "Unclassified architecture",

    nodes,

    connections,

    technologies,

    modules,

    dependencies,

    database: {
      engine: asText(rawDatabase.engine),

      description:
        asText(rawDatabase.description),

      entities,

      relationships,
    },

    strengths: textList(data.strengths),

    concerns: textList(data.concerns),

    recommendations:
      textList(data.recommendations),

    limitations: textList(data.limitations),
  };
}

/* ========================================
   Reusable Empty State
   ======================================== */

function EmptySection({
  icon: Icon = Info,
  title,
  description,
}) {
  return (
    <div
      className="
        flex min-h-[240px]
        flex-col items-center
        justify-center px-6 py-10
        text-center
      "
    >
      <Icon
        size={36}
        strokeWidth={1.4}
        className="
          text-[var(--dl-text-muted)]
        "
      />

      <h3 className="mt-4 text-sm font-semibold">
        {title}
      </h3>

      <p
        className="
          mt-3 max-w-sm text-xs
          leading-relaxed
          text-[var(--dl-text-muted)]
        "
      >
        {description}
      </p>
    </div>
  );
}

/* ========================================
   Section Heading
   ======================================== */

function SectionHeading({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2">
        <Icon
          size={18}
          className="text-[var(--dl-accent)]"
        />

        <h3 className="text-sm font-semibold">
          {title}
        </h3>
      </div>

      {description && (
        <p
          className="
            mt-2 text-xs leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          {description}
        </p>
      )}
    </div>
  );
}

/* ========================================
   Source File Button
   ======================================== */

function SourceFile({
  path,
  onOpenFile,
}) {
  const clickable =
    typeof onOpenFile === "function";

  const content = (
    <>
      <FileCode2
        size={14}
        className="
          mt-0.5 shrink-0
          text-[var(--dl-info)]
        "
      />

      <span className="min-w-0 flex-1 break-all">
        {path}
      </span>

      {clickable && (
        <ArrowUpRight
          size={12}
          className="shrink-0"
        />
      )}
    </>
  );

  const className = `
    flex w-full items-start gap-2
    rounded-md border
    border-[var(--dl-border)]
    bg-[var(--dl-bg)]
    p-2.5 text-left font-mono
    text-[11px]
    text-[var(--dl-text-secondary)]
  `;

  if (!clickable) {
    return (
      <div className={className}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpenFile(path)}
      className={`
        ${className}
        hover:border-[var(--dl-accent)]
        hover:text-[var(--dl-accent)]
      `}
    >
      {content}
    </button>
  );
}

/* ========================================
   Architecture Overview
   ======================================== */

function ArchitectureOverview({ architecture }) {
  const metrics = [
    {
      label: "Architecture nodes",
      value: architecture.nodes.length,
      icon: Network,
      color: "var(--dl-info)",
    },
    {
      label: "Connections",
      value: architecture.connections.length,
      icon: GitBranch,
      color: "var(--dl-syntax)",
    },
    {
      label: "Technologies",
      value: architecture.technologies.length,
      icon: Layers,
      color: "var(--dl-accent)",
    },
    {
      label: "Documented modules",
      value: architecture.modules.length,
      icon: Box,
      color: "var(--dl-warning)",
    },
  ];

  return (
    <section
      className="
        border-b border-[var(--dl-border)]
        p-5 sm:p-6
      "
    >
      <p className="dl-section-label">
        Repository blueprint
      </p>

      <h2
        className="
          mt-3 break-words
          text-xl font-semibold
        "
      >
        {architecture.title}
      </h2>

      <div
        className="
          mt-3 inline-flex items-center
          gap-2 rounded-md border
          border-[var(--dl-border)]
          bg-[var(--dl-accent-soft)]
          px-3 py-2 text-xs
          text-[var(--dl-accent)]
        "
      >
        <Workflow size={14} />

        {architecture.architectureType}
      </div>

      {architecture.summary && (
        <p
          className="
            mt-5 max-w-4xl
            whitespace-pre-wrap
            break-words text-sm
            leading-7
            text-[var(--dl-text-secondary)]
          "
        >
          {architecture.summary}
        </p>
      )}

      <div
        className="
          mt-6 grid grid-cols-2
          gap-3 xl:grid-cols-4
        "
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div
              key={metric.label}
              className="
                rounded-md border
                border-[var(--dl-border)]
                bg-[var(--dl-bg)] p-4
              "
            >
              <Icon
                size={18}
                style={{ color: metric.color }}
              />

              <p
                className="
                  mt-4 font-mono text-2xl
                  font-semibold tabular-nums
                "
              >
                {metric.value}
              </p>

              <p
                className="
                  mt-2 text-[11px]
                  text-[var(--dl-text-muted)]
                "
              >
                {metric.label}
              </p>
            </div>
          );
        })}
      </div>

      <p
        className="
          mt-3 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        Counts represent documented analysis
        results, not guaranteed repository totals.
      </p>
    </section>
  );
}

/* ========================================
   Architecture Graph Layout
   ======================================== */

function createGraphLayout(nodes) {
  const groups = new Map();

  nodes.forEach((node) => {
    const layer = node.layer ?? 0;

    if (!groups.has(layer)) {
      groups.set(layer, []);
    }

    groups.get(layer).push(node);
  });

  const orderedGroups = [...groups.entries()]
    .sort((first, second) => first[0] - second[0]);

  const nodeWidth = 210;
  const nodeHeight = 86;
  const gapX = 60;
  const gapY = 85;
  const padding = 45;

  const maxColumns = Math.max(
    1,
    ...orderedGroups.map(
      ([, group]) => group.length
    )
  );

  const width = Math.max(
    600,
    maxColumns * nodeWidth +
      (maxColumns - 1) * gapX +
      padding * 2
  );

  const height = Math.max(
    240,
    orderedGroups.length * nodeHeight +
      Math.max(0, orderedGroups.length - 1) *
        gapY +
      padding * 2
  );

  const positions = new Map();

  orderedGroups.forEach(
    ([, group], rowIndex) => {
      const rowWidth =
        group.length * nodeWidth +
        Math.max(0, group.length - 1) *
          gapX;

      const startX =
        (width - rowWidth) / 2;

      group.forEach((node, columnIndex) => {
        positions.set(node.id, {
          x:
            startX +
            columnIndex * (nodeWidth + gapX),

          y:
            padding +
            rowIndex * (nodeHeight + gapY),

          width: nodeWidth,

          height: nodeHeight,
        });
      });
    }
  );

  return {
    width,
    height,
    positions,
  };
}

/* ========================================
   Connection Path Generator
   ======================================== */

function createConnectionPath(source, target) {
  if (
    source.x === target.x &&
    source.y === target.y
  ) {
    const x = source.x + source.width;
    const y = source.y + source.height / 2;

    return `
      M ${x} ${y - 15}
      C ${x + 55} ${y - 45},
        ${x + 55} ${y + 45},
        ${x} ${y + 15}
    `;
  }

  if (source.y === target.y) {
    const forward = target.x > source.x;

    const startX = forward
      ? source.x + source.width
      : source.x;

    const endX = forward
      ? target.x
      : target.x + target.width;

    const y = source.y + source.height / 2;

    return `M ${startX} ${y} L ${endX} ${y}`;
  }

  const downward = target.y > source.y;

  const startX = source.x + source.width / 2;

  const startY = downward
    ? source.y + source.height
    : source.y;

  const endX = target.x + target.width / 2;

  const endY = downward
    ? target.y
    : target.y + target.height;

  const middleY = (startY + endY) / 2;

  return `
    M ${startX} ${startY}
    C ${startX} ${middleY},
      ${endX} ${middleY},
      ${endX} ${endY}
  `;
}

/* ========================================
   Interactive Architecture Graph
   ======================================== */

function ArchitectureGraph({
  nodes,
  connections,
  selectedId,
  onSelect,
}) {
  const [zoom, setZoom] = useState(1);

  const layout = useMemo(
    () => createGraphLayout(nodes),
    [nodes]
  );

  if (!nodes.length) {
    return (
      <EmptySection
        icon={Network}
        title="No architecture diagram available"
        description="
          Architecture nodes must be supplied
          by the repository analysis service.
        "
      />
    );
  }

  return (
    <section className="min-w-0">
      {/* Graph Toolbar */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-b border-[var(--dl-border)]
          p-3
        "
      >
        <div className="flex items-center gap-2">
          <Network
            size={16}
            className="text-[var(--dl-accent)]"
          />

          <span className="text-xs font-medium">
            System architecture
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setZoom((previous) =>
                Math.max(0.5, previous - 0.1)
              )
            }
            disabled={zoom <= 0.5}
            aria-label="Zoom out"
            className="dl-icon-button"
          >
            −
          </button>

          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom"
            className="
              dl-button dl-button-ghost
              font-mono text-[11px]
            "
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            type="button"
            onClick={() =>
              setZoom((previous) =>
                Math.min(2, previous + 0.1)
              )
            }
            disabled={zoom >= 2}
            aria-label="Zoom in"
            className="dl-icon-button"
          >
            +
          </button>
        </div>
      </div>

      {/* Diagram Canvas */}

      <div
        className="
          max-h-[700px] min-h-[350px]
          overflow-auto
          bg-[var(--dl-editor-bg)]
          p-4
        "
        style={{
          backgroundImage:
            "radial-gradient(var(--dl-border) 0.8px, transparent 0.8px)",

          backgroundSize: "20px 20px",
        }}
      >
        <div
          className="relative mx-auto"
          style={{
            width: layout.width * zoom,
            height: layout.height * zoom,
          }}
        >
          <div
            className="absolute left-0 top-0"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
            }}
          >
            {/* Graph Connections */}

            <svg
              width={layout.width}
              height={layout.height}
              className="
                pointer-events-none
                absolute inset-0
              "
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="devlens-architecture-arrow"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path
                    d="M0,0 L8,4 L0,8 Z"
                    fill="var(--dl-text-muted)"
                  />
                </marker>
              </defs>

              {connections.map(
                (connection, index) => {
                  const source =
                    layout.positions.get(
                      connection.source
                    );

                  const target =
                    layout.positions.get(
                      connection.target
                    );

                  if (!source || !target) {
                    return null;
                  }

                  const highlighted =
                    selectedId === connection.source ||
                    selectedId === connection.target;

                  return (
                    <path
                      key={`${connection.id}-${index}`}
                      d={createConnectionPath(
                        source,
                        target
                      )}
                      fill="none"
                      stroke={
                        highlighted
                          ? "var(--dl-accent)"
                          : "var(--dl-text-muted)"
                      }
                      strokeWidth={
                        highlighted ? 2.2 : 1.4
                      }
                      strokeOpacity={
                        highlighted ? 1 : 0.65
                      }
                      markerEnd="
                        url(#devlens-architecture-arrow)
                      "
                    />
                  );
                }
              )}
            </svg>

            {/* Graph Nodes */}

            {nodes.map((node) => {
              const position =
                layout.positions.get(node.id);

              const config =
                getLayerConfig(node.type);

              const Icon = config.icon;

              const selected =
                selectedId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onSelect(node.id)}
                  aria-pressed={selected}
                  title={node.title}
                  className="
                    absolute flex
                    items-center gap-3
                    overflow-hidden
                    rounded-lg border
                    p-3 text-left
                  "
                  style={{
                    left: position.x,
                    top: position.y,
                    width: position.width,
                    height: position.height,

                    borderColor: selected
                      ? config.color
                      : "var(--dl-border)",

                    backgroundColor: selected
                      ? "var(--dl-surface-hover)"
                      : "var(--dl-surface)",
                  }}
                >
                  <div
                    className="
                      flex h-9 w-9 shrink-0
                      items-center justify-center
                      rounded-md border
                    "
                    style={{
                      color: config.color,
                      borderColor: config.color,
                    }}
                  >
                    <Icon size={19} />
                  </div>

                  <div className="min-w-0">
                    <p
                      className="
                        truncate text-[10px]
                        font-medium
                      "
                      style={{
                        color: config.color,
                      }}
                    >
                      {config.label}
                    </p>

                    <p
                      className="
                        mt-1 truncate
                        text-xs font-semibold
                      "
                    >
                      {node.title}
                    </p>

                    <p
                      className="
                        mt-1 truncate
                        text-[10px]
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {node.files.length}
                      {" "}documented files
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
          border-t border-[var(--dl-border)]
          p-3 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        <span>
          Select a node to inspect its responsibilities.
        </span>

        <span>
          {nodes.length} nodes ·{" "}
          {connections.length} connections
        </span>
      </div>
    </section>
  );
}

/* ========================================
   Architecture Node Inspector
   ======================================== */

function NodeInspector({
  node,
  nodes,
  connections,
  onSelect,
  onOpenFile,
}) {
  if (!node) {
    return (
      <EmptySection
        icon={Box}
        title="Select an architecture node"
        description="
          Inspect the responsibilities,
          technologies and relationships
          of an application component.
        "
      />
    );
  }

  const config = getLayerConfig(node.type);
  const Icon = config.icon;

  const relatedConnections =
    connections.filter(
      (connection) =>
        connection.source === node.id ||
        connection.target === node.id
    );

  return (
    <aside
      className="
        min-w-0 border-t
        border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        xl:border-l xl:border-t-0
      "
    >
      <div
        className="
          border-b border-[var(--dl-border)]
          p-4
        "
      >
        <p className="dl-section-label">
          Architecture inspector
        </p>

        <div className="mt-4 flex items-start gap-3">
          <Icon
            size={22}
            className="shrink-0"
            style={{ color: config.color }}
          />

          <div className="min-w-0">
            <p
              className="text-[10px]"
              style={{ color: config.color }}
            >
              {config.label}
            </p>

            <h3
              className="
                mt-2 break-words
                text-sm font-semibold
              "
            >
              {node.title}
            </h3>
          </div>
        </div>

        <p
          className="
            mt-4 whitespace-pre-wrap
            break-words text-xs
            leading-6
            text-[var(--dl-text-secondary)]
          "
        >
          {node.description ||
            "No detailed description was provided."}
        </p>
      </div>

      {/* Responsibilities */}

      {node.responsibilities.length > 0 && (
        <div
          className="
            border-b border-[var(--dl-border)]
            p-4
          "
        >
          <p className="dl-section-label mb-4">
            Responsibilities
          </p>

          <div className="space-y-3">
            {node.responsibilities.map(
              (item, index) => (
                <div
                  key={index}
                  className="flex items-start gap-2"
                >
                  <CheckCircle2
                    size={14}
                    className="
                      mt-0.5 shrink-0
                      text-[var(--dl-accent)]
                    "
                  />

                  <p
                    className="
                      break-words text-xs
                      leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {item}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Technologies */}

      {node.technologies.length > 0 && (
        <div
          className="
            border-b border-[var(--dl-border)]
            p-4
          "
        >
          <p className="dl-section-label mb-4">
            Technologies
          </p>

          <div className="flex flex-wrap gap-2">
            {node.technologies.map(
              (technology, index) => (
                <span
                  key={index}
                  className="
                    rounded-md border
                    border-[var(--dl-border)]
                    px-2.5 py-1.5
                    text-[11px]
                    text-[var(--dl-info)]
                  "
                >
                  {technology}
                </span>
              )
            )}
          </div>
        </div>
      )}

      {/* Source Files */}

      {node.files.length > 0 && (
        <div
          className="
            border-b border-[var(--dl-border)]
            p-4
          "
        >
          <p className="dl-section-label mb-4">
            Related source files
          </p>

          <div className="space-y-2">
            {node.files.map((file, index) => (
              <SourceFile
                key={index}
                path={file}
                onOpenFile={onOpenFile}
              />
            ))}
          </div>
        </div>
      )}

      {/* Node Relationships */}

      <div className="p-4">
        <p className="dl-section-label mb-4">
          Relationships
        </p>

        {relatedConnections.length ? (
          <div className="space-y-3">
            {relatedConnections.map(
              (connection, index) => {
                const outgoing =
                  connection.source === node.id;

                const relatedId = outgoing
                  ? connection.target
                  : connection.source;

                const relatedNode = nodes.find(
                  (item) => item.id === relatedId
                );

                return (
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
                        text-[10px]
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {outgoing
                        ? "Outgoing connection"
                        : "Incoming connection"}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        onSelect(relatedId)
                      }
                      className="
                        mt-2 flex w-full
                        items-center
                        justify-between gap-2
                        text-left text-xs
                        text-[var(--dl-info)]
                      "
                    >
                      <span className="break-words">
                        {relatedNode?.title ||
                          relatedId}
                      </span>

                      <ArrowRight
                        size={13}
                        className="shrink-0"
                      />
                    </button>

                    <p
                      className="
                        mt-2 text-[10px]
                        text-[var(--dl-accent)]
                      "
                    >
                      {connection.label ||
                        connection.type}
                    </p>

                    {connection.description && (
                      <p
                        className="
                          mt-2 break-words
                          text-[11px]
                          leading-relaxed
                          text-[var(--dl-text-secondary)]
                        "
                      >
                        {connection.description}
                      </p>
                    )}

                    {connection.evidence && (
                      <p
                        className="
                          mt-3 break-all
                          font-mono text-[10px]
                          text-[var(--dl-text-muted)]
                        "
                      >
                        Evidence:{" "}
                        {connection.evidence}
                      </p>
                    )}
                  </article>
                );
              }
            )}
          </div>
        ) : (
          <p className="dl-muted text-xs">
            No relationships were documented
            for this node.
          </p>
        )}
      </div>
    </aside>
  );
}

/* ========================================
   Technology Stack
   ======================================== */

function TechnologyStack({ technologies }) {
  const grouped = useMemo(() => {
    const groups = new Map();

    technologies.forEach((technology) => {
      const category = technology.category;

      if (!groups.has(category)) {
        groups.set(category, []);
      }

      groups.get(category).push(technology);
    });

    return [...groups.entries()];
  }, [technologies]);

  if (!technologies.length) {
    return (
      <EmptySection
        icon={Layers}
        title="Technology stack unavailable"
        description="
          No technologies have been documented
          in this architecture report.
        "
      />
    );
  }

  return (
    <section className="space-y-7 p-5">
      <SectionHeading
        icon={Layers}
        title="Technology stack"
        description="
          Technologies, frameworks and tools
          identified by repository analysis.
        "
      />

      {grouped.map(([category, items]) => (
        <div key={category}>
          <div className="mb-3 flex items-center gap-2">
            <h4 className="text-xs font-semibold">
              {category}
            </h4>

            <span
              className="
                text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              ({items.length})
            </span>
          </div>

          <div
            className="
              grid gap-3
              md:grid-cols-2
              xl:grid-cols-3
            "
          >
            {items.map((technology, index) => (
              <article
                key={index}
                className="
                  rounded-md border
                  border-[var(--dl-border)]
                  bg-[var(--dl-bg)] p-4
                "
              >
                <div
                  className="
                    flex items-start
                    justify-between gap-3
                  "
                >
                  <div className="flex items-center gap-2">
                    <Package
                      size={18}
                      className="
                        shrink-0
                        text-[var(--dl-accent)]
                      "
                    />

                    <h5
                      className="
                        break-all
                        text-sm font-medium
                      "
                    >
                      {technology.name}
                    </h5>
                  </div>

                  {technology.version && (
                    <span
                      className="
                        max-w-[120px] break-all
                        font-mono text-[10px]
                        text-[var(--dl-info)]
                      "
                    >
                      {technology.version}
                    </span>
                  )}
                </div>

                {technology.purpose && (
                  <p
                    className="
                      mt-4 break-words
                      text-xs leading-6
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {technology.purpose}
                  </p>
                )}

                {technology.evidence && (
                  <div
                    className="
                      mt-4 border-t
                      border-[var(--dl-border)]
                      pt-3
                    "
                  >
                    <p className="dl-section-label">
                      Source evidence
                    </p>

                    <p
                      className="
                        mt-2 break-all
                        font-mono text-[10px]
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {technology.evidence}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/* ========================================
   Application Modules
   ======================================== */

function ModuleExplorer({
  modules,
  onOpenFile,
}) {
  const [search, setSearch] = useState("");

  const [expanded, setExpanded] =
    useState(new Set());

  const filteredModules = useMemo(() => {
    const query = search.trim().toLowerCase();

    return modules.filter((module) =>
      [
        module.name,
        module.path,
        module.description,
        ...module.files,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [modules, search]);

  function toggleModule(id) {
    setExpanded((previous) => {
      const next = new Set(previous);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  if (!modules.length) {
    return (
      <EmptySection
        icon={FolderTree}
        title="No documented modules"
        description="
          Module responsibilities and source
          relationships are not available
          in this report.
        "
      />
    );
  }

  return (
    <section className="p-5">
      <SectionHeading
        icon={FolderTree}
        title="Application modules"
        description="
          Understand how the repository
          separates responsibilities.
        "
      />

      <div className="relative mb-5 max-w-md">
        <Search
          size={15}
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
          placeholder="Search application modules..."
          aria-label="Search application modules"
          className="field w-full pl-9"
        />
      </div>

      <div className="space-y-3">
        {filteredModules.map((module, index) => {
          const key = `${module.id}-${index}`;

          const isExpanded = expanded.has(key);

          return (
            <article
              key={key}
              className="
                overflow-hidden rounded-md
                border border-[var(--dl-border)]
                bg-[var(--dl-bg)]
              "
            >
              <button
                type="button"
                onClick={() => toggleModule(key)}
                aria-expanded={isExpanded}
                className="
                  flex w-full items-center
                  gap-3 p-4 text-left
                  hover:bg-[var(--dl-surface-hover)]
                "
              >
                <Box
                  size={20}
                  className="
                    shrink-0
                    text-[var(--dl-accent)]
                  "
                />

                <div className="min-w-0 flex-1">
                  <h4
                    className="
                      break-words
                      text-sm font-medium
                    "
                  >
                    {module.name}
                  </h4>

                  {module.path && (
                    <p
                      className="
                        mt-2 break-all
                        font-mono text-[11px]
                        text-[var(--dl-text-muted)]
                      "
                    >
                      {module.path}
                    </p>
                  )}
                </div>

                <span
                  className="
                    hidden text-[10px]
                    text-[var(--dl-text-muted)]
                    sm:block
                  "
                >
                  {module.files.length} files
                </span>

                <ChevronRight
                  size={17}
                  className={`
                    shrink-0 transition-transform
                    ${isExpanded ? "rotate-90" : ""}
                  `}
                />
              </button>

              {isExpanded && (
                <div
                  className="
                    space-y-5 border-t
                    border-[var(--dl-border)]
                    p-4
                  "
                >
                  {module.description && (
                    <p
                      className="
                        whitespace-pre-wrap
                        break-words text-xs
                        leading-6
                        text-[var(--dl-text-secondary)]
                      "
                    >
                      {module.description}
                    </p>
                  )}

                  {module.responsibilities.length > 0 && (
                    <div>
                      <p className="dl-section-label mb-3">
                        Responsibilities
                      </p>

                      <ul className="space-y-2">
                        {module.responsibilities.map(
                          (item, itemIndex) => (
                            <li
                              key={itemIndex}
                              className="
                                flex items-start gap-2
                                text-xs leading-relaxed
                                text-[var(--dl-text-secondary)]
                              "
                            >
                              <CheckCircle2
                                size={13}
                                className="
                                  mt-0.5 shrink-0
                                  text-[var(--dl-accent)]
                                "
                              />

                              {item}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}

                  {module.dependencies.length > 0 && (
                    <div>
                      <p className="dl-section-label mb-3">
                        Module dependencies
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {module.dependencies.map(
                          (dependency, dependencyIndex) => (
                            <span
                              key={dependencyIndex}
                              className="
                                break-all rounded-md
                                border
                                border-[var(--dl-border)]
                                px-3 py-2
                                font-mono text-[10px]
                                text-[var(--dl-syntax)]
                              "
                            >
                              {dependency}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {module.files.length > 0 && (
                    <div>
                      <p className="dl-section-label mb-3">
                        Source files
                      </p>

                      <div
                        className="
                          grid gap-2
                          md:grid-cols-2
                        "
                      >
                        {module.files.map(
                          (file, fileIndex) => (
                            <SourceFile
                              key={fileIndex}
                              path={file}
                              onOpenFile={onOpenFile}
                            />
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {!filteredModules.length && (
        <EmptySection
          icon={Search}
          title="No matching modules"
          description="Try a different search term."
        />
      )}
    </section>
  );
}

/* ========================================
   Dependency Explorer
   ======================================== */

function DependencyExplorer({ dependencies }) {
  const [search, setSearch] = useState("");

  const [selectedType, setSelectedType] =
    useState("all");

  const types = useMemo(
    () => [
      ...new Set(
        dependencies.map(
          (dependency) => dependency.type
        )
      ),
    ],
    [dependencies]
  );

  const filteredDependencies = useMemo(() => {
    const query = search.trim().toLowerCase();

    return dependencies.filter((dependency) => {
      const matchesType =
        selectedType === "all" ||
        dependency.type === selectedType;

      const matchesSearch = [
        dependency.name,
        dependency.version,
        dependency.purpose,
        dependency.source,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);

      return matchesType && matchesSearch;
    });
  }, [dependencies, search, selectedType]);

  if (!dependencies.length) {
    return (
      <EmptySection
        icon={Package}
        title="Dependency information unavailable"
        description="
          Dependency manifests must be inspected
          by the backend analysis service.
        "
      />
    );
  }

  return (
    <section className="p-5">
      <SectionHeading
        icon={GitBranch}
        title="Repository dependencies"
        description="
          Inspect documented libraries,
          packages and their reported purpose.
        "
      />

      <div
        className="
          mb-5 flex flex-wrap
          items-center gap-3
        "
      >
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={15}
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
            placeholder="Search dependencies..."
            aria-label="Search dependencies"
            className="field w-full pl-9"
          />
        </div>

        <select
          value={selectedType}
          onChange={(event) =>
            setSelectedType(event.target.value)
          }
          aria-label="Filter dependency type"
          className="field min-w-[150px]"
        >
          <option value="all">
            All dependency types
          </option>

          {types.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div
        className="
          overflow-x-auto rounded-md
          border border-[var(--dl-border)]
        "
      >
        <table className="dl-table w-full">
          <thead>
            <tr>
              <th>Package</th>
              <th>Version</th>
              <th>Type</th>
              <th>Purpose</th>
              <th>Source</th>
            </tr>
          </thead>

          <tbody>
            {filteredDependencies.map(
              (dependency, index) => (
                <tr key={index}>
                  <td>
                    <div
                      className="
                        flex min-w-[130px]
                        items-center gap-2
                      "
                    >
                      <Package
                        size={14}
                        className="
                          shrink-0
                          text-[var(--dl-accent)]
                        "
                      />

                      <span
                        className="
                          break-all font-mono
                          text-xs
                        "
                      >
                        {dependency.name}
                      </span>
                    </div>
                  </td>

                  <td
                    className="
                      whitespace-nowrap
                      font-mono text-[11px]
                      text-[var(--dl-info)]
                    "
                  >
                    {dependency.version ||
                      "Unavailable"}
                  </td>

                  <td className="text-xs">
                    {dependency.type}
                  </td>

                  <td
                    className="
                      min-w-[180px]
                      text-xs leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {dependency.purpose ||
                      "Not documented"}
                  </td>

                  <td
                    className="
                      min-w-[120px]
                      break-all font-mono
                      text-[10px]
                      text-[var(--dl-text-muted)]
                    "
                  >
                    {dependency.source ||
                      "Unavailable"}
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>

        {!filteredDependencies.length && (
          <p
            className="
              py-10 text-center text-xs
              text-[var(--dl-text-muted)]
            "
          >
            No matching dependencies.
          </p>
        )}
      </div>

      <p
        className="
          mt-4 text-[11px]
          text-[var(--dl-text-muted)]
        "
      >
        Showing {filteredDependencies.length} of{" "}
        {dependencies.length} documented dependencies.
        Versions may be declared version ranges,
        not installed versions.
      </p>
    </section>
  );
}

/* ========================================
   Database Architecture
   ======================================== */

function DatabaseArchitecture({
  database,
  onOpenFile,
}) {
  if (
    !database.engine &&
    !database.description &&
    !database.entities.length &&
    !database.relationships.length
  ) {
    return (
      <EmptySection
        icon={Database}
        title="Database architecture unavailable"
        description="
          No database models or schema
          information were documented.
          This does not necessarily mean
          the repository has no database.
        "
      />
    );
  }

  return (
    <section className="space-y-6 p-5">
      <SectionHeading
        icon={Database}
        title="Database architecture"
        description="
          Documented data models, fields
          and relationships.
        "
      />

      <div
        className="
          rounded-md border
          border-[var(--dl-border)]
          bg-[var(--dl-bg)] p-5
        "
      >
        <div className="flex items-center gap-3">
          <Database
            size={25}
            className="text-[var(--dl-success)]"
          />

          <div>
            <p className="dl-section-label">
              Database engine
            </p>

            <h4 className="mt-2 text-lg font-semibold">
              {database.engine || "Not identified"}
            </h4>
          </div>
        </div>

        {database.description && (
          <p
            className="
              mt-4 whitespace-pre-wrap
              text-xs leading-6
              text-[var(--dl-text-secondary)]
            "
          >
            {database.description}
          </p>
        )}
      </div>

      {/* Entities and Models */}

      <div>
        <h4 className="mb-4 text-sm font-semibold">
          Documented entities and models
        </h4>

        <div className="grid gap-4 xl:grid-cols-2">
          {database.entities.map((entity, index) => (
            <article
              key={`${entity.id}-${index}`}
              className="
                overflow-hidden rounded-md
                border border-[var(--dl-border)]
                bg-[var(--dl-bg)]
              "
            >
              <div
                className="
                  border-b border-[var(--dl-border)]
                  bg-[var(--dl-surface-secondary)]
                  p-4
                "
              >
                <div className="flex items-center gap-2">
                  <Database
                    size={17}
                    className="text-[var(--dl-success)]"
                  />

                  <h5
                    className="
                      break-all
                      font-mono text-sm font-semibold
                    "
                  >
                    {entity.name}
                  </h5>
                </div>

                {entity.description && (
                  <p
                    className="
                      mt-3 text-xs leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {entity.description}
                  </p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="dl-table w-full">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Data type</th>
                      <th>Required</th>
                    </tr>
                  </thead>

                  <tbody>
                    {entity.fields.map(
                      (field, fieldIndex) => (
                        <tr
                          key={fieldIndex}
                          title={field.description}
                        >
                          <td
                            className="
                              break-all font-mono
                              text-[11px]
                            "
                          >
                            {field.name}
                          </td>

                          <td
                            className="
                              font-mono text-[11px]
                              text-[var(--dl-syntax)]
                            "
                          >
                            {field.type}
                          </td>

                          <td className="text-[11px]">
                            {field.required === null
                              ? "Unknown"
                              : field.required
                                ? "Yes"
                                : "No"}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              {!entity.fields.length && (
                <p className="dl-muted p-4 text-xs">
                  No fields documented.
                </p>
              )}

              {entity.source && (
                <div className="p-3">
                  <SourceFile
                    path={entity.source}
                    onOpenFile={onOpenFile}
                  />
                </div>
              )}
            </article>
          ))}
        </div>

        {!database.entities.length && (
          <p className="dl-muted text-xs">
            No entity definitions were provided.
          </p>
        )}
      </div>

      {/* Entity Relationships */}

      <div>
        <h4 className="mb-4 text-sm font-semibold">
          Entity relationships
        </h4>

        <div className="space-y-3">
          {database.relationships.map(
            (relationship, index) => (
              <article
                key={index}
                className="
                  rounded-md border
                  border-[var(--dl-border)]
                  bg-[var(--dl-bg)] p-4
                "
              >
                <div
                  className="
                    flex flex-wrap
                    items-center gap-3
                  "
                >
                  <span
                    className="
                      break-all font-mono text-xs
                      text-[var(--dl-success)]
                    "
                  >
                    {relationship.source}
                  </span>

                  <ArrowRight
                    size={16}
                    className="text-[var(--dl-text-muted)]"
                  />

                  <span
                    className="
                      break-all font-mono text-xs
                      text-[var(--dl-info)]
                    "
                  >
                    {relationship.target}
                  </span>

                  {relationship.type && (
                    <span
                      className="
                        rounded-sm border
                        border-[var(--dl-border)]
                        px-2 py-1 text-[10px]
                        text-[var(--dl-syntax)]
                      "
                    >
                      {relationship.type}
                    </span>
                  )}
                </div>

                {relationship.description && (
                  <p
                    className="
                      mt-3 text-xs leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {relationship.description}
                  </p>
                )}
              </article>
            )
          )}
        </div>

        {!database.relationships.length && (
          <p className="dl-muted text-xs">
            No relationships were documented.
          </p>
        )}
      </div>
    </section>
  );
}

/* ========================================
   Architecture Engineering Insights
   ======================================== */

function InsightSection({
  title,
  items,
  icon: Icon,
  color,
}) {
  if (!items.length) return null;

  return (
    <section
      className="
        rounded-md border
        border-[var(--dl-border)]
        bg-[var(--dl-bg)] p-4
      "
    >
      <div className="mb-4 flex items-center gap-2">
        <Icon size={17} style={{ color }} />

        <h4 className="text-xs font-semibold">
          {title}
        </h4>
      </div>

      <div className="space-y-4">
        {items.map((item, index) => (
          <div
            key={index}
            className="flex items-start gap-2"
          >
            <span
              className="
                mt-1.5 h-1.5 w-1.5
                shrink-0 rounded-full
              "
              style={{
                backgroundColor: color,
              }}
            />

            <p
              className="
                break-words text-xs
                leading-relaxed
                text-[var(--dl-text-secondary)]
              "
            >
              {item}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ArchitectureInsights({ architecture }) {
  const hasInsights =
    architecture.strengths.length ||
    architecture.concerns.length ||
    architecture.recommendations.length;

  if (!hasInsights) return null;

  return (
    <section
      className="
        border-t border-[var(--dl-border)]
        p-5
      "
    >
      <SectionHeading
        icon={Code2}
        title="Architecture engineering insights"
        description="
          Reported strengths, design concerns
          and suggested improvements.
        "
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <InsightSection
          title="Architecture strengths"
          items={architecture.strengths}
          icon={CheckCircle2}
          color="var(--dl-success)"
        />

        <InsightSection
          title="Design concerns"
          items={architecture.concerns}
          icon={AlertTriangle}
          color="var(--dl-warning)"
        />

        <InsightSection
          title="Recommended improvements"
          items={architecture.recommendations}
          icon={Workflow}
          color="var(--dl-info)"
        />
      </div>
    </section>
  );
}

/* ========================================
   Main Architecture Page

   Props:

   architecture:
     Architecture analysis object

   loading:
     External loading state

   error:
     External error message

   onGenerate:
     Optional async callback

   onOpenFile:
     Optional source navigation callback
   ======================================== */

export default function ArchitecturePage({
  architecture,
  loading = false,
  error = "",
  onGenerate,
  onOpenFile,
}) {
  const data = useMemo(
    () => normalizeArchitecture(architecture),
    [architecture]
  );

  const [activeTab, setActiveTab] =
    useState("blueprint");

  const [selectedId, setSelectedId] =
    useState("");

  const [generating, setGenerating] =
    useState(false);

  const [generationError, setGenerationError] =
    useState("");

  const busy = loading || generating;

  useEffect(() => {
    setSelectedId((previous) => {
      if (
        data?.nodes.some(
          (node) => node.id === previous
        )
      ) {
        return previous;
      }

      return data?.nodes[0]?.id || "";
    });
  }, [data]);

  const selectedNode =
    data?.nodes.find(
      (node) => node.id === selectedId
    ) ||
    data?.nodes[0] ||
    null;

  async function generateArchitecture() {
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
          "Unable to generate architecture analysis."
      );
    } finally {
      setGenerating(false);
    }
  }

  /* Initial Empty State */

  if (!data) {
    return (
      <section
        className="
          dl-panel flex min-h-[420px]
          flex-col items-center
          justify-center p-8
          text-center
        "
      >
        {busy ? (
          <Loader2
            size={40}
            className="
              animate-spin
              text-[var(--dl-accent)]
            "
          />
        ) : error || generationError ? (
          <AlertTriangle
            size={40}
            className="text-[var(--dl-error)]"
          />
        ) : (
          <Network
            size={45}
            strokeWidth={1.4}
            className="text-[var(--dl-text-muted)]"
          />
        )}

        <h2 className="mt-5 text-lg font-semibold">
          {busy
            ? "Generating repository blueprint"
            : "Repository blueprint unavailable"}
        </h2>

        <p
          className="
            mt-3 max-w-md text-sm
            leading-relaxed
            text-[var(--dl-text-muted)]
          "
        >
          {busy
            ? "Inspecting source structure and module relationships."
            : generationError ||
              error ||
              "Architecture analysis has not been generated for this repository."}
        </p>

        {!busy &&
          typeof onGenerate === "function" && (
            <button
              type="button"
              onClick={generateArchitecture}
              className="
                dl-button dl-button-primary
                mt-6
              "
            >
              <Network size={16} />

              Generate repository blueprint
            </button>
          )}
      </section>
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
          <Network
            size={22}
            className="text-[var(--dl-accent)]"
          />

          <div>
            <h2 className="text-sm font-semibold">
              Architecture intelligence
            </h2>

            <p
              className="
                mt-1 text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              System design and repository structure
            </p>
          </div>
        </div>

        {typeof onGenerate === "function" && (
          <button
            type="button"
            onClick={generateArchitecture}
            disabled={busy}
            className="
              dl-button dl-button-secondary
              text-[11px]
            "
          >
            {busy ? (
              <Loader2
                size={15}
                className="animate-spin"
              />
            ) : (
              <RefreshCw size={15} />
            )}

            {busy
              ? "Generating..."
              : "Regenerate blueprint"}
          </button>
        )}
      </header>

      {/* Error Message */}

      {(error || generationError) && (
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
                shrink-0
                text-[var(--dl-error)]
              "
            />

            <p
              className="
                text-xs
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

      {/* Overview */}

      <ArchitectureOverview
        architecture={data}
      />

      {/* Architecture Tabs */}

      <nav
        aria-label="Architecture sections"
        className="
          flex overflow-x-auto
          border-b border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-3
        "
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;

          const active = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={active}
              className={`
                flex shrink-0 items-center
                gap-2 whitespace-nowrap
                border-b-2 px-4 py-4
                text-xs transition-colors
                ${
                  active
                    ? "border-[var(--dl-accent)] text-[var(--dl-accent)]"
                    : "border-transparent text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
                }
              `}
            >
              <Icon size={15} />

              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}

      <div className="min-h-[400px]">
        {activeTab === "blueprint" && (
          <div
            className="
              grid grid-cols-1
              xl:grid-cols-[minmax(0,1fr)_300px]
            "
          >
            <ArchitectureGraph
              nodes={data.nodes}
              connections={data.connections}
              selectedId={selectedNode?.id}
              onSelect={setSelectedId}
            />

            <NodeInspector
              node={selectedNode}
              nodes={data.nodes}
              connections={data.connections}
              onSelect={setSelectedId}
              onOpenFile={onOpenFile}
            />
          </div>
        )}

        {activeTab === "stack" && (
          <TechnologyStack
            technologies={data.technologies}
          />
        )}

        {activeTab === "modules" && (
          <ModuleExplorer
            modules={data.modules}
            onOpenFile={onOpenFile}
          />
        )}

        {activeTab === "dependencies" && (
          <DependencyExplorer
            dependencies={data.dependencies}
          />
        )}

        {activeTab === "database" && (
          <DatabaseArchitecture
            database={data.database}
            onOpenFile={onOpenFile}
          />
        )}
      </div>

      {/* Engineering Insights */}

      <ArchitectureInsights
        architecture={data}
      />

      {/* Analysis Limitations */}

      <div
        className="
          border-t border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          p-4
        "
      >
        <div className="flex items-start gap-3">
          <Info
            size={17}
            className="
              mt-0.5 shrink-0
              text-[var(--dl-info)]
            "
          />

          <div className="min-w-0">
            <p className="text-xs font-medium">
              Architecture analysis limitations
            </p>

            <p
              className="
                mt-2 text-[11px]
                leading-relaxed
                text-[var(--dl-text-muted)]
              "
            >
              This blueprint represents documented
              source-derived architecture. It is
              not a verified live infrastructure
              or deployment topology.
              Missing relationships do not prove
              that components are independent.
            </p>

            {data.limitations.map(
              (limitation, index) => (
                <p
                  key={index}
                  className="
                    mt-2 text-[11px]
                    leading-relaxed
                    text-[var(--dl-text-muted)]
                  "
                >
                  • {limitation}
                </p>
              )
            )}
          </div>
        </div>
      </div>

      {/* Workspace Footer */}

      <footer
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-t border-[var(--dl-border)]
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

          DevLens Architecture Intelligence
        </span>

        <span>
          Repository blueprint · Static analysis
        </span>
      </footer>
    </section>
  );
}
