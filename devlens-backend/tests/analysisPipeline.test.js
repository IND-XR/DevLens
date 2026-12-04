
import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAnalysisBatches,
  createGroqError,
  extractGroqCompletionText,
  extractGroqErrorReason,
  getGroqResponseFormat,
  getGroqTemperature,
  MAX_INPUT_TOKENS,
  shouldRetryGroqWithoutJsonMode,
} from "../lib/ai.js";

import {
  filterSourceFiles,
  parseGithubUrl,
  isSensitiveFile,
  containsPotentialSecrets,
} from "../lib/github.js";

/* ========================================
   GitHub Source File Filtering
   ======================================== */

test("GitHub source filtering excludes generated, binary, lock, and oversized files", () => {
  const tree = [
    { type: "blob", path: "src/app.ts", size: 1024 },
    { type: "blob", path: "node_modules/pkg/index.js", size: 1024 },
    { type: "blob", path: "dist/app.js", size: 1024 },
    { type: "blob", path: "src/app.min.js", size: 1024 },
    { type: "blob", path: "src/schema.generated.ts", size: 1024 },
    { type: "blob", path: "package-lock.json", size: 1024 },
    { type: "blob", path: "assets/logo.png", size: 1024 },
    { type: "blob", path: "src/large.ts", size: 50 * 1024 + 1 },
  ];

  const filtered = filterSourceFiles(tree);

  assert.deepEqual(
    filtered.files.map((file) => file.path),
    ["src/app.ts"]
  );

  assert.equal(filtered.totalFiles, tree.length);

  assert.equal(
    filtered.skippedFiles,
    tree.length - 1
  );
});

/* ========================================
   GitHub Repository URL Validation
   ======================================== */

test("GitHub URL parser accepts repositories from different owners", () => {
  const repositories = [
    {
      url: "https://github.com/facebook/react",
      owner: "facebook",
      repo: "react",
    },
    {
      url: "https://github.com/microsoft/vscode",
      owner: "microsoft",
      repo: "vscode",
    },
    {
      url: "https://github.com/torvalds/linux",
      owner: "torvalds",
      repo: "linux",
    },
    {
      url: "https://github.com/IND-XR/Face_Recognition_Attendance_System",
      owner: "IND-XR",
      repo: "Face_Recognition_Attendance_System",
    },
    {
      url: "https://github.com/another-owner/example-project",
      owner: "another-owner",
      repo: "example-project",
    },
  ];

  for (const repository of repositories) {
    const parsed = parseGithubUrl(repository.url);

    assert.equal(parsed.owner, repository.owner);
    assert.equal(parsed.repo, repository.repo);
  }
});

test("GitHub URL parser accepts repository URLs ending with .git", () => {
  const result = parseGithubUrl(
    "https://github.com/example-owner/example-project.git"
  );

  assert.deepEqual(result, {
    owner: "example-owner",
    repo: "example-project",
  });
});

test("GitHub URL parser accepts trailing slashes", () => {
  const result = parseGithubUrl(
    "https://github.com/example-owner/example-project/"
  );

  assert.deepEqual(result, {
    owner: "example-owner",
    repo: "example-project",
  });
});

test("GitHub URL parser rejects invalid and unsupported URLs", () => {
  const invalidUrls = [
    "",
    "invalid-url",
    "https://google.com/example/project",
    "https://gitlab.com/example/project",
    "https://github.com",
    "https://github.com/example-owner",
    "https://github.com/example/project/tree/main",
    "https://github.com/example/project/blob/main/index.js",
    "https://github.com.evil.com/example/project",
    "https://github.com@example.com/example/project",
    "ftp://github.com/example/project",
    "https://github.com/example/project?token=test",
    "https://github.com/example/project#readme",
  ];

  for (const url of invalidUrls) {
    assert.throws(
      () => parseGithubUrl(url),
      Error,
      `Expected invalid URL to be rejected: ${url}`
    );
  }
});

/* ========================================
   Sensitive File Protection
   ======================================== */

test("Sensitive GitHub repository files are detected", () => {
  const sensitiveFiles = [
    ".env",
    ".env.local",
    ".env.production",
    "backend/.env",
    "credentials.json",
    "secrets.json",
    "service-account.json",
    "private.key",
    "certificate.pem",
    ".ssh/id_rsa",
    ".aws/credentials",
  ];

  for (const path of sensitiveFiles) {
    assert.equal(
      isSensitiveFile(path),
      true,
      `Expected sensitive file: ${path}`
    );
  }
});

test("Normal source files are not classified as sensitive files", () => {
  const normalFiles = [
    "src/app.js",
    "src/index.ts",
    "main.py",
    "Main.java",
    "src/components/Button.jsx",
    "package.json",
  ];

  for (const path of normalFiles) {
    assert.equal(
      isSensitiveFile(path),
      false,
      `Expected normal source file: ${path}`
    );
  }
});

test("Potential hardcoded credentials are detected", () => {
  const content = 'const password = "example-password-123";';

  assert.equal(
    containsPotentialSecrets(content),
    true
  );
});

test("Normal source code passes potential secret detection", () => {
  const content = `
    function add(a, b) {
      return a + b;
    }
  `;

  assert.equal(
    containsPotentialSecrets(content),
    false
  );
});

/* ========================================
   AI Analysis Batch Testing
   ======================================== */

test("analysis batches preserve file paths and original line ranges within budget", () => {
  const content = Array.from(
    { length: 2400 },
    (_, index) => `const value${index} = ${index};`
  ).join("\n");

  const batches = buildAnalysisBatches([
    {
      path: "src/example.js",
      content,
    },
  ]);

  assert.ok(batches.length > 1);

  for (const batch of batches) {
    assert.ok(
      batch.estimatedInputTokens <= MAX_INPUT_TOKENS
    );

    assert.match(
      batch.prompt,
      /FILE: src\/example\.js/
    );

    assert.match(
      batch.prompt,
      /original lines \d+-\d+/
    );
  }
});

