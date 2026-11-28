import Groq from "groq-sdk";

const PROVIDER = process.env.AI_PROVIDER || "groq";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const MAX_INPUT_TOKENS = 5000;
const MAX_FILE_CHUNK_CHARS = 7000;
const TOKEN_ESTIMATE_CHARS_PER_TOKEN = 2;

const SYSTEM_PROMPT = `You are a senior code reviewer.
Analyze the supplied source excerpts and return only valid JSON.
Do not use Markdown fences or add text outside the JSON object.

Use this JSON format:
{
  "qualityScore": 85,
  "summary": "Concise evidence-based review summary",
  "issues": [{
    "filePath": "src/example.js",
    "lineNumber": 1,
    "severity": "MEDIUM",
    "category": "maintainability",
    "title": "Short finding title",
    "description": "Explain the observed issue",
    "recommendation": "Describe a concrete improvement",
    "evidence": "Exact short source excerpt"
  }],
  "suggestions": [{
    "filePath": "src/example.js",
    "priority": "LOW",
    "title": "Short suggestion title",
    "description": "Describe a useful improvement",
    "codeSnippet": "Optional illustrative code"
  }]
}

Present findings as potential issues, not confirmed vulnerabilities.
Include a file path for every finding.
Include the original source line number only when it can be verified.
The excerpt headers include the original repository line range; use those line
numbers, not positions within an excerpt. Do not invent evidence.`;

function estimateInputTokens(text) {
  return Math.ceil(text.length / TOKEN_ESTIMATE_CHARS_PER_TOKEN);
}

function splitFileIntoSections(file) {
  const lines = file.content.split(/\r?\n/);
  const sections = [];
  let currentLines = [];
  let currentLength = 0;
  let startLine = 1;

  function flush(endLine) {
    if (!currentLines.length) return;
    sections.push(
      {
        path: file.path,
        startLine,
        endLine,
        text: `--- FILE: ${file.path} (original lines ${startLine}-${endLine}) ---\n${currentLines.join("\n")}`,
      }
    );
    currentLines = [];
    currentLength = 0;
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;

    if (line.length > MAX_FILE_CHUNK_CHARS) {
      flush(lineNumber - 1);
      for (let offset = 0; offset < line.length; offset += MAX_FILE_CHUNK_CHARS) {
        sections.push(
          {
            path: file.path,
            startLine: lineNumber,
            endLine: lineNumber,
            text: `--- FILE: ${file.path} (original line ${lineNumber}) ---\n${line.slice(offset, offset + MAX_FILE_CHUNK_CHARS)}`,
          }
        );
      }
      startLine = lineNumber + 1;
      continue;
    }

    const addedLength = line.length + (currentLines.length ? 1 : 0);
    if (currentLength + addedLength > MAX_FILE_CHUNK_CHARS) {
      flush(lineNumber - 1);
      startLine = lineNumber;
    }
    currentLines.push(line);
    currentLength += line.length + (currentLines.length > 1 ? 1 : 0);
  }

  flush(lines.length);
  return sections;
}

function packSections(sections, systemPrompt, promptPrefix) {
  const batches = [];
  let currentSections = [];

  function createPrompt(items) {
    return `${promptPrefix}\n\n${items
      .map((item) => (typeof item === "string" ? item : item.text))
      .join("\n\n")}`;
  }

  function createBatch(items) {
    const prompt = createPrompt(items);
    return {
      prompt,
      sections: items.filter((item) => typeof item !== "string"),
      estimatedInputTokens: estimateInputTokens(`${systemPrompt}\n${prompt}`),
    };
  }

  for (const section of sections) {
    const candidate = createPrompt([...currentSections, section]);
    if (
      currentSections.length &&
      estimateInputTokens(`${systemPrompt}\n${candidate}`) > MAX_INPUT_TOKENS
    ) {
      batches.push(createBatch(currentSections));
      currentSections = [section];
    } else {
      currentSections.push(section);
    }

    const singleSectionPrompt = createPrompt(currentSections);
    if (
      estimateInputTokens(`${systemPrompt}\n${singleSectionPrompt}`) >
      MAX_INPUT_TOKENS
    ) {
      const error = new Error(
        "A source excerpt exceeds the safe AI request budget"
      );
      error.statusCode = 413;
      throw error;
    }
  }

  if (currentSections.length) {
    batches.push(createBatch(currentSections));
  }
  return batches;
}

