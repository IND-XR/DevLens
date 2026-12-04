
import React from "react";
import { Link } from "react-router-dom";

import {
  ArrowRight,
  ArrowUpRight,
  Github,
  GitBranch,
  GitCommit,
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  Code2,
  Workflow,
  ScanSearch,
  FileText,
  Layers,
  Terminal,
  CircleCheck,
  CircleHelp,
  Search,
  Braces,
  LockKeyhole,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import Logo from "../components/branding/Logo";

/* ========================================
   Features Configuration
   ======================================== */

const features = [
  {
    number: "01",
    icon: ScanSearch,
    title: "Repository Analysis",
    description:
      "Inspect repository structure and source files to identify potential engineering problems.",
    color: "var(--dl-accent)",
  },
  {
    number: "02",
    icon: ShieldCheck,
    title: "Security Inspection",
    description:
      "Discover potential security vulnerabilities, unsafe coding practices and areas requiring review.",
    color: "var(--dl-error)",
  },
  {
    number: "03",
    icon: Code2,
    title: "Code Quality",
    description:
      "Understand code quality, readability and maintainability through AI-assisted analysis.",
    color: "var(--dl-info)",
  },
  {
    number: "04",
    icon: Workflow,
    title: "Execution Flow",
    description:
      "Explore how functions, modules and application components interact during execution.",
    color: "var(--dl-syntax)",
    planned: true,
  },
  {
    number: "05",
    icon: Layers,
    title: "Architecture Explorer",
    description:
      "Visualize application layers, dependencies and relationships between source files.",
    color: "var(--dl-warning)",
    planned: true,
  },
  {
    number: "06",
    icon: FileText,
    title: "Technical Reports",
    description:
      "Review identified issues, source evidence and actionable improvement recommendations.",
    color: "var(--dl-accent)",
  },
];

/* ========================================
   Working Process
   ======================================== */

const workflow = [
  {
    number: "01",
    icon: Github,
    title: "Connect repository",
    description:
      "Provide a supported GitHub repository URL to begin the analysis.",
  },
  {
    number: "02",
    icon: FolderOpen,
    title: "Inspect source files",
    description:
      "DevLens retrieves eligible source files and examines their implementation.",
  },
  {
    number: "03",
    icon: Braces,
    title: "Analyze implementation",
    description:
      "AI-assisted analysis identifies potential issues and improvement opportunities.",
  },
  {
    number: "04",
    icon: FileText,
    title: "Review findings",
    description:
      "Explore the analysis report, review source evidence and prioritize improvements.",
  },
];

/* ========================================
   Section Heading
   ======================================== */

function SectionHeading({
  label,
  title,
  description,
}) {
  return (
    <div className="max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        <span
          className="
            h-px w-8
            bg-[var(--dl-accent)]
          "
        />

        <span
          className="
            dl-section-label
            text-[var(--dl-accent)]
          "
        >
          {label}
        </span>
      </div>

      <h2
        className="
          dl-heading
          text-3xl
          md:text-4xl
        "
      >
        {title}
      </h2>

      <p
        className="
          dl-description
          mt-4 text-sm
          md:text-base
        "
      >
        {description}
      </p>
    </div>
  );
}

/* ========================================
   Repository Tree Preview
   ======================================== */

function TreeItem({
  icon: Icon,
  name,
  depth = 0,
  active = false,
  expanded = false,
  directory = false,
  color,
}) {
  return (
    <div
      style={{
        paddingLeft: 10 + depth * 13,
      }}
      className={`
        flex h-8 items-center gap-2
        rounded-sm pr-2 text-[11px]
        ${
          active
            ? "bg-[var(--dl-info-bg)] text-[var(--dl-info)]"
            : "text-[var(--dl-text-secondary)]"
        }
      `}
    >
      {directory ? (
        expanded ? (
          <ChevronDown
            size={12}
            className="shrink-0"
          />
        ) : (
          <ChevronRight
            size={12}
            className="shrink-0"
          />
        )
      ) : (
        <span className="w-3 shrink-0" />
      )}

      <Icon
        size={14}
        className="shrink-0"
        style={{ color }}
      />

      <span className="truncate">
        {name}
      </span>

      {active && (
        <span
          className="
            ml-auto h-1.5 w-1.5
            shrink-0 rounded-full
            bg-[var(--dl-warning)]
          "
        />
      )}
    </div>
  );
}

/* ========================================
   Code Line Preview
   ======================================== */

function CodeLine({
  number,
  children,
  warning = false,
}) {
  return (
    <div
      className={`
        flex min-h-[27px]
        items-center whitespace-pre
        ${
          warning
            ? "border-l-2 border-[var(--dl-warning)] bg-[var(--dl-warning-bg)]"
            : "border-l-2 border-transparent"
        }
      `}
    >
      <span
        className="
          w-10 shrink-0 select-none
          pr-3 text-right
          text-[var(--dl-text-muted)]
        "
      >
        {number}
      </span>

      <span className="pr-5">
        {children}
      </span>
    </div>
  );
}

/* ========================================
   Developer Workspace Preview

   This is a static demonstration.
   It is not an actual repository scan.
   ======================================== */

function WorkspacePreview() {
  return (
    <div
      className="
        overflow-hidden rounded-lg
        border border-[var(--dl-border)]
        bg-[var(--dl-surface)]
      "
    >
      {/* Window Header */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-b border-[var(--dl-border)]
          px-4 py-3
        "
      >
        <div className="flex items-center gap-3">
          <Logo size="xs" iconOnly />

          <span
            className="
              text-xs font-medium
              text-[var(--dl-text)]
            "
          >
            Repository workspace
          </span>
        </div>

        <span className="dl-status dl-status-neutral">
          Illustrative preview
        </span>
      </div>

      {/* Repository Information */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-b border-[var(--dl-border)]
          bg-[var(--dl-surface-secondary)]
          px-4 py-3
        "
      >
        <div className="flex items-center gap-2">
          <Github size={15} />

          <span
            className="
              dl-mono text-[11px]
              text-[var(--dl-text-secondary)]
            "
          >
            example / node-api
          </span>
        </div>

        <div
          className="
            flex items-center gap-4
            text-[11px]
            text-[var(--dl-text-muted)]
          "
        >
          <span className="flex items-center gap-1.5">
            <GitBranch size={13} />
            main
          </span>

          <span className="flex items-center gap-1.5">
            <GitCommit size={13} />
            a7c2e91
          </span>
        </div>
      </div>

      {/* Workspace Body */}

      <div
        className="
          grid min-h-[340px]
          grid-cols-1
          md:grid-cols-[170px_minmax(0,1fr)]
          xl:grid-cols-[170px_minmax(0,1fr)_235px]
        "
      >
        {/* File Explorer */}

        <aside
          className="
            hidden border-r
            border-[var(--dl-border)]
            bg-[var(--dl-surface-secondary)]
            md:block
          "
        >
          <div
            className="
              flex h-11 items-center
              justify-between px-3
              text-[10px] font-semibold
              uppercase tracking-wider
              text-[var(--dl-text-muted)]
            "
          >
            Explorer
            <Search size={13} />
          </div>

          <div className="px-2">
            <TreeItem
              icon={FolderOpen}
              name="src"
              directory
              expanded
              color="var(--dl-info)"
            />

            <TreeItem
              icon={FolderOpen}
              name="routes"
              depth={1}
              directory
              expanded
              color="var(--dl-info)"
            />

            <TreeItem
              icon={FileCode2}
              name="auth.js"
              depth={2}
              active
              color="var(--dl-warning)"
            />

            <TreeItem
              icon={FileCode2}
              name="users.js"
              depth={2}
              color="var(--dl-warning)"
            />

            <TreeItem
              icon={Folder}
              name="middleware"
              depth={1}
              directory
              color="var(--dl-info)"
            />

            <TreeItem
              icon={Folder}
              name="models"
              depth={1}
              directory
              color="var(--dl-info)"
            />

            <TreeItem
              icon={FileCode2}
              name="server.js"
              depth={1}
              color="var(--dl-warning)"
            />

            <TreeItem
              icon={FileJson}
              name="package.json"
              color="var(--dl-accent)"
            />

            <TreeItem
              icon={FileText}
              name="README.md"
              color="var(--dl-text-muted)"
            />
          </div>
        </aside>

        {/* Code Editor */}

        <div
          className="
            min-w-0
            bg-[var(--dl-editor-bg)]
          "
        >
          <div
            className="
              flex h-11 items-center
              border-b border-[var(--dl-border)]
              bg-[var(--dl-surface-secondary)]
            "
          >
            <div
              className="
                flex h-full items-center gap-2
                border-r border-t-2
                border-r-[var(--dl-border)]
                border-t-[var(--dl-accent)]
                bg-[var(--dl-editor-bg)]
                px-4 text-xs
              "
            >
              <FileCode2
                size={14}
                className="text-[var(--dl-warning)]"
              />

              auth.js
            </div>
          </div>

          <div
            className="
              flex items-center gap-2
              px-4 py-3 text-[10px]
              text-[var(--dl-text-muted)]
            "
          >
            src
            <ChevronRight size={11} />
            routes
            <ChevronRight size={11} />
            auth.js
          </div>

          <div
            className="
              overflow-x-auto pb-5
              font-mono text-[11px]
              leading-relaxed
            "
          >
            <CodeLine number={1}>
              <span className="dl-code-keyword">
                async function
              </span>

              {" "}

              <span className="dl-code-function">
                login
              </span>

              {"(req, res) {"}
            </CodeLine>

            <CodeLine number={2}>
              {"  "}
              <span className="dl-code-keyword">
                const
              </span>
              {" { email, password }"}
            </CodeLine>

            <CodeLine number={3}>
              {"    = req.body;"}
            </CodeLine>

            <CodeLine number={4}>
              {" "}
            </CodeLine>

            <CodeLine number={5}>
              {"  "}
              <span className="dl-code-keyword">
                const
              </span>
              {" user = "}
              <span className="dl-code-keyword">
                await
              </span>
            </CodeLine>

            <CodeLine number={6}>
              {"    User."}

              <span className="dl-code-function">
                findOne
              </span>

              {"({ email });"}
            </CodeLine>

            <CodeLine number={7}>
              {" "}
            </CodeLine>

            <CodeLine number={8} warning>
              {"  "}
              <span className="dl-code-keyword">
                if
              </span>
              {" (!user) {"}
            </CodeLine>

            <CodeLine number={9} warning>
              {"    "}
              <span className="dl-code-keyword">
                return
              </span>
              {" res.status(404)"}
            </CodeLine>

            <CodeLine number={10} warning>
              {"      .json({ error: "}

              <span className="dl-code-string">
                "User not found"
              </span>

              {" });"}
            </CodeLine>

            <CodeLine number={11}>
              {"  }"}
            </CodeLine>

            <CodeLine number={12}>
              {" "}
            </CodeLine>

            <CodeLine number={13}>
              {"  "}
              <span className="dl-code-comment">
                {"// Verify password next"}
              </span>
            </CodeLine>

            <CodeLine number={14}>
              {"}"}
            </CodeLine>
          </div>
        </div>

        {/* Inspection Panel */}

        <aside
          className="
            border-t border-[var(--dl-border)]
            bg-[var(--dl-surface-secondary)]
            md:col-span-2
            xl:col-span-1 xl:border-l
            xl:border-t-0
          "
        >
          <div
            className="
              flex h-11 items-center gap-2
              border-b border-[var(--dl-border)]
              px-4 text-xs font-medium
            "
          >
            <ScanSearch
              size={15}
              className="text-[var(--dl-accent)]"
            />

            Inspection
          </div>

          <div className="space-y-4 p-4">
            <div>
              <span className="dl-status dl-status-warning">
                <AlertTriangle size={12} />
                Potential issue
              </span>

              <h3
                className="
                  mt-3 text-xs
                  font-semibold
                "
              >
                Account enumeration
              </h3>

              <p
                className="
                  mt-2 text-[11px]
                  leading-relaxed
                  text-[var(--dl-text-secondary)]
                "
              >
                A distinct response for an
                unknown account may reveal
                whether an email is registered.
              </p>
            </div>

            <div
              className="
                border-t
                border-[var(--dl-border)]
                pt-3
              "
            >
              <p className="dl-section-label">
                Source location
              </p>

              <p
                className="
                  dl-mono mt-2 text-[11px]
                  text-[var(--dl-info)]
                "
              >
                auth.js : 8–10
              </p>
            </div>

            <div
              className="
                border-t
                border-[var(--dl-border)]
                pt-3
              "
            >
              <p className="dl-section-label">
                Recommendation
              </p>

              <p
                className="
                  mt-2 text-[11px]
                  leading-relaxed
                  text-[var(--dl-text-secondary)]
                "
              >
                Use a consistent response
                for invalid credentials and
                review authentication timing.
              </p>
            </div>

            <div
              className="
                flex items-center gap-2
                text-[10px]
                text-[var(--dl-text-muted)]
              "
            >
              <CircleHelp size={13} />
              Manual verification required
            </div>
          </div>
        </aside>
      </div>

      {/* Workspace Status Bar */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
          border-t border-[var(--dl-border)]
          px-4 py-2 text-[10px]
          text-[var(--dl-text-muted)]
        "
      >
        <span className="flex items-center gap-2">
          <GitBranch size={12} />
          main
        </span>

        <div className="flex items-center gap-4">
          <span>JavaScript</span>
          <span>UTF-8</span>
          <span>Ln 8, Col 3</span>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Hero Section
   ======================================== */

function HeroSection({ actionPath }) {
  return (
    <section
      className="
        mx-auto max-w-[1440px]
        px-5 pb-16 pt-16
        md:px-8 md:pb-24 md:pt-24
        lg:px-12
      "
    >
      <div
        className="
          grid items-center gap-12
          lg:grid-cols-[0.85fr_1.15fr]
        "
      >
        {/* Hero Content */}

        <div>
          <div
            className="
              mb-6 inline-flex items-center
              gap-2 rounded-md border
              border-[var(--dl-border)]
              px-3 py-1.5
            "
          >
            <Terminal
              size={14}
              className="text-[var(--dl-accent)]"
            />

            <span
              className="
                dl-mono text-[11px]
                text-[var(--dl-text-secondary)]
              "
            >
              Developer intelligence platform
            </span>
          </div>

          <h1
            className="
              dl-heading
              text-[42px] leading-[1.12]
              sm:text-5xl
              xl:text-[62px]
            "
          >
            Understand your code.

            <span
              className="
                mt-2 block
                text-[var(--dl-accent)]
              "
            >
              Engineer it better.
            </span>
          </h1>

          <p
            className="
              dl-description
              mt-6 max-w-lg
              text-base leading-relaxed
            "
          >
            DevLens helps developers inspect
            GitHub repositories, understand
            source code, discover potential
            issues and make informed
            engineering decisions.
          </p>

          <div
            className="
              mt-8 flex flex-wrap
              items-center gap-3
            "
          >
            <Link
              to={actionPath}
              className="
                dl-button dl-button-primary
                min-h-[46px] px-5
              "
            >
              <Github size={18} />
              Analyze repository
              <ArrowRight size={16} />
            </Link>

            <a
              href="#how-it-works"
              className="
                dl-button dl-button-secondary
                min-h-[46px] px-5
              "
            >
              How it works
              <ArrowUpRight size={15} />
            </a>
          </div>

          <div
            className="
              mt-8 flex flex-wrap
              items-center gap-x-5 gap-y-3
              text-xs
              text-[var(--dl-text-muted)]
            "
          >
            <span className="flex items-center gap-2">
              <Github size={14} />
              GitHub integration
            </span>

            <span className="flex items-center gap-2">
              <Code2 size={14} />
              Source-level findings
            </span>

            <span className="flex items-center gap-2">
              <LockKeyhole size={14} />
              Account-based access
            </span>
          </div>
        </div>

        {/* Hero Workspace */}

        <div className="min-w-0">
          <WorkspacePreview />

          <p
            className="
              mt-3 text-center
              text-[11px]
              text-[var(--dl-text-muted)]
            "
          >
            Concept preview of the planned
            source inspection workspace.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Technology Strip
   ======================================== */

function TechnologyStrip() {
  const technologies = [
    "GitHub API",
    "React",
    "Node.js",
    "Express",
    "MongoDB",
    "AI-assisted analysis",
  ];

  return (
    <section
      className="
        border-y border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
      "
    >
      <div
        className="
          mx-auto max-w-[1440px]
          px-5 py-6 md:px-8 lg:px-12
        "
      >
        <div
          className="
            flex flex-wrap items-center
            justify-center gap-x-8 gap-y-4
          "
        >
          <span className="dl-section-label">
            Built with
          </span>

          {technologies.map((technology) => (
            <span
              key={technology}
              className="
                dl-mono text-xs
                font-medium
                text-[var(--dl-text-secondary)]
              "
            >
              {technology}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Features Section
   ======================================== */

function FeaturesSection() {
  return (
    <section
      id="features"
      className="
        mx-auto max-w-[1440px]
        scroll-mt-24
        px-5 py-20
        md:px-8 md:py-24
        lg:px-12
      "
    >
      <SectionHeading
        label="Engineering capabilities"
        title="More than a repository summary."
        description="
          Understand the implementation,
          investigate potential problems and
          explore opportunities to improve
          your software.
        "
      />

      <div
        className="
          mt-10 grid overflow-hidden
          rounded-lg
          border border-[var(--dl-border)]
          bg-[var(--dl-border)]
          gap-px
          sm:grid-cols-2
          lg:grid-cols-3
        "
      >
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <article
              key={feature.number}
              className="
                group
                bg-[var(--dl-bg)]
                p-6 transition-colors
                hover:bg-[var(--dl-surface-secondary)]
                md:p-8
              "
            >
              <div
                className="
                  mb-8 flex items-center
                  justify-between
                "
              >
                <div
                  className="
                    flex h-11 w-11
                    items-center justify-center
                    rounded-md border
                    border-[var(--dl-border)]
                    bg-[var(--dl-surface)]
                  "
                  style={{
                    color: feature.color,
                  }}
                >
                  <Icon
                    size={21}
                    strokeWidth={1.7}
                  />
                </div>

                <span
                  className="
                    dl-mono text-xs
                    text-[var(--dl-text-muted)]
                  "
                >
                  {feature.number}
                </span>
              </div>

              <h3
                className="
                  text-base font-semibold
                  text-[var(--dl-text)]
                "
              >
                {feature.title}
              </h3>

              <p
                className="
                  mt-3 text-sm leading-relaxed
                  text-[var(--dl-text-secondary)]
                "
              >
                {feature.description}
              </p>

              {feature.planned && (
                <span
                  className="
                    dl-status dl-status-neutral
                    mt-5
                  "
                >
                  Planned capability
                </span>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ========================================
   How It Works Section
   ======================================== */

function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="
        scroll-mt-24
        border-y border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
      "
    >
      <div
        className="
          mx-auto max-w-[1440px]
          px-5 py-20
          md:px-8 md:py-24
          lg:px-12
        "
      >
        <SectionHeading
          label="Analysis pipeline"
          title="From repository to understanding."
          description="
            A structured analysis process
            designed to turn source files
            into useful engineering findings.
          "
        />

        <div
          className="
            mt-12 grid gap-8
            sm:grid-cols-2
            lg:grid-cols-4 lg:gap-6
          "
        >
          {workflow.map((step, index) => {
            const Icon = step.icon;

            return (
              <article
                key={step.number}
                className="relative"
              >
                <div className="flex items-center">
                  <div
                    className="
                      flex h-12 w-12 shrink-0
                      items-center justify-center
                      rounded-md border
                      border-[var(--dl-border)]
                      bg-[var(--dl-bg)]
                      text-[var(--dl-accent)]
                    "
                  >
                    <Icon size={22} />
                  </div>

                  {index !==
                    workflow.length - 1 && (
                    <div
                      className="
                        mx-4 hidden flex-1
                        items-center lg:flex
                      "
                    >
                      <span
                        className="
                          h-px flex-1
                          bg-[var(--dl-border)]
                        "
                      />

                      <ChevronRight
                        size={15}
                        className="
                          text-[var(--dl-text-muted)]
                        "
                      />
                    </div>
                  )}
                </div>

                <p
                  className="
                    dl-mono mt-5 text-[11px]
                    text-[var(--dl-accent)]
                  "
                >
                  STEP {step.number}
                </p>

                <h3
                  className="
                    mt-2 text-base
                    font-semibold
                  "
                >
                  {step.title}
                </h3>

                <p
                  className="
                    mt-3 text-sm
                    leading-relaxed
                    text-[var(--dl-text-secondary)]
                  "
                >
                  {step.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Engineering Principles Section
   ======================================== */

function EngineeringSection() {
  const principles = [
    {
      icon: FileCode2,
      title: "Source evidence",
      description:
        "Review reported findings alongside their associated source file and line information when available.",
    },
    {
      icon: CircleHelp,
      title: "Transparent limitations",
      description:
        "AI findings are recommendations for investigation, not proof that every issue is valid.",
    },
    {
      icon: CircleCheck,
      title: "Actionable improvements",
      description:
        "Use analysis recommendations to guide manual review, testing and code improvements.",
    },
  ];

  return (
    <section
      className="
        mx-auto max-w-[1440px]
        px-5 py-20
        md:px-8 md:py-24
        lg:px-12
      "
    >
      <div
        className="
          grid gap-12
          lg:grid-cols-2
        "
      >
        <div>
          <SectionHeading
            label="Engineering first"
            title="Understand the reason, not just the score."
            description="
              A quality score alone cannot
              explain an application.
              DevLens focuses on findings
              that developers can investigate
              and act upon.
            "
          />

          <div
            className="
              mt-8 flex items-start gap-3
              rounded-md border
              border-[var(--dl-border)]
              bg-[var(--dl-surface)]
              p-4
            "
          >
            <AlertTriangle
              size={19}
              className="
                mt-0.5 shrink-0
                text-[var(--dl-warning)]
              "
            />

            <p
              className="
                text-xs leading-relaxed
                text-[var(--dl-text-secondary)]
              "
            >
              AI-assisted analysis complements
              manual code review. It does not
              replace security testing, automated
              tests or professional engineering
              judgment.
            </p>
          </div>
        </div>

        <div>
          {principles.map((principle) => {
            const Icon = principle.icon;

            return (
              <article
                key={principle.title}
                className="
                  flex items-start gap-4
                  border-b
                  border-[var(--dl-border)]
                  py-6 first:pt-0
                "
              >
                <div
                  className="
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-md border
                    border-[var(--dl-border)]
                    text-[var(--dl-accent)]
                  "
                >
                  <Icon size={19} />
                </div>

                <div>
                  <h3
                    className="
                      text-sm font-semibold
                    "
                  >
                    {principle.title}
                  </h3>

                  <p
                    className="
                      mt-2 text-sm
                      leading-relaxed
                      text-[var(--dl-text-secondary)]
                    "
                  >
                    {principle.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Final Call To Action
   ======================================== */

function CallToAction({ actionPath }) {
  return (
    <section
      className="
        border-t border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
      "
    >
      <div
        className="
          mx-auto flex max-w-[1440px]
          flex-col items-start
          justify-between gap-8
          px-5 py-14
          md:px-8 lg:flex-row
          lg:items-center lg:px-12
        "
      >
        <div>
          <p className="dl-section-label">
            Start exploring
          </p>

          <h2
            className="
              dl-heading mt-3
              text-3xl md:text-4xl
            "
          >
            Your next better codebase
            starts here.
          </h2>

          <p className="dl-description mt-3">
            Connect a repository and discover
            what your source code can tell you.
          </p>
        </div>

        <Link
          to={actionPath}
          className="
            dl-button dl-button-primary
            min-h-[46px] px-6
          "
        >
          <Github size={18} />
          Start analysis
          <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  );
}

/* ========================================
   Website Footer
   ======================================== */

function WebsiteFooter({ user }) {
  return (
    <footer
      className="
        border-t border-[var(--dl-border)]
        bg-[var(--dl-bg)]
      "
    >
      <div
        className="
          mx-auto max-w-[1440px]
          px-5 py-10 md:px-8 lg:px-12
        "
      >
        <div
          className="
            flex flex-col justify-between
            gap-8 md:flex-row
          "
        >
          <div className="max-w-sm">
            <Link to="/">
              <Logo
                size="md"
                showTagline
              />
            </Link>

            <p
              className="
                mt-4 text-xs
                leading-relaxed
                text-[var(--dl-text-muted)]
              "
            >
              A developer-focused platform
              for repository inspection,
              code understanding and
              engineering improvement.
            </p>
          </div>

          <div
            className="
              flex flex-wrap
              gap-12 md:gap-16
            "
          >
            <div>
              <p className="dl-section-label mb-4">
                Platform
              </p>

              <div
                className="
                  flex flex-col gap-3
                  text-xs
                  text-[var(--dl-text-secondary)]
                "
              >
                <a
                  href="#features"
                  className="hover:text-[var(--dl-accent)]"
                >
                  Features
                </a>

                <a
                  href="#how-it-works"
                  className="hover:text-[var(--dl-accent)]"
                >
                  How it works
                </a>

                <Link
                  to={user ? "/analyze" : "/register"}
                  className="hover:text-[var(--dl-accent)]"
                >
                  Analyze repository
                </Link>
              </div>
            </div>

            <div>
              <p className="dl-section-label mb-4">
                Account
              </p>

              <div
                className="
                  flex flex-col gap-3
                  text-xs
                  text-[var(--dl-text-secondary)]
                "
              >
                {user ? (
                  <>
                    <Link
                      to="/dashboard"
                      className="hover:text-[var(--dl-accent)]"
                    >
                      Dashboard
                    </Link>

                    <Link
                      to="/profile"
                      className="hover:text-[var(--dl-accent)]"
                    >
                      My Profile
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="hover:text-[var(--dl-accent)]"
                    >
                      Log in
                    </Link>

                    <Link
                      to="/register"
                      className="hover:text-[var(--dl-accent)]"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          className="
            mt-10 flex flex-wrap
            items-center justify-between
            gap-3 border-t
            border-[var(--dl-border)]
            pt-5 text-[11px]
            text-[var(--dl-text-muted)]
          "
        >
          <span>
            © {new Date().getFullYear()} DevLens.
            All rights reserved.
          </span>

          <span className="flex items-center gap-2">
            <Code2 size={14} />
            Built for developers.
          </span>
        </div>
      </div>
    </footer>
  );
}

/* ========================================
   Main Landing Page
   ======================================== */

export default function LandingPage() {
  const { user } = useAuth();

  const actionPath = user
    ? "/analyze"
    : "/register";

  return (
    <div
      className="
        min-h-screen
        bg-[var(--dl-bg)]
        text-[var(--dl-text)]
      "
    >
      <HeroSection actionPath={actionPath} />

      <TechnologyStrip />

      <FeaturesSection />

      <HowItWorksSection />

      <EngineeringSection />

      <CallToAction actionPath={actionPath} />

      <WebsiteFooter user={user} />
    </div>
  );
}
