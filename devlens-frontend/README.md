
# DevLens

### AI-Powered Repository Analysis & Developer Intelligence Platform

DevLens is a full-stack developer intelligence platform designed to help developers understand, analyze, and improve GitHub repositories using artificial intelligence and static code analysis.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![React](https://img.shields.io/badge/React-18-61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248)
![Tests](https://img.shields.io/badge/tests-130%20passed-brightgreen)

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

```mermaid
flowchart TD
    U[Developer] --> F[React Frontend]
    F --> B[Express REST API]
    B --> A[Authentication Middleware]
    A --> S[Repository Analysis Service]
    S --> G[GitHub API]
    S --> C[Static Code Analysis]
    S --> P[Performance Analysis]
    S --> R[Architecture Analysis]
    S --> AI[AI Provider Manager]
    AI --> GM[Google Gemini]
    AI --> GR[Groq]
    S --> DB[(MongoDB)]
    B --> DB
    B --> E[Email Service]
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

Latest verified test results:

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

The planned deployment architecture uses:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| AI Providers | Gemini and Groq |
| Transactional Email | Brevo |

Live deployment verification is pending.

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