export function buildAnalysisBatches(files) {
  const sections = files.flatMap(splitFileIntoSections);
  return packSections(
    sections,
    SYSTEM_PROMPT,
    "Review these bounded source excerpts. Return a JSON object matching the required review format."
  );
}

function parseJsonResponse(text) {
  if (!text || typeof text !== "string") {
    throw new Error("AI provider returned an empty response");
  }

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }

    throw new Error("AI provider returned invalid JSON");
  }
}

function getGroqConfig() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model =
    process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;

  if (!apiKey) {
    throw Object.assign(
      new Error("Groq API key is not configured"),
      { statusCode: 500 }
    );
  }

  return { apiKey, model };
}

export function createGroqError(status, { retryAfter, reason } = {}) {
  const messages = {
    401: "Groq authentication failed",
    404: "Configured Groq model was not found",
    500: "Groq service is temporarily unavailable",
    413: "Groq rejected an oversized request. The request was not retried; reduce the analysis batch size and try again.",
  };
  const safeReason = reason?.replace(/[\r\n\t]+/g, " ").slice(0, 200);
  const providerDetail = safeReason
    ? ` Provider detail: ${safeReason}`
    : "";
  const rateLimitMessage =
    status === 429
      ? `Groq rate limit or quota reached.${retryAfter ? ` Retry-After: ${retryAfter}.` : " Check the model's RPM/TPM and daily quota in the Groq Console, then retry later."}${providerDetail}`
      : status === 400
        ? `Groq rejected the request (400). Check the model parameters.${providerDetail}`
        : `${messages[status] || `Groq API request failed (${status})`}${status === 413 ? "" : providerDetail}`;

  return Object.assign(
    new Error(rateLimitMessage),
    {
      statusCode: status === 429 ? 429 : 502,
      code: status === 413 ? "GROQ_REQUEST_TOO_LARGE" : undefined,
    }
  );
}

export function extractGroqErrorReason(error) {
  const responseError = error?.error?.error || error?.error;
  if (typeof responseError?.message === "string") {
    return responseError.message;
  }
  if (typeof error?.message === "string") {
    return error.message;
  }
  return "";
}

export function shouldRetryGroqWithoutJsonMode(error, responseFormat) {
  const reason = extractGroqErrorReason(error);
  return Boolean(
    error?.status === 400 &&
      responseFormat?.type === "json_schema" &&
      /failed to validate json|does not match the expected schema|jsonschema:/i.test(
        reason
      )
  );
}

export function extractGroqCompletionText(completion) {
  const content = completion?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
  }
  return "";
}

export function getGroqTemperature(model) {
  return model.startsWith("openai/gpt-oss-") ? 1 : 0.1;
}

export function getGroqResponseFormat(model) {
  if (!model.startsWith("openai/gpt-oss-")) {
    return { type: "json_object" };
  }

  return {
    type: "json_schema",
    json_schema: {
      name: "devlens_code_review",
      strict: true,
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          qualityScore: { type: "number" },
          summary: { type: "string" },
          issues: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                filePath: { type: "string" },
                lineNumber: { type: ["integer", "null"] },
                severity: {
                  type: "string",
                  enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
                },
                category: {
                  type: "string",
                  enum: [
                    "security",
                    "code-smell",
                    "performance",
                    "maintainability",
                  ],
                },
                title: { type: "string" },
                description: { type: "string" },
                recommendation: { type: "string" },
                evidence: { type: "string" },
              },
              required: [
                "filePath",
                "lineNumber",
                "severity",
                "category",
                "title",
                "description",
                "recommendation",
                "evidence",
              ],
            },
          },
          suggestions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                filePath: { type: "string" },
                priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
                title: { type: "string" },
                description: { type: "string" },
                codeSnippet: { type: "string" },
              },
              required: [
                "filePath",
                "priority",
                "title",
                "description",
                "codeSnippet",
              ],
            },
          },
        },
        required: ["qualityScore", "summary", "issues", "suggestions"],
      },
    },
  };
}