/* ========================================
   Groq Request Size Protection
   ======================================== */

test("Groq 413 errors are actionable and are never treated as successful findings", () => {
  const error = createGroqError(413);

  assert.equal(error.statusCode, 502);

  assert.equal(
    error.code,
    "GROQ_REQUEST_TOO_LARGE"
  );

  assert.match(
    error.message,
    /not retried/
  );
});

/* ========================================
   Groq Rate Limit Handling
   ======================================== */

test("Groq 429 errors include retry timing or quota guidance", () => {
  const retryable = createGroqError(429, {
    retryAfter: "12",
    reason: "Request limit reached",
  });

  assert.equal(
    retryable.statusCode,
    429
  );

  assert.match(
    retryable.message,
    /Retry-After: 12/
  );

  assert.match(
    retryable.message,
    /Request limit reached/
  );

  const quota = createGroqError(429);

  assert.match(
    quota.message,
    /check the model's RPM\/TPM and daily quota/i
  );
});

/* ========================================
   Groq Model Compatibility
   ======================================== */

test("Groq GPT-OSS requests use the model-compatible temperature", () => {
  assert.equal(
    getGroqTemperature("openai/gpt-oss-20b"),
    1
  );

  assert.equal(
    getGroqTemperature("openai/gpt-oss-120b"),
    1
  );

  assert.equal(
    getGroqTemperature("llama-3.3-70b-versatile"),
    0.1
  );
});

/* ========================================
   Groq JSON Schema Validation
   ======================================== */

test("Groq GPT-OSS uses a strict review schema to prevent malformed JSON", () => {
  const responseFormat = getGroqResponseFormat(
    "openai/gpt-oss-20b"
  );

  assert.equal(
    responseFormat.type,
    "json_schema"
  );

  assert.equal(
    responseFormat.json_schema.strict,
    true
  );

  assert.equal(
    responseFormat.json_schema.schema.additionalProperties,
    false
  );

  assert.deepEqual(
  responseFormat.json_schema.schema.required,
  [
    "qualityScore",
    "codeQualityScore",
    "securityScore",
    "maintainabilityScore",
    "performanceScore",
    "summary",
    "issues",
    "suggestions",
  ]
);

  assert.deepEqual(
    responseFormat.json_schema.schema.properties.issues.items.properties.lineNumber.type,
    ["integer", "null"]
  );

  assert.deepEqual(
    getGroqResponseFormat(
      "llama-3.3-70b-versatile"
    ),
    {
      type: "json_object",
    }
  );
});

/* ========================================
   Groq Error Message Protection
   ======================================== */

test("Groq 400 errors include bounded provider details without control characters", () => {
  const error = createGroqError(400, {
    reason: "temperature must be 1\r\nfor this model",
  });

  assert.equal(
    error.statusCode,
    502
  );

  assert.match(
    error.message,
    /temperature must be 1 for this model/
  );

  assert.doesNotMatch(
    error.message,
    /[\r\n]/
  );
});

/* ========================================
   Groq SDK Error Extraction
   ======================================== */

test("Groq SDK error details are extracted from its nested API error body", () => {
  const reason = extractGroqErrorReason({
    error: {
      error: {
        message: "temperature must be 1 for this model",
      },
    },
    message: "400 Bad Request",
  });

  assert.equal(
    reason,
    "temperature must be 1 for this model"
  );
});

/* ========================================
   Groq JSON Retry Handling
   ======================================== */

test("Groq retries JSON-schema validation failures once without response formatting", () => {
  const jsonSchemaFormat = getGroqResponseFormat(
    "openai/gpt-oss-20b"
  );

  assert.equal(
    shouldRetryGroqWithoutJsonMode(
      {
        status: 400,
        error: {
          error: {
            message:
              "Failed to validate JSON. Please adjust your prompt.",
          },
        },
      },
      jsonSchemaFormat
    ),
    true
  );

  assert.equal(
    shouldRetryGroqWithoutJsonMode(
      {
        status: 400,
        error: {
          error: {
            message:
              "Generated JSON does not match the expected schema. Error: jsonschema: '' does not validate with /type: expected object, but got array",
          },
        },
      },
      jsonSchemaFormat
    ),
    true
  );

  assert.equal(
    shouldRetryGroqWithoutJsonMode(
      {
        status: 413,
        message: "Request too large",
      },
      jsonSchemaFormat
    ),
    false
  );

  assert.equal(
    shouldRetryGroqWithoutJsonMode(
      {
        status: 400,
        message: "Bad request",
      },
      {
        type: "json_object",
      }
    ),
    false
  );
});

/* ========================================
   Groq Completion Response Extraction
   ======================================== */

test("Groq completion text supports string and text-part responses", () => {
  assert.equal(
    extractGroqCompletionText({
      choices: [
        {
          message: {
            content: ' {"qualityScore": 85} ',
          },
        },
      ],
    }),
    '{"qualityScore": 85}'
  );

  assert.equal(
    extractGroqCompletionText({
      choices: [
        {
          message: {
            content: [
              {
                type: "text",
                text: '{"qualityScore": ',
              },
              {
                type: "text",
                text: "85}",
              },
              {
                type: "image",
                image_url: "omitted",
              },
            ],
          },
        },
      ],
    }),
    '{"qualityScore": 85}'
  );

  assert.equal(
    extractGroqCompletionText({
      choices: [
        {
          message: {
            content: null,
          },
        },
      ],
    }),
    ""
  );
});
