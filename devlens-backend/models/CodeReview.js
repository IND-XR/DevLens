
import mongoose from "mongoose";

const { Schema } = mongoose;

/* ========================================
   Reusable Score Configuration
   ======================================== */

const scoreField = () => ({
  type: Number,
  min: 0,
  max: 100,
  default: null,
});

/* ========================================
   Source Code Evidence
   ======================================== */

const evidenceSchema = new Schema(
  {
    file: String,
    startLine: Number,
    endLine: Number,
    code: String,
    explanation: String,
  },
  { _id: false }
);

/* ========================================
   Code Review Issues
   ======================================== */

const issueSchema = new Schema(
  {
    // Static analysis rule identification
    ruleId: String,

    // Existing fields
    title: String,
    category: String,
    severity: String,
    file: String,
    line: Number,
    description: String,
    recommendation: String,
    evidence: String,

    // Extended fields
    language: String,
    endLine: Number,
    functionName: String,
    className: String,

    explanation: String,
    rootCause: String,
    impact: String,

    originalCode: String,
    suggestedCode: String,

improvedCode: String,

filePath: String,

lineNumber: Number,

status: String,

fixVerified: {
  type: Boolean,
  default: false,
},

analysisMethod: String,
    fixExplanation: String,

    confidence: {
  type: String,
  enum: ["low", "medium", "high"],
  default: "medium",
},

    cweId: String,

    references: [String],

    verificationSteps: [String],

    evidenceDetails: [evidenceSchema],
  },
  { _id: false }
);

/* ========================================
   Function Parameters
   ======================================== */

const parameterSchema = new Schema(
  {
    name: String,
    type: String,
    description: String,
    defaultValue: String,
    required: Boolean,
  },
  { _id: false }
);

/* ========================================
   Function-Level Analysis

   Supports functions, methods,
   constructors and procedures.
   ======================================== */

const functionSchema = new Schema(
  {
    name: String,

    qualifiedName: String,

    kind: String,

    language: String,

    signature: String,

    className: String,

    startLine: Number,

    endLine: Number,

    description: String,

    purpose: String,

    parameters: [parameterSchema],

    returnType: String,

    returnDescription: String,

    isAsync: Boolean,

    visibility: String,

    dependencies: [String],

    calls: [String],

    calledBy: [String],

    sideEffects: [String],

    exceptions: [String],

    complexity: {
      cyclomatic: Number,
      cognitive: Number,
      timeComplexity: String,
      spaceComplexity: String,
    },

    explanation: {
      beginner: String,
      intermediate: String,
      advanced: String,
    },

    executionSteps: [String],

    improvements: [String],
  },
  { _id: false }
);

/* ========================================
   Class and Interface Analysis
   ======================================== */

const classSchema = new Schema(
  {
    name: String,

    kind: String,

    language: String,

    description: String,

    startLine: Number,

    endLine: Number,

    extends: [String],

    implements: [String],

    properties: [
      {
        _id: false,
        name: String,
        type: String,
        visibility: String,
        description: String,
      },
    ],

    methods: [functionSchema],

    responsibilities: [String],

    designPatterns: [String],

    improvements: [String],
  },
  { _id: false }
);

/* ========================================
   Import and Dependency Analysis
   ======================================== */

const importSchema = new Schema(
  {
    name: String,

    source: String,

    type: String,

    alias: String,

    line: Number,

    importedSymbols: [String],

    resolvedPath: String,

    purpose: String,
  },
  { _id: false }
);

/* ========================================
   Line-by-Line Code Explanation
   ======================================== */

const codeExplanationSchema = new Schema(
  {
    startLine: Number,

    endLine: Number,

    code: String,

    title: String,

    explanation: String,

    beginner: String,

    intermediate: String,

    advanced: String,

    concepts: [String],

    relatedFunctions: [String],
  },
  { _id: false }
);

/* ========================================
   Source File Analysis

   No fixed programming-language enum.
   New languages can be supported without
   modifying the database schema.
   ======================================== */