function getRetryDelayMs(headers) {
  const retryAfter = headers?.get("retry-after");
  if (!retryAfter) return null;

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds)) {
    return seconds > 0 && seconds <= 60 ? seconds * 1000 : null;
  }

  const retryAt = Date.parse(retryAfter);
  const delayMs = retryAt - Date.now();
  return delayMs > 0 && delayMs <= 60_000 ? delayMs : null;
}

async function analyzeWithGroq(filesText, systemPrompt, requestInfo) {
  const { apiKey, model } = getGroqConfig();
  const groq = new Groq({ apiKey, maxRetries: 0 });
  const temperature = getGroqTemperature(model);
  const responseFormat = getGroqResponseFormat(model);

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: filesText },
  ];
  console.info(
    "[analysis] AI request phase=%s batch=%d/%d estimated_input_tokens=%d request_bytes=%d",
    requestInfo.phase,
    requestInfo.batchIndex,
    requestInfo.batchCount,
    estimateInputTokens(`${systemPrompt}\n${filesText}`),
    Buffer.byteLength(JSON.stringify({ messages, response_format: responseFormat }))
  );

  const request = (format = responseFormat) => {
    const options = {
      model,
      messages,
      temperature,
    };
    if (model.startsWith("openai/gpt-oss-")) {
      options.reasoning_format = "hidden";
      options.reasoning_effort = "low";
      options.max_completion_tokens = 1024;
    }
    if (format) options.response_format = format;
    return groq.chat.completions.create(options);
  };

  const requestWithRateLimitRetry = async (format = responseFormat) => {
    let retries = 0;
    let totalWaitMs = 0;
    while (true) {
      try {
        return await request(format);
      } catch (error) {
        const retryDelayMs =
          error.status === 429 ? getRetryDelayMs(error.headers) : null;
        if (
          retryDelayMs === null ||
          retries >= 3 ||
          totalWaitMs + retryDelayMs > 60_000
        ) {
          throw error;
        }

        retries += 1;
        totalWaitMs += retryDelayMs;
        console.warn(
          "[analysis] Groq rate limit response; retrying this batch (%d/3) after %d ms",
          retries,
          retryDelayMs
        );
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }
  };

  let completion;
  let usedPromptOnlyFallback = false;
  try {
    completion = await requestWithRateLimitRetry();
  } catch (error) {
    if (shouldRetryGroqWithoutJsonMode(error, responseFormat)) {
      console.warn(
        "[analysis] Groq rejected strict JSON formatting; retrying this batch once with prompt-only JSON formatting"
      );
      try {
        completion = await requestWithRateLimitRetry(null);
        usedPromptOnlyFallback = true;
      } catch (fallbackError) {
        if (fallbackError.status) {
          throw createGroqError(fallbackError.status, {
            retryAfter: fallbackError.headers?.get("retry-after"),
            reason: extractGroqErrorReason(fallbackError),
          });
        }
        throw fallbackError;
      }
    } else {
      if (error.status) {
        throw createGroqError(error.status, {
          retryAfter: error.headers?.get("retry-after"),
          reason: extractGroqErrorReason(error),
        });
      } else {
        throw error;
      }
    }
  }

  let content = extractGroqCompletionText(completion);
  if (
    !content &&
    !usedPromptOnlyFallback &&
    responseFormat?.type === "json_schema"
  ) {
    console.warn(
      "[analysis] Groq returned no text for strict JSON output; retrying this batch once without response formatting"
    );
    try {
      completion = await requestWithRateLimitRetry(null);
      usedPromptOnlyFallback = true;
      content = extractGroqCompletionText(completion);
    } catch (fallbackError) {
      if (fallbackError.status) {
        throw createGroqError(fallbackError.status, {
          retryAfter: fallbackError.headers?.get("retry-after"),
          reason: extractGroqErrorReason(fallbackError),
        });
      }
      throw fallbackError;
    }
  }
  if (!content) {
    const finishReason = completion.choices?.[0]?.finish_reason || "unknown";
    console.error(
      "[analysis] Groq returned no text model=%s finish_reason=%s",
      model,
      finishReason
    );
    throw new Error(
      `Groq returned an empty response (finish reason: ${finishReason})`
    );
  }
  return parseJsonResponse(content);
}

