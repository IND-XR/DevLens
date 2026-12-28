# DevLens

### AI-Powered Repository Analysis & Developer Intelligence Platform

DevLens is a full-stack developer intelligence platform designed to help developers understand, analyze, and improve GitHub repositories using artificial intelligence and static code analysis.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![React](https://img.shields.io/badge/React-18-61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248)


[Open the live app](https://dev-lens-kohl.vercel.app/) · [View 23 screenshots](#product-tour) · [Local setup](#getting-started)

[System architecture](#system-architecture) · [Testing](#testing) · [Code0 experience](#ai-development-experience-with-code0)

## Overview

DevLens transforms public GitHub repositories into structured technical insights, helping developers understand unfamiliar codebases, identify potential issues, explore software architecture, and discover improvement opportunities.

## Key Features

- AI-powered repository analysis
- Interactive developer dashboard
- Source code explorer with syntax highlighting
- Function and class explanations
- Code quality assessment
- Security findings and recommendations
- Static performance analysis
- Architecture visualization
- Execution flow analysis
- Technology and dependency detection
- Repository improvement roadmap
- Technical report export
- Repository analysis history
- Partial analysis recovery
- AI response caching
- Secure user authentication
- Password recovery and account management

## Product tour

Open each group to follow the workflow. The dashboard summarizes multiple projects. Screens 08–23 show a partial review of **LETTER_CLINIC**. Its scores describe the selected source files, not DevLens itself.

<details open>
<summary><strong>01–04 · Getting started</strong></summary>

#### 01 · Landing page

Start a repository review or preview how DevLens links a finding to a specific line of code. The sample on the home page is illustrative.

![DevLens landing page](screenshots/01-landing-page.webp)

#### 02 · Feature overview

Explore six capabilities, from source inspection to technical reports. The landing page labels two as planned. Screens 18 and 19 show their workspace views.

![DevLens feature overview](screenshots/02-feature-overview.webp)

#### 03 · Analysis workflow

Follow a GitHub URL through file selection, analysis and review. Each recommendation needs a developer to check the source evidence.

![DevLens analysis workflow](screenshots/03-analysis-workflow.webp)

#### 04 · Sign in

Access a personal workspace, create an account or request a password reset. Account details have been removed from this screenshot.

![DevLens sign in](screenshots/04-sign-in.webp)

</details>

<details>
<summary><strong>05–07 · Dashboard and history</strong></summary>

#### 05 · Dashboard

Track quality scores over time. In this workspace, 13 runs across four repositories produced 262 potential findings. The chart includes eight available scores.

![DevLens dashboard](screenshots/05-dashboard.webp)

#### 06 · Finding categories

Compare issues by category and check how many files were processed. The totals include repeated runs, so they cannot measure coverage of one repository.

![DevLens finding categories](screenshots/06-finding-categories.webp)

#### 07 · Review history

Reopen a previous report by date and compare completed and partial runs. A partial result can change as more batches finish.

![DevLens review history](screenshots/07-review-history.webp)

</details>

<details>
<summary><strong>08–10 · Reading a partial review</strong></summary>

#### 08 · Review scope

Check the repository, branch and commit before interpreting a score. This LETTER_CLINIC report covers two of 20 AI batches.

![DevLens review scope](screenshots/08-review-scope.webp)

#### 09 · Resume analysis

Check provider availability and resume the 18 remaining batches. DevLens can reuse valid cached results when the commit and analysis settings match.

![DevLens resume analysis](screenshots/09-resume-analysis.webp)

#### 10 · Engineering summary

Read the summary alongside the scores. The example shows an overall estimate of 77/100 and 16 potential findings across 15 selected files.

![DevLens engineering summary](screenshots/10-engineering-summary.webp)

</details>

<details>
<summary><strong>11–14 · Performance and coverage</strong></summary>

#### 11 · Static performance

The static engine scored nine of 15 selected files. Its 90/100 index reflects source patterns. Runtime speed was not measured.

![DevLens static performance](screenshots/11-static-performance.webp)

#### 12 · File results

Check which files received a score. A skipped file or a file with insufficient evidence has no score, even when its risk count is zero.

![DevLens file results](screenshots/12-file-results.webp)

#### 13 · Severity and languages

Prioritize three high, eleven medium and two low findings. The language chart counts analyzed files, including ten JavaScript files.

![DevLens severity and languages](screenshots/13-severity-and-languages.webp)

#### 14 · Source coverage

Only 15 of 79 repository files were selected, or about 19%. This percentage measures file selection separately from AI batch progress and automated tests.

![DevLens source coverage](screenshots/14-source-coverage.webp)

</details>

<details>
<summary><strong>15–17 · Inspecting source and findings</strong></summary>

#### 15 · Code explorer

Select a file in the tree to inspect the source and related findings. The Dockerfile has two findings. A detailed AI explanation was unavailable for this report.

![DevLens code explorer](screenshots/15-code-explorer.webp)

#### 16 · Code findings

Search the 16 findings or filter by severity and category. Open a result to check the file and line behind the recommendation.

![DevLens code findings](screenshots/16-code-findings.webp)

#### 17 · Security review

The security tab isolates seven potential issues for manual review. The 65/100 estimate does not establish whether the running application is secure.

![DevLens security review](screenshots/17-security-review.webp)

</details>

<details>
<summary><strong>18–20 · Architecture and next steps</strong></summary>

#### 18 · Execution flow

Select a possible startup sequence and step through its inferred entry points. The example starts at frontend/index.html.

![DevLens execution flow](screenshots/18-execution-flow.webp)

#### 19 · System architecture

Select a module to see its responsibilities and related files. The diagram shows inferred relationships among entry points, routing, controllers and middleware.

![DevLens system architecture](screenshots/19-system-architecture.webp)

#### 20 · Fix roadmap

Review the suggested priorities, locate the relevant source lines and verify each recommendation before making a change.

![DevLens fix roadmap](screenshots/20-fix-roadmap.webp)

</details>

<details>
<summary><strong>21–23 · Exporting and reading reports</strong></summary>

#### 21 · Technical report

Navigate the report using its table of contents. Copy the report, export Markdown or JSON, or save a PDF.

![DevLens technical report](screenshots/21-technical-report.webp)

#### 22 · Repository details

Check the owner, GitHub URL, language and default branch alongside the executive summary to confirm which project the report describes.

![DevLens repository details](screenshots/22-repository-details.webp)

#### 23 · Quality assessment

Compare the AI performance estimate of 70/100 with the static index of 90/100. The report separates the two methods and records how many files the static engine scored.

![DevLens quality assessment](screenshots/23-quality-assessment.webp)

</details>

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Artificial Intelligence | Google Gemini, Groq |
| Repository Integration | GitHub REST API, Octokit |
| Visualization | Recharts, Lucide React |
| Email | Nodemailer, Brevo API |
| Testing | Node.js Test Runner |

## System Architecture

### Request and storage

The React client sends requests to Express. Protected routes check the session before accessing a user's saved reports.

```mermaid
flowchart TD
    UI[React client] --> API[Express API]
    API --> Auth[Authentication middleware]
    API --> Mail[Account email service]
    Auth --> Review[Repository analysis]
    Auth --> History[Report history]
    Review --> DB[(MongoDB)]
    History --> DB
```

### Repository analysis

DevLens selects files from a public GitHub repository. Static checks and AI review contribute different evidence to the report.

```mermaid
flowchart TD
    GH[GitHub API] --> Files[Selected source files]
    Files --> Static[Static checks]
    Files --> Manager[AI provider manager]
    Static --> Structure[Structure and execution flow]
    Static --> Perf[Performance assessment]
    Manager --> AI[Gemini or Groq]
    Structure --> Report[Analysis report]
    Perf --> Report
    AI --> Report
```

## Analysis Workflow

1. The user submits a public GitHub repository URL.
2. DevLens retrieves repository metadata and selected source files.
3. Static analysis extracts code structure and relationships.
4. Performance analysis identifies potential inefficiencies.
5. AI providers generate additional findings and recommendations.
6. Analysis results are consolidated and stored in MongoDB.
7. The developer explores the results through an interactive workspace.

## Project Structure

```text
DevLens/
├── devlens-backend/
│   ├── config/
│   ├── lib/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── devlens-frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 22 LTS recommended
- npm
- Git
- MongoDB or MongoDB Atlas
- Gemini or Groq API credentials for AI analysis

### Clone the Repository

```bash
git clone https://github.com/IND-XR/DevLens.git
cd DevLens
```

### Backend Setup

```bash
cd devlens-backend
npm ci
```

Create a `.env` file using `.env.example` as a reference.

Configure the database connection, JWT secret, AI provider credentials, and frontend origins.

Start the backend:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### Frontend Setup

Open a separate terminal:

```bash
cd devlens-frontend
npm ci
```

Create a `.env` file:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## Environment Configuration

### Backend

| Variable | Description |
|---|---|
| PORT | Backend server port |
| NODE_ENV | Application environment |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Authentication signing secret |
| CLIENT_URL | Allowed frontend origins |
| APP_URL | Frontend application URL |
| TRUST_PROXY_HOPS | Trusted reverse proxy hop count |
| GITHUB_TOKEN | GitHub API access token |
| AI_PROVIDER | Preferred AI provider |
| GEMINI_API_KEY | Google Gemini API key |
| GEMINI_MODEL | Gemini model configuration |
| GROQ_API_KEY | Groq API key |
| GROQ_MODEL | Groq model configuration |
| EMAIL_PROVIDER | SMTP or Brevo |
| BREVO_API_KEY | Brevo email API key |
| BREVO_SENDER_EMAIL | Verified sender email |

See `.env.example` for the complete configuration.

Never commit actual environment files or API credentials.

## Testing

Run backend automated tests:

```bash
cd devlens-backend
npm test
```

Previously reported backend test results:

| Metric | Result |
|---|---|
| Total Tests | 130 |
| Passed | 130 |
| Failed | 0 |

### Frontend Production Build

```bash
cd devlens-frontend
npm run build
npm run preview
```

## AI Development Experience with Code0

### First impressions

I used Code0’s Git Tree in VS Code to compare the local DevLens branches with `origin/main`. Seeing the branch labels alongside the commit history helped me confirm that my documentation branch and `main` pointed to the same commit. I also checked the branch names and working tree in the terminal using `git branch` and `git status`.

### What would make Code0 easier to use every day?

I found Code0 useful, but I had trouble deciding where to start. When I opened **Functions**, DevLens had no indexed functions yet. **Graph** was also empty, and I couldn't tell whether I needed to wait or take another step.

I would make three changes to the first session:

- **Show indexing progress.** Display the active repository, the files processed and what to do if indexing stalls.
- **Keep tasks tied to the current project.** I saw a task from another project while reviewing DevLens. I would show the repository name beside each task and default to the current workspace.
- **Offer a starting point in Chat.** A shortcut such as “Trace the sign-in request” would help a new user explore a real feature without having to write a detailed prompt first.

These changes would make it easier for me to return to Code0 for everyday debugging and code reviews.

### Planned DevLens reviews

The following three questions came from the [product tour](#product-tour). The proposed checks are still pending.

#### 1. Why does one review show both 10% and 19%?

Screen 09 shows **2 of 20 AI batches complete**, while screen 14 shows **15 of 79 files selected**. A reviewer could easily read 10% and 19% as conflicting progress indicators. They answer different questions.

**What I would change.** I would label the counters “AI batches completed” and “Repository files selected” wherever they appear, including exported reports. I would keep the partial status beside the score so it stays visible when the summary is copied.

**Question for Code0.** Trace the two counters from the analysis response through the React overview and report export. Identify where each denominator is set.

**Proposed check.** Using a local fixture, advance the batch count from 2 to 3 without changing the file selection. The expected values are 15% batch progress and 19% file selection. Compare both the dashboard detail view and the exported report.

#### 2. Why does the dashboard show 0% after processing 194 files?

Screen 06 lists **194 analyzed** and **54,417 skipped** file records across runs. Dividing 194 by 54,611 gives approximately **0.36%**. Rounding to a whole percentage hides the work that was completed.

**What I would change.** I would display “&lt;1%” for positive shares below 1%, reserve “0%” for zero analyzed files and show “No data” when there are no records. I would keep the raw counts visible.

**Question for Code0.** Locate the dashboard percentage formatter and check whether the API rounds the value before React receives it.

**Proposed check.** Compare four local inputs against the display rules.

| Analyzed | Skipped | Expected display |
| ---: | ---: | --- |
| 194 | 54,417 | &lt;1% |
| 0 | 20 | 0% |
| 0 | 0 | No data |
| 1 | 99 | 1% |

#### 3. Which performance score should a developer use?

Screen 23 shows an **AI estimate of 70/100** and a **static index of 90/100**. The static engine scored only 9 of 15 selected files. Neither value measures runtime latency.

**What I would change.** I would keep the two scores separate and show the method, file count and assessment status beside each result. A developer deciding whether to optimize a slow endpoint would still need a runtime measurement.

**Question for Code0.** Compare the overview, static assessment and export logic. Trace how each view handles a missing AI estimate and a skipped source file.

**Proposed check.** Compare a local report containing both scores with one that omits the AI estimate. The second should retain the static index under its own label and mark the AI estimate unavailable. Skipped files should remain unscored.

## Security

DevLens implements several application security measures:

- JWT-based authentication
- Password hashing using bcrypt
- Session invalidation after password changes
- Expiring password reset tokens
- User-scoped repository access
- API rate limiting
- Helmet security middleware
- Configurable CORS policies
- Environment-based secret management
- Sanitized error responses

## AI Reliability and Resource Management

- Multiple AI provider support
- Provider cooldown management
- Analysis request queue
- Configurable usage limits
- AI batch caching
- Static analysis fallback
- Partial analysis recovery

## Deployment

The [frontend](https://dev-lens-kohl.vercel.app/) and [backend API](https://devlens-backend.vercel.app/api/health) are hosted on Vercel. The health endpoint reports API and database connectivity. To check the full workflow, sign in, analyze a small public repository and reopen the saved report after refreshing the dashboard.

## Limitations

- Analysis currently focuses on public GitHub repositories.
- Large repositories may receive partial analysis.
- AI availability depends on provider quotas and rate limits.
- Static analysis findings are heuristic estimates.
- Architecture and execution flows are inferred from available source code.
- Performance scores are not runtime benchmarks.
- AI-generated recommendations should be manually verified.
- DevLens does not replace professional security audits or comprehensive software testing.

## Roadmap

- Expanded repository analysis coverage
- Additional programming language support
- Improved architecture visualization
- Enhanced dependency analysis
- Advanced repository comparison
- Additional developer integrations

## Repository

https://github.com/IND-XR/DevLens

---

**DevLens — Understand Code. Discover Insights. Build Better.**