const sourceFileSchema = new Schema(
  {
    path: {
      type: String,
      required: true,
    },

    name: String,

    extension: String,

    language: {
      type: String,
      default: "Unknown",
    },

    content: {
      type: String,
      default: "",
    },

    contentHash: String,

    commitReference: String,

    size: Number,

    lineCount: Number,

    description: String,

    purpose: String,

    role: String,

    responsibilities: [String],

    imports: [importSchema],

    exports: [String],

    functions: [functionSchema],

    classes: [classSchema],

    explanations: [codeExplanationSchema],

    dependencies: [String],

    relatedFiles: [String],

    designPatterns: [String],

    concepts: [String],

    explanation: {
      beginner: String,
      intermediate: String,
      advanced: String,
    },

    metrics: {
      totalLines: Number,
      codeLines: Number,
      commentLines: Number,
      blankLines: Number,
      functionCount: Number,
      classCount: Number,
      cyclomaticComplexity: Number,
    },

    scores: {
      quality: scoreField(),
      security: scoreField(),
      maintainability: scoreField(),
      performance: scoreField(),
      readability: scoreField(),
    },

    strengths: [String],

    weaknesses: [String],

    recommendations: [String],

    analysisMethod: String,

    analysisStatus: {
      type: String,
      enum: [
        "pending",
        "completed",
        "partial",
        "skipped",
        "failed",
      ],
      default: "pending",
    },

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   Programming Language Statistics
   ======================================== */

const languageSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
    },

    extensions: [String],

    fileCount: Number,

    analyzedFileCount: Number,

    totalLines: Number,

    totalBytes: Number,

    percentage: {
      type: Number,
      min: 0,
      max: 100,
    },

    frameworks: [String],

    analysisMethod: String,

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   Execution Flow Steps
   ======================================== */

const executionStepSchema = new Schema(
  {
    id: String,

    order: Number,

    title: String,

    type: String,

    description: String,

    explanation: String,

    file: String,

    line: Number,

    endLine: Number,

    language: String,

    functionName: String,

    className: String,

    code: String,

    input: String,

    output: String,

    condition: String,

    nextSteps: [String],

    errorHandling: String,

    evidence: String,
  },
  { _id: false }
);

/* ========================================
   Application Execution Flows
   ======================================== */

const executionFlowSchema = new Schema(
  {
    id: String,

    title: String,

    description: String,

    category: String,

    entryPoint: String,

    trigger: String,

    language: String,

    languages: [String],

    input: String,

    output: String,

    steps: [executionStepSchema],

    involvedFiles: [String],

    involvedFunctions: [String],

    errorPaths: [String],

    alternativePaths: [String],

    explanation: {
      beginner: String,
      intermediate: String,
      advanced: String,
    },

    limitations: [String],

    analysisMethod: {
      type: String,
      default: "static",
    },
  },
  { _id: false }
);

/* ========================================
   Architecture Nodes
   ======================================== */

const architectureNodeSchema = new Schema(
  {
    id: String,

    title: String,

    type: String,

    description: String,

    layer: Number,

    responsibilities: [String],

    technologies: [String],

    languages: [String],

    files: [String],
  },
  { _id: false }
);

/* ========================================
   Architecture Connections
   ======================================== */

const architectureConnectionSchema =
  new Schema(
    {
      id: String,

      source: String,

      target: String,

      label: String,

      type: String,

      description: String,

      evidence: String,

      protocol: String,
    },
    { _id: false }
  );

/* ========================================
   Technology Stack
   ======================================== */

const technologySchema = new Schema(
  {
    name: String,

    category: String,

    version: String,

    language: String,

    purpose: String,

    evidence: String,

    source: String,
  },
  { _id: false }
);

/* ========================================
   Application Modules
   ======================================== */

const moduleSchema = new Schema(
  {
    id: String,

    name: String,

    path: String,

    language: String,

    description: String,

    responsibilities: [String],

    dependencies: [String],

    files: [String],
  },
  { _id: false }
);

/* ========================================
   External Dependencies

   Supports npm, pip, Maven, Gradle,
   Cargo, NuGet, Composer and others.
   ======================================== */

const dependencySchema = new Schema(
  {
    name: String,

    version: String,

    type: String,

    language: String,

    packageManager: String,

    purpose: String,

    source: String,

    installedVersion: String,

    license: String,

    securityStatus: String,
  },
  { _id: false }
);

/* ========================================
   Database Fields
   ======================================== */

const databaseFieldSchema = new Schema(
  {
    name: String,

    type: String,

    required: Boolean,

    unique: Boolean,

    primaryKey: Boolean,

    foreignKey: Boolean,

    defaultValue: String,

    description: String,
  },
  { _id: false }
);

/* ========================================
   Database Entities
   ======================================== */

const databaseEntitySchema = new Schema(
  {
    id: String,

    name: String,

    type: String,

    description: String,

    source: String,

    fields: [databaseFieldSchema],

    indexes: [String],

    constraints: [String],
  },
  { _id: false }
);

/* ========================================
   Database Relationships
   ======================================== */

const databaseRelationshipSchema =
  new Schema(
    {
      source: String,

      target: String,

      type: String,

      sourceField: String,

      targetField: String,

      description: String,
    },
    { _id: false }
  );

/* ========================================
   Database Architecture
   ======================================== */

const databaseSchema = new Schema(
  {
    engine: String,

    description: String,

    entities: [databaseEntitySchema],

    relationships: [databaseRelationshipSchema],
  },
  { _id: false }
);

/* ========================================
   Complete Repository Architecture
   ======================================== */

const architectureSchema = new Schema(
  {
    title: String,

    summary: String,

    architectureType: String,

    designPatterns: [String],

    nodes: [architectureNodeSchema],

    connections: [architectureConnectionSchema],

    technologies: [technologySchema],

    modules: [moduleSchema],

    dependencies: [dependencySchema],

    database: {
      type: databaseSchema,
      default: undefined,
    },

    strengths: [String],

    concerns: [String],

    recommendations: [String],

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   API Endpoint Analysis
   ======================================== */

const endpointSchema = new Schema(
  {
    method: String,

    path: String,

    description: String,

    language: String,

    framework: String,

    file: String,

    line: Number,

    handler: String,

    middleware: [String],

    authentication: String,

    authorization: String,

    requestParameters: [parameterSchema],

    requestBody: String,

    response: String,

    statusCodes: [Number],

    securityConcerns: [String],

    recommendations: [String],
  },
  { _id: false }
);

/* ========================================
   Improvement Suggestions
   ======================================== */

const suggestionSchema = new Schema(
  {
    title: String,

    category: String,

    priority: String,

    language: String,

    file: String,

    line: Number,

    description: String,

    originalCode: String,

    improvedCode: String,

    explanation: String,

    expectedBenefit: String,

    estimatedEffort: String,

    verificationSteps: [String],
  },
  { _id: false }
);

/* ========================================
   Testing Analysis
   ======================================== */

const testingSchema = new Schema(
  {
    frameworks: [String],

    testFiles: [String],

    testFileCount: Number,

    detectedTestCount: Number,

    coveragePercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    coverageSource: String,

    missingTests: [String],

    recommendations: [String],

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   README and Documentation Analysis
   ======================================== */

const documentationSchema = new Schema(
  {
    readmeAvailable: Boolean,

    readmeScore: scoreField(),

feedback: String,

aiAnalysisStatus: {
  type: String,
  enum: [
    "completed",
    "partial",
    "failed",
    "skipped",
  ],
  default: undefined,
},

    description: String,

    installationInstructions: Boolean,

    usageInstructions: Boolean,

    apiDocumentation: Boolean,

    licenseAvailable: Boolean,

    strengths: [String],

    missingSections: [String],

    recommendations: [String],
  },
  { _id: false }
);

/* ========================================
   Production Readiness Assessment
   ======================================== */

const productionReadinessSchema =
  new Schema(
    {
      score: scoreField(),

      summary: String,

      checks: [
        {
          _id: false,

          name: String,

          category: String,

          status: {
            type: String,
            enum: [
              "passed",
              "warning",
              "failed",
              "unknown",
              "not_applicable",
            ],
            default: "unknown",
          },

          description: String,

          evidence: String,

          recommendation: String,
        },
      ],

      blockers: [String],

      recommendations: [String],

      limitations: [String],
    },
    { _id: false }
  );


/* ========================================
   Static Performance File Metrics
   ======================================== */

const performanceFileMetricsSchema = new Schema(
  {
    codeLines: {
      type: Number,
      min: 0,
      default: 0,
    },

    loopCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    findingCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    omittedFindingCount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { _id: false }
);

/* ========================================
   Individual File Performance Analysis
   ======================================== */

const performanceFileSchema = new Schema(
  {
    path: {
      type: String,
      required: true,
    },

    language: String,

    status: {
      type: String,
      enum: [
        "completed",
        "skipped",
        "insufficient-evidence",
      ],
      default: "skipped",
    },

    performanceScore: scoreField(),

    findings: {
      type: [issueSchema],
      default: [],
    },

    metrics: {
      type: performanceFileMetricsSchema,
      default: undefined,
    },

    analysisMethod: String,
  },
  { _id: false }
);

/* ========================================
   Repository Performance Metrics
   ======================================== */

const performanceMetricsSchema = new Schema(
  {
    totalFiles: {
      type: Number,
      min: 0,
      default: 0,
    },

    analyzedFiles: {
      type: Number,
      min: 0,
      default: 0,
    },

    scoredFiles: {
      type: Number,
      min: 0,
      default: 0,
    },

    skippedFiles: {
      type: Number,
      min: 0,
      default: 0,
    },

    insufficientEvidenceFiles: {
      type: Number,
      min: 0,
      default: 0,
    },

    analyzedCodeLines: {
      type: Number,
      min: 0,
      default: 0,
    },

    loopCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    findingCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    omittedFindingCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    severityCounts: {
      high: {
        type: Number,
        min: 0,
        default: 0,
      },

      medium: {
        type: Number,
        min: 0,
        default: 0,
      },

      low: {
        type: Number,
        min: 0,
        default: 0,
      },
    },

    coveragePercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    aiRequests: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { _id: false }
);

/* ========================================
   Complete Static Performance Analysis
   ======================================== */

const performanceAnalysisSchema = new Schema(
  {
    engineVersion: {
      type: String,
      required: true,
    },

    performanceScore: scoreField(),

    scoreMethod: {
      type: String,
      enum: [
        "static-performance-risk-index",
        "not-calculated",
      ],
      default: "not-calculated",
    },

    analysisMethod: {
      type: String,
      default: "heuristic-static",
    },

    status: {
      type: String,
      enum: [
        "completed",
        "partial",
        "insufficient-evidence",
      ],
      default: "insufficient-evidence",
    },

    summary: String,

    findings: {
      type: [issueSchema],
      default: [],
    },

    recommendations: {
      type: [String],
      default: [],
    },

    files: {
      type: [performanceFileSchema],
      default: [],
    },

    metrics: {
      type: performanceMetricsSchema,
      default: undefined,
    },

    limitations: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

/* ========================================
   Repository Analysis Statistics
   ======================================== */

const analysisStatsSchema = new Schema(
  {
    // Existing fields
    analyzedFileCount: Number,

    skippedFileCount: Number,

    totalRepositoryFiles: Number,

    sourceSizeBytes: Number,

    batchCount: Number,

    treeTruncated: Boolean,

    // Extended fields
    supportedFileCount: Number,

    unsupportedFileCount: Number,

    failedFileCount: Number,

    totalLines: Number,

    codeLines: Number,

    commentLines: Number,

    blankLines: Number,

    functionCount: Number,

    classCount: Number,

    languageCount: Number,

    dependencyCount: Number,

    endpointCount: Number,

    executionFlowCount: Number,

    analysisDurationMs: Number,

    aiRequestCount: Number,

requestCount: Number,

failedStageCount: Number,

failedFetchCount: Number,

sensitiveFileCount: Number,

redactionCount: Number,

manifestCount: Number,

architectureNodeCount: Number,

explainedFileCount: Number,


    /* ========================================
       AI Review Batch Statistics
       ======================================== */

    aiTotalBatchCount: {
      type: Number,
      min: 0,
    },

    aiSelectedBatchCount: {
      type: Number,
      min: 0,
    },

    aiCompletedBatchCount: {
      type: Number,
      min: 0,
    },

    aiFailedBatchCount: {
      type: Number,
      min: 0,
    },

    aiUnreviewedBatchCount: {
      type: Number,
      min: 0,
    },

    aiReviewedFileCount: {
      type: Number,
      min: 0,
    },

    /* AI Batch Cache Statistics */

    aiCachedBatchCount: {
      type: Number,
      min: 0,
    },

    aiFreshBatchCount: {
      type: Number,
      min: 0,
    },

    /* AI Review Coverage */

    aiCoveragePercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    /* ========================================
   Static Performance Analysis Statistics
   ======================================== */

performanceAnalyzedFileCount: {
  type: Number,
  min: 0,
  default: 0,
},

performanceScoredFileCount: {
  type: Number,
  min: 0,
  default: 0,
},

performanceFindingCount: {
  type: Number,
  min: 0,
  default: 0,
},

performanceCoveragePercentage: {
  type: Number,
  min: 0,
  max: 100,
  default: null,
},

performanceLoopCount: {
  type: Number,
  min: 0,
  default: 0,
},


    skippedFiles: [
      {
        _id: false,
        path: String,
        language: String,
        reason: String,
      },
    ],

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   Analysis Metadata
   ======================================== */

const analysisMetadataSchema = new Schema(
  {
    schemaVersion: {
      type: Number,
      default: 2,
    },

    analysisVersion: String,

    analysisMethod: {
      type: String,
      default: "static-ai",
    },

    aiProvider: String,

    aiModel: String,

    supportedLanguages: [String],

    detectedLanguages: [String],

    startedAt: Date,

    completedAt: Date,

    sourceCommitVerified: {
      type: Boolean,
      default: false,
    },

    independentScores: {
      type: Boolean,
      default: false,
    },

    limitations: [String],
  },
  { _id: false }
);

/* ========================================
   Main Code Review Schema
   ======================================== */

const reviewSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    repository: {
      type: Schema.Types.ObjectId,
      ref: "Repository",
      required: true,
    },

    /* Existing Analysis Scores */

    overallScore: scoreField(),

    codeQualityScore: scoreField(),

    securityScore: scoreField(),

    maintainabilityScore: scoreField(),

   performanceScore: scoreField(),

/* ========================================
   Performance Score Metadata
   ======================================== */

performanceScoreMethod: {
  type: String,
  enum: [
    "ai-estimate",
    "static-performance-risk-index",
    "not-calculated",
  ],
  default: undefined,
},

performanceAnalysis: {
  type: performanceAnalysisSchema,
  default: null,
},

/* Additional Analysis Scores */
    readabilityScore: scoreField(),

    documentationScore: scoreField(),

    testingScore: scoreField(),

    architectureScore: scoreField(),

    reliabilityScore: scoreField(),

    /* Repository Summary */

    summary: String,

    detailedSummary: String,

    projectPurpose: String,

    projectType: String,

    primaryLanguage: String,

    /* Multi-Language Analysis */

    languages: {
      type: [languageSchema],
      default: [],
    },

    /* Code Review Findings */

    issues: {
      type: [issueSchema],
      default: [],
    },

    recommendations: {
      type: [String],
      default: [],
    },

    suggestions: {
      type: [suggestionSchema],
      default: [],
    },

    strengths: [String],

    weaknesses: [String],

    /* Source Code Explorer */

    analyzedFiles: {
      type: [String],
      default: [],
    },

    sourceFiles: {
      type: [sourceFileSchema],
      default: [],
    },

    /* Execution Flow */

    executionFlows: {
      type: [executionFlowSchema],
      default: [],
    },

    /* Architecture Blueprint */

    architecture: {
      type: architectureSchema,
      default: undefined,
    },

    /* API Intelligence */

    endpoints: {
      type: [endpointSchema],
      default: [],
    },

    /* Testing and Documentation */

    testing: {
      type: testingSchema,
      default: undefined,
    },

    documentation: {
      type: documentationSchema,
      default: undefined,
    },

    productionReadiness: {
      type: productionReadinessSchema,
      default: undefined,
    },

    /* Repository Version */


    /* Extended Repository Analysis */

    fileRelationships: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    entryPoints: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    technologies: {
      type: [technologySchema],
      default: [],
    },

    dependencies: {
      type: [dependencySchema],
      default: [],
    },

    issueStatistics: Schema.Types.Mixed,

    languageStatistics: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    improvementRoadmap: {
      type: [Schema.Types.Mixed],
      default: [],
    },

    readiness: Schema.Types.Mixed,

    failedFiles: {
      type: [Schema.Types.Mixed],
      default: [],
    },


   commitReference: String,

branch: String,

analysisVersion: String,

analysisProfile: String,

analysisMethod: {
  type: String,
  default: "static-and-ai-assisted",
},

scoreMethod: String,

aiProvider: Schema.Types.Mixed,

limitations: {
  type: [String],
  default: [],
},

analysisStages: {
  type: [Schema.Types.Mixed],
  default: [],
},

    /* Analysis Statistics */

    analysisStats: {
      type: analysisStatsSchema,
      default: undefined,
    },

    analysisMetadata: {
      type: analysisMetadataSchema,
      default: undefined,
    },

    /* Analysis Status */

    aiAnalysisStatus: {
  type: String,
  enum: [
    "completed",
    "partial",
    "failed",
    "skipped",
  ],
  default: undefined,
},

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "partial",
        "failed",
      ],
      default: "completed",
    },

    errorMessage: String,
  },
  {
    timestamps: true,
  }
);

/* ========================================
   Database Indexes
   ======================================== */

reviewSchema.index({
  user: 1,
  createdAt: -1,
});

reviewSchema.index({
  user: 1,
  repository: 1,
  createdAt: -1,
});

reviewSchema.index({
  user: 1,
  repository: 1,
  commitReference: 1,
});

/* ========================================
   Export Model
   ======================================== */

export default mongoose.model(
  "CodeReview",
  reviewSchema
);