async function analyzeWithGemini(filesText, systemPrompt) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey || apiKey === "replace_with_your_Gemini_API_key") {
    throw Object.assign(
      new Error("Gemini API key is not configured. Set GEMINI_API_KEY in the backend .env."),
      { statusCode: 500 }
    );
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const options = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: `${systemPrompt}\n\n${filesText}` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
        maxOutputTokens: 4096,
      },
    }),
  };

  let response = await fetch(url, options);
  const retryDelayMs =
    response.status === 429 ? getRetryDelayMs(response.headers) : null;

  if (retryDelayMs !== null) {
    console.warn(
      "[analysis] Gemini rate limit response; retrying this batch once after %d ms",
      retryDelayMs
    );
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    response = await fetch(url, options);
  }

  if (!response.ok) {
    const retryAfter = response.headers.get("retry-after");
    const statusCode = response.status === 429 ? 429 : 502;
    const message =
      response.status === 429
        ? `Gemini rate limit or quota reached.${retryAfter ? ` Retry-After: ${retryAfter}.` : " Check Google AI Studio quota and retry later."}`
        : response.status === 413
          ? "Gemini rejected an oversized request. The request was not retried."
          : `Gemini API request failed (${response.status})`;
    throw Object.assign(new Error(message), { statusCode });
  }

  const data = await response.json();
  const text =
    data.candidates?.[0]?.content?.parts?.[0]?.text;

  return parseJsonResponse(text);
}

async function analyzeWithClaude(filesText, systemPrompt) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    throw new Error("Anthropic API key is not configured");
  }

  const response = await fetch(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 4096,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: filesText,
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  const data = await response.json();
  const textBlock = data.content.find(
    (block) => block.type === "text"
  );

  return parseJsonResponse(textBlock?.text);
}

async function requestAI(prompt, systemPrompt, requestInfo) {
  if (PROVIDER === "claude") {
    return analyzeWithClaude(prompt, systemPrompt);
  }

  if (PROVIDER === "gemini") {
    return analyzeWithGemini(prompt, systemPrompt);
  }

  return analyzeWithGroq(prompt, systemPrompt, requestInfo);
}

function normalizeIssue(issue, filesByPath, sourceRanges) {
  const filePath = issue.filePath || issue.file;
  const file = filesByPath.get(filePath);
  if (!file) return null;

  const lineNumber = Number(issue.lineNumber ?? issue.line);
  const lines = file.content.split(/\r?\n/);
  const lineWasInPrompt = sourceRanges.some(
    (range) =>
      range.path === filePath &&
      Number.isInteger(lineNumber) &&
      lineNumber >= range.startLine &&
      lineNumber <= range.endLine
  );
  const hasValidLine =
    lineWasInPrompt &&
    Number.isInteger(lineNumber) &&
    lineNumber >= 1 &&
    lineNumber <= lines.length;

  return {
    ...issue,
    filePath,
    lineNumber: hasValidLine ? lineNumber : null,
    evidence: hasValidLine ? lines[lineNumber - 1].slice(0, 500) : "",
  };
}

