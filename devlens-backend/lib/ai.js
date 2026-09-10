// AI provider switchable hai. Public hosting ke liye default "groq" hai
// (hamesha free, daily quota) - Claude tab use karo jab tumhe pata ho traffic kam hai.

const PROVIDER = process.env.AI_PROVIDER || "groq";

const SYSTEM_PROMPT = `Tum ek senior code reviewer ho. Diye gaye code files ko analyze karo aur SIRF valid JSON return karo, koi extra text nahi, koi markdown fences nahi.

JSON is format mein ho:
{
  "qualityScore": <0-100 number>,
  "issues": [{"filePath": "...", "lineNumber": <number or null>, "severity": "LOW|MEDIUM|HIGH|CRITICAL", "category": "security|code-smell|performance|maintainability", "title": "...", "description": "..."}],
  "suggestions": [{"filePath": "...", "priority": "LOW|MEDIUM|HIGH", "title": "...", "description": "...", "codeSnippet": "..." }]
}

Security anti-patterns (hardcoded secrets, SQL injection, XSS, unsafe eval) ko HIGH ya CRITICAL severity do. Har file ke liye kam se kam ek observation do agar issue mile.`;

function buildFilesText(files) {
  return files.map((f) => `--- FILE: ${f.path} ---\n${f.content.slice(0, 3000)}`).join("\n\n");
}

function parseJsonResponse(text) {
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

// ---------- GROQ (default - free daily quota, fast) ----------
async function analyzeWithGroq(filesText) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: filesText },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq API error: ${res.status}`);
  const data = await res.json();
  return parseJsonResponse(data.choices[0].message.content);
}

// ---------- GEMINI (alternative free option) ----------
async function analyzeWithGemini(filesText) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\n${filesText}` }] }],
    }),
  });
  if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);
  const data = await res.json();
  return parseJsonResponse(data.candidates[0].content.parts[0].text);
}

// ---------- CLAUDE (optional, $5 free credit, not recommended for public hosting) ----------
async function analyzeWithClaude(filesText) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: filesText }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
  const data = await res.json();
  const textBlock = data.content.find((b) => b.type === "text");
  return parseJsonResponse(textBlock.text);
}

export async function analyzeCodeFiles(files) {
  const filesText = buildFilesText(files);
  if (PROVIDER === "claude") return analyzeWithClaude(filesText);
  if (PROVIDER === "gemini") return analyzeWithGemini(filesText);
  return analyzeWithGroq(filesText); // default
}

export async function rateReadme(readmeContent) {
  const prompt = `README ko rate karo 0-100 quality score. SIRF JSON return karo: {"score": <number>, "feedback": "<1-2 line feedback>"}\n\n${readmeContent.slice(0, 5000)}`;
  try {
    if (PROVIDER === "claude") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 500,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      const textBlock = data.content.find((b) => b.type === "text");
      return parseJsonResponse(textBlock.text);
    }

    if (PROVIDER === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      const data = await res.json();
      return parseJsonResponse(data.candidates[0].content.parts[0].text);
    }

    // default: groq
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    return parseJsonResponse(data.choices[0].message.content);
  } catch {
    return { score: 0, feedback: "README not found or analysis failed" };
  }
}