export async function analyzeCodeFiles(files) {
  const nonEmptyFiles = files.filter(
    (file) => typeof file.content === "string" && file.content.trim()
  );
  if (!nonEmptyFiles.length) {
    const error = new Error("No readable source files are available to analyze");
    error.statusCode = 422;
    throw error;
  }

  const batches = buildAnalysisBatches(nonEmptyFiles);
  if (!batches.length) {
    const error = new Error("No readable source excerpts are available to analyze");
    error.statusCode = 422;
    throw error;
  }
  const totalSourceBytes = nonEmptyFiles.reduce(
    (total, file) => total + Buffer.byteLength(file.content, "utf8"),
    0
  );
  console.info(
    "[analysis] source_files=%d source_bytes=%d ai_batches=%d",
    nonEmptyFiles.length,
    totalSourceBytes,
    batches.length
  );

  const batchResults = [];
  for (let index = 0; index < batches.length; index += 1) {
    const batch = batches[index];
    const result = await requestAI(batch.prompt, SYSTEM_PROMPT, {
      phase: "source-review",
      batchIndex: index + 1,
      batchCount: batches.length,
    });
    batchResults.push({ ...result, sourceRanges: batch.sections });
  }

  const summary = batchResults
    .map((result, index) => {
      if (typeof result.summary !== "string" || !result.summary.trim()) {
        throw new Error(
          `AI provider returned no summary for source batch ${index + 1}`
        );
      }
      return result.summary.trim();
    })
    .join("\n\n");

  const filesByPath = new Map(nonEmptyFiles.map((file) => [file.path, file]));
  const issues = batchResults.flatMap((result) =>
    (Array.isArray(result.issues) ? result.issues : [])
      .map((issue) =>
        normalizeIssue(issue, filesByPath, result.sourceRanges)
      )
      .filter(Boolean)
  );
  const suggestions = batchResults.flatMap((result) =>
    Array.isArray(result.suggestions) ? result.suggestions : []
  );
  const batchScores = batchResults
    .map((result) => Number(result.qualityScore ?? result.overallScore))
    .filter((score) => Number.isFinite(score) && score >= 0 && score <= 100);
  if (!batchScores.length) {
    throw new Error("AI provider returned no valid source-batch scores");
  }
  const averageBatchScore = Math.round(
    batchScores.reduce((total, score) => total + score, 0) / batchScores.length
  );
  const recommendations = [
    ...new Set(
      batchResults.flatMap((result) =>
        Array.isArray(result.recommendations) ? result.recommendations : []
      )
    ),
  ];

  return {
    qualityScore: averageBatchScore,
    summary,
    recommendations,
    issues,
    suggestions,
    analysisStats: {
      batchCount: batches.length,
      requestCount: batches.length,
    },
  };
}

export async function rateReadme(readmeContent) {
  const prompt =
    "Rate this README from 0-100 for quality. " +
    'Return only JSON: {"score": <number>, "feedback": "<brief feedback>"}\n\n' +
    readmeContent.slice(0, 5000);

  try {
    if (PROVIDER === "claude") {
      const response = await fetch(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-6",
            max_tokens: 500,
            messages: [
              {
                role: "user",
                content: prompt,
              },
            ],
          }),
        }
      );

      const data = await response.json();
      const textBlock = data.content.find(
        (block) => block.type === "text"
      );

      return parseJsonResponse(textBlock?.text);
    }

    if (PROVIDER === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY;
      const url =
        `https://generativelanguage.googleapis.com/v1beta/models` +
        `/gemini-2.0-flash:generateContent?key=${apiKey}`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      });

      const data = await response.json();
      const text =
        data.candidates?.[0]?.content?.parts?.[0]?.text;

      return parseJsonResponse(text);
    }

    const { apiKey, model } = getGroqConfig();
    const groq = new Groq({ apiKey });

    const completion =
      await groq.chat.completions.create({
        model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.1,
        response_format: { type: "json_object" },
      });

    const content =
      completion.choices?.[0]?.message?.content;

    return parseJsonResponse(content);
  } catch {
    return {
      score: 0,
      feedback: "README not found or analysis failed",
    };
  }
}
