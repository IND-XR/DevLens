
import {
  detectLanguage,
  classifyFile,
  getFileExtension,
  createContentHash,
} from "../lib/github.js";

/* ========================================
   Analysis Configuration
   ======================================== */

const MAX_FUNCTIONS_PER_FILE = 150;
const MAX_CLASSES_PER_FILE = 75;
const MAX_IMPORTS_PER_FILE = 150;
const MAX_EXPLANATIONS_PER_FILE = 100;

const CONTROL_KEYWORDS = new Set([
  "if", "else", "for", "while", "switch",
  "catch", "return", "throw", "new",
  "sizeof", "typeof", "await", "yield",
  "with", "match", "when", "foreach",
  "synchronized", "assert", "super",
  "require", "import", "export",
]);

/* ========================================
   Language Groups
   ======================================== */

const JS_LANGUAGES = new Set([
  "JavaScript",
  "TypeScript",
]);

const C_STYLE_LANGUAGES = new Set([
  "Java",
  "C",
  "C++",
  "C/C++",
  "C#",
  "Kotlin",
  "Swift",
  "Go",
  "Rust",
  "PHP",
  "Dart",
  "Scala",
  "Solidity",
  "Objective-C",
  "Objective-C++",
  "Groovy",
  "Zig",
  "Vyper",
]);

const HASH_COMMENT_LANGUAGES = new Set([
  "Python",
  "Ruby",
  "Shell",
  "Perl",
  "R",
  "Julia",
  "PowerShell",
  "Makefile",
  "Dockerfile",
  "YAML",
  "TOML",
  "Terraform",
]);

/* ========================================
   Utility Functions
   ======================================== */

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function getFilename(path) {
  return String(path || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop();
}

function splitLines(content) {
  if (!content) return [];

  const lines = String(content).split(/\r\n|\n|\r/);

  if (lines[lines.length - 1] === "") {
    lines.pop();
  }

  return lines;
}

function getIndentation(line) {
  const indentation = line.match(/^\s*/)?.[0] || "";

  return indentation.replace(/\t/g, "    ").length;
}

function escapeRegex(value) {
  return String(value).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function normalizeName(value) {
  return String(value || "").trim();
}

/* ========================================
   Source Masking

   Removes common strings and comments
   while preserving line positions.

   This is a lightweight lexical heuristic,
   not a complete language parser.
   ======================================== */

export function maskSource(content, language) {  
  const source = String(content || "");

  const hashComments =
    HASH_COMMENT_LANGUAGES.has(language);

  const slashComments =
    JS_LANGUAGES.has(language) ||
    C_STYLE_LANGUAGES.has(language);

  let result = "";
  let quote = null;
  let blockComment = false;
  let lineComment = false;

  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    const next = source[index + 1];

    if (char === "\n" || char === "\r") {
      result += char;
      lineComment = false;

      if (quote === "'" || quote === '"') {
        quote = null;
      }

      continue;
    }

    if (lineComment) {
      result += " ";
      continue;
    }

    if (blockComment) {
      if (char === "*" && next === "/") {
        result += "  ";
        index++;
        blockComment = false;
      } else {
        result += " ";
      }

      continue;
    }

    if (quote) {
      if (char === "\\") {
        result += " ";

        if (
          next !== undefined &&
          next !== "\n" &&
          next !== "\r"
        ) {
          result += " ";
          index++;
        }

        continue;
      }

      if (char === quote) {
        quote = null;
      }

      result += " ";
      continue;
    }

    if (
      slashComments &&
      char === "/" &&
      next === "/"
    ) {
      lineComment = true;
      result += "  ";
      index++;
      continue;
    }

    if (
      slashComments &&
      char === "/" &&
      next === "*"
    ) {
      blockComment = true;
      result += "  ";
      index++;
      continue;
    }

    if (hashComments && char === "#") {
      lineComment = true;
      result += " ";
      continue;
    }

    if (
      language === "SQL" &&
      char === "-" &&
      next === "-"
    ) {
      lineComment = true;
      result += "  ";
      index++;
      continue;
    }

    if (
      char === "'" ||
      char === '"' ||
      (char === "`" && JS_LANGUAGES.has(language))
    ) {
      quote = char;
      result += " ";
      continue;
    }

    result += char;
  }

  return result;
}

/* ========================================
   Code Metrics
   ======================================== */

export function calculateCodeMetrics(
  content,
  language
) {
  const lines = splitLines(content);

  let blankLines = 0;
  let commentLines = 0;
  let codeLines = 0;
  let inBlockComment = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      blankLines++;
      continue;
    }

    if (inBlockComment) {
      commentLines++;

      if (
        trimmed.includes("*/") ||
        trimmed.includes("-->")
      ) {
        inBlockComment = false;
      }

      continue;
    }

    if (
      trimmed.startsWith("/*") ||
      trimmed.startsWith("<!--")
    ) {
      commentLines++;

      if (
        !trimmed.includes("*/") &&
        !trimmed.includes("-->")
      ) {
        inBlockComment = true;
      }

      continue;
    }

    const isComment =
      trimmed.startsWith("//") ||
      (
        HASH_COMMENT_LANGUAGES.has(language) &&
        trimmed.startsWith("#")
      ) ||
      (
        language === "SQL" &&
        trimmed.startsWith("--")
      );

    if (isComment) {
      commentLines++;
    } else {
      codeLines++;
    }
  }

  return {
    totalLines: lines.length,
    codeLines,
    commentLines,
    blankLines,
    functionCount: 0,
    classCount: 0,
    cyclomaticComplexity: null,
  };
}

/* ========================================
   Approximate Complexity
   ======================================== */

export function estimateComplexity(
  content,
  language
) {
  if (
    !JS_LANGUAGES.has(language) &&
    !C_STYLE_LANGUAGES.has(language) &&
    !["Python", "Ruby"].includes(language)
  ) {
    return {
      cyclomatic: null,
      cognitive: null,
    };
  }

  const source = maskSource(content, language);

  const decisions = source.match(
    /\b(if|elif|elseif|for|foreach|while|case|catch|except)\b|&&|\|\|/g
  ) || [];

  const pythonDecisions =
    language === "Python"
      ? source.match(/\b(and|or)\b/g) || []
      : [];

  return {
    cyclomatic:
      1 + decisions.length + pythonDecisions.length,

    cognitive: null,
  };
}

/* ========================================
   Function Boundary Detection
   ======================================== */

function findBraceEnd(lines, startIndex) {
  let depth = 0;
  let started = false;

  for (
    let index = startIndex;
    index < lines.length;
    index++
  ) {
    for (const char of lines[index]) {
      if (char === "{") {
        depth++;
        started = true;
      }

      if (char === "}" && started) {
        depth--;

        if (depth === 0) {
          return index + 1;
        }
      }
    }

    if (!started && index > startIndex + 8) {
      return null;
    }

    if (!started && lines[index].includes(";")) {
      return null;
    }
  }

  return null;
}

function findIndentationEnd(lines, startIndex) {
  const indentation = getIndentation(
    lines[startIndex]
  );

  let end = startIndex + 1;

  for (
    let index = startIndex + 1;
    index < lines.length;
    index++
  ) {
    if (!lines[index].trim()) {
      continue;
    }

    if (getIndentation(lines[index]) <= indentation) {
      break;
    }

    end = index + 1;
  }

  return end;
}

/* ========================================
   Parameter Extraction
   ======================================== */

function splitParameters(value) {
  const parameters = [];

  let current = "";
  let depth = 0;
  let quote = null;

  for (const char of String(value || "")) {
    if (quote) {
      current += char;

      if (char === quote) quote = null;

      continue;
    }

    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }

    if ("([{<".includes(char)) {
      depth++;
    }

    if (")]}>" .includes(char)) {
      depth = Math.max(0, depth - 1);
    }

    if (char === "," && depth === 0) {
      parameters.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  if (current.trim()) {
    parameters.push(current.trim());
  }

  return parameters;
}

function extractParameters(signature, language) {
  const match = String(signature || "")
    .match(/\(([^()]*)\)/);

  if (!match) return [];

  return splitParameters(match[1])
    .filter((item) => item !== "void")
    .map((item) => {
      const equalIndex = item.indexOf("=");

      const declaration =
        equalIndex >= 0
          ? item.slice(0, equalIndex).trim()
          : item.trim();

      const defaultValue =
        equalIndex >= 0
          ? item.slice(equalIndex + 1).trim()
          : undefined;

      let name = declaration;
      let type;

      if (
        JS_LANGUAGES.has(language) ||
        ["Python", "Rust", "Kotlin", "Swift"]
          .includes(language)
      ) {
        const colonIndex = declaration.indexOf(":");

        if (colonIndex >= 0) {
          name = declaration.slice(0, colonIndex);
          type = declaration.slice(colonIndex + 1).trim();
        }
      } else if (language === "Go") {
        const parts = declaration.split(/\s+/);

        if (parts.length > 1) {
          name = parts[0];
          type = parts.slice(1).join(" ");
        }
      } else {
        const parts = declaration.split(/\s+/);

        if (parts.length > 1) {
          name = parts.pop();
          type = parts.join(" ");
        }
      }

      return {
        name: name.trim().replace(/\?$/, ""),
        type,
        defaultValue,
        required:
          equalIndex < 0 &&
          !name.includes("?") &&
          !name.startsWith("...") &&
          !name.startsWith("*"),
      };
    });
}

/* ========================================
   Function Declaration Detection
   ======================================== */

function detectFunctionDeclaration(
  line,
  language
) {
  const text = line.trim();

  let match;

  // Python
  if (language === "Python") {
    match = text.match(
      /^(async\s+)?def\s+([A-Za-z_]\w*)\s*\(/
    );

    if (match) {
      return {
        name: match[2],
        kind: "function",
        isAsync: Boolean(match[1]),
      };
    }

    return null;
  }

  // JavaScript and TypeScript
  if (JS_LANGUAGES.has(language)) {
    match = text.match(
      /^(?:export\s+)?(?:default\s+)?(async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)\s*\(/
    );

    if (match) {
      return {
        name: match[2],
        kind: "function",
        isAsync: Boolean(match[1]),
      };
    }

    match = text.match(
      /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(async\s+)?(?:\([^)]*\)|[\w$]+)\s*(?::[^=]+)?=>/
    );

    if (match) {
      return {
        name: match[1],
        kind: "arrow-function",
        isAsync: Boolean(match[2]),
      };
    }

    match = text.match(
      /^(?:public\s+|private\s+|protected\s+|static\s+)*(async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{}]+)?\s*\{/
    );

    if (
      match &&
      !CONTROL_KEYWORDS.has(match[2])
    ) {
      return {
        name: match[2],
        kind:
          match[2] === "constructor"
            ? "constructor"
            : "method",
        isAsync: Boolean(match[1]),
      };
    }

    return null;
  }

  // Go
  if (language === "Go") {
    match = text.match(
      /^func\s+(?:\([^)]*\)\s+)?([A-Za-z_]\w*)\s*\(/
    );
  }

  // Rust
  else if (language === "Rust") {
    match = text.match(
      /^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?(?:unsafe\s+)?fn\s+([A-Za-z_]\w*)/
    );
  }

  // Kotlin
  else if (language === "Kotlin") {
    match = text.match(
      /^(?:(?:public|private|protected|internal|override|suspend|inline)\s+)*fun\s+(?:<[^>]+>\s*)?([A-Za-z_]\w*)\s*\(/
    );
  }

  // Swift
  else if (language === "Swift") {
    match = text.match(
      /^(?:(?:public|private|internal|static|override|mutating)\s+)*func\s+([A-Za-z_]\w*)\s*\(/
    );
  }

  // PHP
  else if (language === "PHP") {
    match = text.match(
      /^(?:(?:public|private|protected|static|final)\s+)*function\s+&?\s*([A-Za-z_]\w*)\s*\(/
    );
  }

  // Ruby
  else if (language === "Ruby") {
    match = text.match(
      /^def\s+(?:self\.)?([A-Za-z_]\w*[!?=]?)/
    );
  }

  // Scala
  else if (language === "Scala") {
    match = text.match(
      /^(?:(?:private|protected|override|final)\s+)*def\s+([A-Za-z_]\w*)/
    );
  }

  // Solidity
  else if (language === "Solidity") {
    match = text.match(
      /^function\s+([A-Za-z_]\w*)\s*\(/
    );
  }

  // Shell
  else if (language === "Shell") {
    match = text.match(
      /^(?:function\s+)?([A-Za-z_]\w*)\s*\(\s*\)\s*\{/
    );
  }

  // Lua
  else if (language === "Lua") {
    match = text.match(
      /^(?:local\s+)?function\s+([\w.:]+)\s*\(/
    );
  }

  // Java, C, C++, C#, Dart and similar
  else if (C_STYLE_LANGUAGES.has(language)) {
    match = text.match(
      /^(?:(?:public|private|protected|static|final|virtual|override|abstract|inline|extern|async|unsafe|const|constexpr|synchronized|internal|sealed)\s+)*(?:[\w:<>,\[\].*&?]+\s+)+([A-Za-z_]\w*)\s*\([^;]*\)\s*(?:const\s*)?(?:throws\s+[\w.,\s]+)?\s*\{/
    );
  }

  if (
    match &&
    !CONTROL_KEYWORDS.has(match[1])
  ) {
    return {
      name: match[1],
      kind: "function",
      isAsync: /\b(async|suspend)\b/.test(text),
    };
  }

  return null;
}

/* ========================================
   Function Return Type Detection
   ======================================== */

function extractReturnType(signature, language) {
  const text = String(signature || "");

  if (["Python", "Rust"].includes(language)) {
    return text.match(/->\s*([^:{]+)\s*[:{]/)
      ?.[1]?.trim();
  }

  if (
    ["TypeScript", "Kotlin", "Swift"]
      .includes(language)
  ) {
    return text.match(/\)\s*:\s*([^={]+)/)
      ?.[1]?.trim();
  }

  return undefined;
}

/* ========================================
   Function Visibility
   ======================================== */

function detectVisibility(signature) {
  const match = String(signature || "")
    .match(/\b(public|private|protected|internal)\b/);

  return match?.[1];
}

/* ========================================
   Function Call Detection
   ======================================== */

function extractFunctionCalls(
  content,
  language,
  ownName
) {
  const masked = maskSource(content, language);

  const matches = [
    ...masked.matchAll(
      /\b([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/g
    ),
  ];

  return unique(
    matches
      .map((match) => match[1])
      .filter((name) => {
        const last = name.split(".").pop();

        return (
          name !== ownName &&
          !CONTROL_KEYWORDS.has(last)
        );
      })
  ).slice(0, 100);
}

/* ========================================
   Function Side Effects
   ======================================== */

function detectSideEffects(content, language) {
  const source = maskSource(content, language);

  const effects = [];

  if (
    /\b(fetch|axios|requests|httpClient|HttpClient)\b/
      .test(source)
  ) {
    effects.push("Possible network interaction");
  }

  if (
    /\b(writeFile|appendFile|unlink|FileWriter|fwrite)\b/
      .test(source)
  ) {
    effects.push("Possible filesystem modification");
  }

  if (
    /\b(insertOne|insertMany|updateOne|deleteOne|save|commit)\s*\(/
      .test(source)
  ) {
    effects.push("Possible persistent data modification");
  }

  if (
    /\b(console\.log|print|println|printf|logger\.)/
      .test(source)
  ) {
    effects.push("Possible logging or console output");
  }

  if (
    /\b(localStorage|sessionStorage)\.setItem\s*\(/
      .test(source)
  ) {
    effects.push("Possible browser storage modification");
  }

  return effects;
}

/* ========================================
   Function Extraction
   ======================================== */

export function extractFunctions(
  content,
  language
) {
  const lines = splitLines(content);

  const maskedLines = splitLines(
    maskSource(content, language)
  );

  const functions = [];

  for (
    let index = 0;
    index < lines.length;
    index++
  ) {
    if (
      functions.length >= MAX_FUNCTIONS_PER_FILE
    ) {
      break;
    }

    const declaration = detectFunctionDeclaration(
      maskedLines[index] || "",
      language
    );

    if (!declaration) continue;

    const signature = lines[index].trim();

    let endLine = null;

    if (language === "Python") {
      endLine = findIndentationEnd(
        maskedLines,
        index
      );
    } else if (
      language !== "Ruby" &&
      language !== "Lua"
    ) {
      endLine = findBraceEnd(
        maskedLines,
        index
      );
    }

    const functionContent =
      endLine !== null
        ? lines.slice(index, endLine).join("\n")
        : signature;

    const body =
      endLine !== null
        ? lines.slice(index + 1, endLine).join("\n")
        : "";

    functions.push({
      name: declaration.name,

      qualifiedName: declaration.name,

      kind: declaration.kind,

      language,

      signature,

      startLine: index + 1,

      endLine,

      parameters: extractParameters(
        signature,
        language
      ),

      returnType: extractReturnType(
        signature,
        language
      ),

      isAsync: declaration.isAsync,

      visibility: detectVisibility(signature),

      dependencies: [],

      calls: extractFunctionCalls(
        body,
        language,
        declaration.name
      ),

      calledBy: [],

      sideEffects: detectSideEffects(
        body,
        language
      ),

      complexity:
        endLine !== null
          ? estimateComplexity(
              functionContent,
              language
            )
          : {
              cyclomatic: null,
              cognitive: null,
            },

      executionSteps: [],

      improvements: [],
    });
  }

  return functions;
}

/* ========================================
   Class and Interface Detection
   ======================================== */

export function extractClasses(
  content,
  language,
  functions = []
) {
  const lines = splitLines(content);

  const maskedLines = splitLines(
    maskSource(content, language)
  );

  const classes = [];

  for (
    let index = 0;
    index < maskedLines.length;
    index++
  ) {
    if (classes.length >= MAX_CLASSES_PER_FILE) {
      break;
    }

    const text = maskedLines[index].trim();

    let match = text.match(
      /^(?:(?:export|default|public|private|protected|abstract|final|sealed|open|data|internal|static|partial|pub)\s+)*(class|interface|struct|trait|enum|record|contract|protocol)\s+([A-Za-z_$][\w$]*)/
    );

    if (!match && language === "Go") {
      const goMatch = text.match(
        /^type\s+([A-Za-z_]\w*)\s+(struct|interface)\b/
      );

      if (goMatch) {
        match = [
          goMatch[0],
          goMatch[2],
          goMatch[1],
        ];
      }
    }

    if (!match) continue;

    const kind = match[1];
    const name = match[2];

    let endLine = null;

    if (language === "Python") {
      endLine = findIndentationEnd(
        maskedLines,
        index
      );
    } else if (language !== "Ruby") {
      endLine = findBraceEnd(
        maskedLines,
        index
      );
    }

    const declaration = lines[index].trim();

    const extendsMatch = declaration.match(
      /\bextends\s+([^{]+?)(?:\bimplements\b|{|$)/
    );

    const implementsMatch = declaration.match(
      /\bimplements\s+([^{]+)/
    );

    let inherited = extendsMatch
      ? extendsMatch[1].split(",").map(
          (value) => value.trim()
        )
      : [];

    if (language === "Python") {
      inherited = splitParameters(
        declaration.match(/\(([^)]*)\)/)?.[1]
      );
    }

    const methods =
      endLine === null
        ? []
        : functions
            .filter(
              (fn) =>
                fn.startLine > index + 1 &&
                fn.startLine <= endLine
            )
            .map((fn) => ({
              ...fn,

              className: name,

              qualifiedName: `${name}.${fn.name}`,

              kind:
                fn.name === "constructor" ||
                fn.name === "__init__"
                  ? "constructor"
                  : "method",
            }));

    classes.push({
      name,

      kind,

      language,

      startLine: index + 1,

      endLine,

      extends: inherited,

      implements: implementsMatch
        ? implementsMatch[1]
            .split(",")
            .map((value) => value.trim())
        : [],

      properties: [],

      methods,

      responsibilities: [],

      designPatterns: [],

      improvements: [],
    });
  }

  return classes;
}

/* ========================================
   Import and Dependency Extraction
   ======================================== */

export function extractImports(
  content,
  language
) {
  const lines = splitLines(content);

  const imports = [];

  function addImport(source, line, symbols = []) {
    if (!source) return;

    imports.push({
      name: source,

      source,

      line,

      type:
        source.startsWith(".") ||
        source.startsWith("/")
          ? "relative"
          : "unresolved",

      importedSymbols: symbols,
    });
  }

  lines.forEach((line, index) => {
    if (imports.length >= MAX_IMPORTS_PER_FILE) {
      return;
    }

    const text = line.trim();

    let match;

    // JavaScript and TypeScript
    if (JS_LANGUAGES.has(language)) {
      match = text.match(
        /^import\s+(.+?)\s+from\s+["']([^"']+)["']/
      );

      if (match) {
        addImport(
          match[2],
          index + 1,
          match[1]
            .replace(/[{}]/g, "")
            .split(",")
            .map((item) => item.trim())
        );
      }

      match = text.match(
        /^import\s+["']([^"']+)["']/
      );

      if (match) {
        addImport(match[1], index + 1);
      }

      for (const item of text.matchAll(
        /\b(?:require|import)\s*\(\s*["']([^"']+)["']\s*\)/g
      )) {
        addImport(item[1], index + 1);
      }
    }

    // Python
    else if (language === "Python") {
      match = text.match(
        /^from\s+([\w.]+)\s+import\s+(.+)/
      );

      if (match) {
        addImport(
          match[1],
          index + 1,
          match[2]
            .replace(/[()]/g, "")
            .split(",")
            .map((item) => item.trim())
        );
      } else {
        match = text.match(/^import\s+(.+)/);

        if (match) {
          for (const item of match[1].split(",")) {
            addImport(
              item.trim().split(/\s+as\s+/)[0],
              index + 1
            );
          }
        }
      }
    }

    // Java, Kotlin, Scala
    else if (
      ["Java", "Kotlin", "Scala"].includes(language)
    ) {
      match = text.match(
        /^import\s+(?:static\s+)?([\w.*]+)/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // C and C++
    else if (
      ["C", "C++", "C/C++"].includes(language)
    ) {
      match = text.match(
        /^#\s*include\s*[<"]([^>"]+)[>"]/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // C#
    else if (language === "C#") {
      match = text.match(
        /^(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // Rust
    else if (language === "Rust") {
      match = text.match(
        /^(?:pub\s+)?use\s+([^;]+)/
      );

      if (match) {
        addImport(match[1].trim(), index + 1);
      }
    }

    // Go
    else if (language === "Go") {
      match = text.match(
        /^import\s+(?:\w+\s+)?["']([^"']+)["']/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // PHP
    else if (language === "PHP") {
      match = text.match(/^use\s+([^;]+);/);

      if (match) {
        addImport(match[1].trim(), index + 1);
      }

      match = text.match(
        /^(?:require|include)(?:_once)?\s*\(?\s*["']([^"']+)["']/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // Ruby
    else if (language === "Ruby") {
      match = text.match(
        /^require(?:_relative)?\s+["']([^"']+)["']/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // Dart and Solidity
    else if (
      ["Dart", "Solidity"].includes(language)
    ) {
      match = text.match(
        /^import\s+["']([^"']+)["']/
      );

      if (match) {
        addImport(match[1], index + 1);
      }
    }

    // Swift
    else if (language === "Swift") {
      match = text.match(/^import\s+([\w.]+)/);

      if (match) {
        addImport(match[1], index + 1);
      }
    }
  });

  const seen = new Set();

  return imports
    .filter((item) => {
      const key = `${item.source}:${item.line}`;

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    })
    .slice(0, MAX_IMPORTS_PER_FILE);
}

/* ========================================
   Export Detection
   ======================================== */

export function extractExports(
  content,
  language
) {
  const exports = [];

  const lines = splitLines(content);

  for (const line of lines) {
    const text = line.trim();

    if (JS_LANGUAGES.has(language)) {
      const declaration = text.match(
        /^export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\s+([\w$]+)/
      );

      if (declaration) {
        exports.push(declaration[1]);
      }

      const named = text.match(
        /^export\s*\{([^}]+)\}/
      );

      if (named) {
        exports.push(
          ...named[1].split(",").map(
            (item) => item.trim()
          )
        );
      }

      const commonJS = text.match(
        /^(?:module\.)?exports\.([\w$]+)\s*=/
      );

      if (commonJS) {
        exports.push(commonJS[1]);
      }

      if (/^module\.exports\s*=/.test(text)) {
        exports.push("module.exports");
      }

      if (/^export\s+default\b/.test(text)) {
        exports.push("default");
      }
    }

    if (language === "Rust") {
      const match = text.match(
        /^pub\s+(?:async\s+)?(?:fn|struct|enum|trait|mod)\s+(\w+)/
      );

      if (match) exports.push(match[1]);
    }
  }

  return unique(exports);
}

/* ========================================
   Programming Concept Detection

   These are source-pattern indicators,
   not verified semantic classifications.
   ======================================== */

export function detectConcepts(
  content,
  language
) {
  const source = maskSource(content, language);

  const concepts = [];

  const patterns = [
    {
      name: "Object-Oriented Programming",
      pattern: /\b(class|interface|struct)\s+\w+/,
    },
    {
      name: "Inheritance",
      pattern: /\b(extends|implements|override)\b/,
    },
    {
      name: "Asynchronous Programming",
      pattern: /\b(async|await|Promise|suspend)\b/,
    },
    {
      name: "Exception Handling",
      pattern: /\b(try|catch|except|finally|throw|raise)\b/,
    },
    {
      name: "Functional Programming",
      pattern: /\.(map|filter|reduce|flatMap)\s*\(/,
    },
    {
      name: "Conditional Logic",
      pattern: /\b(if|else|switch|match|when)\b/,
    },
    {
      name: "Iteration",
      pattern: /\b(for|while|foreach)\b/,
    },
    {
      name: "Generics or Templates",
      pattern: /\b(template|ArrayList|List|Map|Optional)\s*</,
    },
    {
      name: "Concurrent Programming",
      pattern: /\b(Thread|ExecutorService|goroutine|Mutex|Semaphore)\b/,
    },
    {
      name: "Database Interaction",
      pattern: /\b(SELECT|INSERT|UPDATE|DELETE|mongoose|cursor|sequelize|prisma)\b/i,
    },
    {
      name: "HTTP Communication",
      pattern: /\b(fetch|axios|HttpClient|requests|httpClient)\b/,
    },
    {
      name: "Memory Management",
      pattern: /\b(malloc|calloc|realloc|free)\s*\(/,
    },
  ];

  for (const item of patterns) {
    if (item.pattern.test(source)) {
      concepts.push(item.name);
    }
  }

  if (
    JS_LANGUAGES.has(language) &&
    /\b(useState|useEffect|useMemo|useContext)\s*\(/
      .test(source)
  ) {
    concepts.push("React Hooks");
  }

  if (
    language === "Python" &&
    /\b(import|from)\s+(numpy|pandas|torch|tensorflow|sklearn)\b/
      .test(source)
  ) {
    concepts.push("Data Science or Machine Learning");
  }

  if (
    language === "Java" &&
    /@(RestController|Service|Repository|Autowired)\b/
      .test(source)
  ) {
    concepts.push("Spring Framework Annotations");
  }

  return unique(concepts);
}

/* ========================================
   Static File Purpose
   ======================================== */

function describeFileRole(role) {
  const descriptions = {
    "entry-point":
      "Possible application startup or entry-point file.",

    controller:
      "Possible request-handling or controller module.",

    route:
      "Possible application route definitions.",

    service:
      "Possible business logic or application service.",

    model:
      "Possible data model or schema definitions.",

    database:
      "Possible database access or persistence logic.",

    security:
      "Possible authentication or security-related logic.",

    middleware:
      "Possible request-processing middleware.",

    component:
      "Possible reusable application component.",

    interface:
      "Possible user-interface or presentation module.",

    configuration:
      "Possible application configuration.",

    utility:
      "Possible shared utility or helper functions.",

    test:
      "Possible automated test source.",

    manifest:
      "Possible dependency or build configuration.",
  };

  return descriptions[role] ||
    "General repository source file.";
}

/* ========================================
   Source Code Explanation Blocks

   Provides source-grounded structural
   descriptions before AI enrichment.
   ======================================== */

export function buildExplanationBlocks(
  content,
  functions,
  classes,
  imports
) {
  const lines = splitLines(content);

  const blocks = [];

  for (const item of imports) {
    blocks.push({
      startLine: item.line,

      endLine: item.line,

      code: lines[item.line - 1] || "",

      title: `Import: ${item.source}`,

      explanation:
        `This declaration references ${item.source}. ` +
        "Its exact purpose requires dependency or source inspection.",

      concepts: ["Module Dependencies"],
    });
  }

  for (const item of classes) {
    blocks.push({
      startLine: item.startLine,

      endLine: item.endLine || item.startLine,

      code: lines[item.startLine - 1] || "",

      title: `${item.kind}: ${item.name}`,

      explanation:
        `This declaration defines a ${item.kind} named ${item.name}. ` +
        `${item.methods.length} possible methods were detected.`,

      concepts: ["Type Definitions"],
    });
  }

  for (const fn of functions) {
    blocks.push({
      startLine: fn.startLine,

      endLine: fn.endLine || fn.startLine,

      code: fn.signature,

      title: `Function: ${fn.name}`,

      explanation:
        `A ${fn.kind} named ${fn.name} was detected ` +
        `with ${fn.parameters.length} recognized parameters. ` +
        "Detailed behavior requires further analysis.",

      relatedFunctions: fn.calls,

      concepts: ["Functions"],
    });
  }

  return blocks
    .sort((a, b) => a.startLine - b.startLine)
    .slice(0, MAX_EXPLANATIONS_PER_FILE);
}

/* ========================================
   Complete Single File Analysis
   ======================================== */

export function analyzeSourceFile(file) {
  if (
    !file ||
    typeof file.path !== "string" ||
    typeof file.content !== "string"
  ) {
    throw new Error(
      "Source file must contain a path and text content"
    );
  }

  const language =
    file.language || detectLanguage(file.path);

  const role =
    file.role || classifyFile(file.path);

  const content = file.content;

  const imports = extractImports(content, language);

  const exports = extractExports(content, language);

  let functions = extractFunctions(content, language);

  const classes = extractClasses(
    content,
    language,
    functions
  );

  // Associate detected methods with classes.

  functions = functions.map((fn) => {
    const containingClasses = classes
      .filter(
        (item) =>
          item.endLine !== null &&
          fn.startLine > item.startLine &&
          fn.startLine <= item.endLine
      )
      .sort(
        (a, b) =>
          (a.endLine - a.startLine) -
          (b.endLine - b.startLine)
      );

    const owner = containingClasses[0];

    if (!owner) return fn;

    return {
      ...fn,

      className: owner.name,

      qualifiedName: `${owner.name}.${fn.name}`,

      kind:
        fn.name === "constructor" ||
        fn.name === "__init__"
          ? "constructor"
          : "method",
    };
  });

  const metrics = calculateCodeMetrics(
    content,
    language
  );

  metrics.functionCount = functions.length;

  metrics.classCount = classes.length;

  const complexities = functions
    .map((fn) => fn.complexity?.cyclomatic)
    .filter(Number.isFinite);

  metrics.cyclomaticComplexity =
    complexities.length
      ? complexities.reduce(
          (total, value) => total + value,
          0
        )
      : null;

  const concepts = detectConcepts(
    content,
    language
  );

  const explanations = buildExplanationBlocks(
    content,
    functions,
    classes,
    imports
  );

  const limitations = [
    "Static analysis uses lightweight lexical and regular-expression heuristics.",
    "Function boundaries and call relationships may be incomplete.",
    "Code metrics and complexity values are approximate.",
    "Source behavior has not been executed or runtime-verified.",
    "Detailed semantic explanations require AI enrichment or a language-specific parser.",
  ];

  if (
    !JS_LANGUAGES.has(language) &&
    !C_STYLE_LANGUAGES.has(language) &&
    !["Python", "Ruby", "Shell", "Lua"]
      .includes(language)
  ) {
    limitations.push(
      "This language currently has limited structural extraction support."
    );
  }

  return {
    ...file,

    name: file.name || getFilename(file.path),

    extension:
      file.extension || getFileExtension(file.path),

    language,

    role,

    contentHash:
      file.contentHash || createContentHash(content),

    size: Buffer.byteLength(content, "utf8"),

    lineCount: metrics.totalLines,

    purpose: describeFileRole(role),

    imports,

    exports,

    functions,

    classes,

    explanations,

    dependencies: unique(
      imports.map((item) => item.source)
    ),

    relatedFiles: [],

    concepts,

    metrics,

    analysisMethod: "heuristic-static",

    analysisStatus: "partial",

    limitations,
  };
}

/* ========================================
   Relative Path Resolution
   ======================================== */

function normalizePath(path) {
  const segments = String(path || "")
    .replace(/\\/g, "/")
    .split("/");

  const normalized = [];

  for (const segment of segments) {
    if (!segment || segment === ".") {
      continue;
    }

    if (segment === "..") {
      normalized.pop();
    } else {
      normalized.push(segment);
    }
  }

  return normalized.join("/");
}

function getDirectory(path) {
  return String(path || "")
    .replace(/\\/g, "/")
    .split("/")
    .slice(0, -1)
    .join("/");
}

function resolveImportPath(
  source,
  currentPath,
  availablePaths
) {
  if (!source.startsWith(".")) {
    return null;
  }

  const base = normalizePath(
    `${getDirectory(currentPath)}/${source}`
  );

  const extensions = [
    "",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".mjs",
    ".cjs",
    ".json",
    ".py",
    ".php",
    ".vue",
    ".svelte",
    ".css",
    ".scss",
  ];

  const candidates = [
    ...extensions.map(
      (extension) => `${base}${extension}`
    ),

    ...extensions
      .filter(Boolean)
      .map(
        (extension) => `${base}/index${extension}`
      ),

    `${base}/__init__.py`,
  ];

  return candidates.find(
    (candidate) => availablePaths.has(candidate)
  ) || null;
}

/* ========================================
   Repository File Relationships
   ======================================== */

export function buildFileRelationships(
  sourceFiles,
  repositoryFiles = []
) {
  const availablePaths = new Set([
    ...sourceFiles.map((file) => file.path),

    ...repositoryFiles.map((file) =>
      typeof file === "string"
        ? file
        : file.path
    ),
  ]);

  const relationships = [];

  const files = sourceFiles.map((file) => {
    const imports = file.imports.map((item) => {
      const resolvedPath = resolveImportPath(
        item.source,
        file.path,
        availablePaths
      );

      if (resolvedPath) {
        relationships.push({
          source: file.path,

          target: resolvedPath,

          type: "import",

          label: item.source,

          evidence: `${file.path}:${item.line}`,
        });
      }

      return {
        ...item,

        resolvedPath: resolvedPath || undefined,

        type: resolvedPath
          ? "internal"
          : item.type,
      };
    });

    return {
      ...file,

      imports,

      relatedFiles: unique(
        imports.map((item) => item.resolvedPath)
      ),
    };
  });

  return {
    files,
    relationships,
  };
}

/* ========================================
   Function Relationship Mapping

   Resolves unique same-file function
   names only. Cross-file resolution
   requires a stronger symbol analyzer.
   ======================================== */

export function buildFunctionRelationships(
  sourceFiles
) {
  const relationships = [];

  const files = sourceFiles.map((file) => {
    const functions = file.functions.map((fn) => ({
      ...fn,
      calledBy: [],
    }));

    for (const caller of functions) {
      for (const call of caller.calls) {
        if (call.includes(".")) continue;

        const candidates = functions.filter(
          (fn) => fn.name === call
        );

        if (candidates.length !== 1) continue;

        const target = candidates[0];

        if (target === caller) continue;

        target.calledBy.push(
          caller.qualifiedName
        );

        relationships.push({
          sourceFile: file.path,

          targetFile: file.path,

          sourceFunction: caller.qualifiedName,

          targetFunction: target.qualifiedName,

          type: "possible-call",

          confidence: "heuristic",
        });
      }
    }

    functions.forEach((fn) => {
      fn.calledBy = unique(fn.calledBy);
    });

    return {
      ...file,

      functions,

      classes: file.classes.map((item) => ({
        ...item,

        methods: functions.filter(
          (fn) => fn.className === item.name
        ),
      })),
    };
  });

  return {
    files,
    relationships,
  };
}

/* ========================================
   Language Statistics
   ======================================== */

export function calculateLanguageStatistics(
  sourceFiles
) {
  const languages = new Map();

  for (const file of sourceFiles) {
    const name = file.language || "Unknown";

    if (!languages.has(name)) {
      languages.set(name, {
        name,
        extensions: new Set(),
        fileCount: 0,
        analyzedFileCount: 0,
        totalLines: 0,
        totalBytes: 0,
      });
    }

    const language = languages.get(name);

    language.fileCount++;

    language.analyzedFileCount++;

    language.totalLines +=
      file.metrics?.totalLines || 0;

    language.totalBytes += file.size || 0;

    if (file.extension) {
      language.extensions.add(file.extension);
    }
  }

  const totalBytes = [...languages.values()]
    .reduce(
      (total, item) => total + item.totalBytes,
      0
    );

  return [...languages.values()]
    .map((item) => ({
      ...item,

      extensions: [...item.extensions],

      percentage: totalBytes
        ? Number(
            (
              item.totalBytes /
              totalBytes *
              100
            ).toFixed(2)
          )
        : 0,

      analysisMethod: "selected-source-byte-share",

      limitations: [
        "Statistics represent selected analyzed files, not the complete repository.",
      ],
    }))
    .sort(
      (a, b) => b.totalBytes - a.totalBytes
    );
}

/* ========================================
   Repository Metrics
   ======================================== */

export function calculateRepositoryMetrics(
  sourceFiles
) {
  return sourceFiles.reduce(
    (metrics, file) => {
      metrics.totalLines +=
        file.metrics?.totalLines || 0;

      metrics.codeLines +=
        file.metrics?.codeLines || 0;

      metrics.commentLines +=
        file.metrics?.commentLines || 0;

      metrics.blankLines +=
        file.metrics?.blankLines || 0;

      metrics.functionCount +=
        file.functions?.length || 0;

      metrics.classCount +=
        file.classes?.length || 0;

      metrics.sourceSizeBytes += file.size || 0;

      metrics.analyzedFileCount++;

      return metrics;
    },
    {
      totalLines: 0,
      codeLines: 0,
      commentLines: 0,
      blankLines: 0,
      functionCount: 0,
      classCount: 0,
      sourceSizeBytes: 0,
      analyzedFileCount: 0,
    }
  );
}

/* ========================================
   Entry Point Detection
   ======================================== */

export function detectEntryPoints(sourceFiles) {
  const entryPoints = [];

  for (const file of sourceFiles) {
    const content = maskSource(
      file.content,
      file.language
    );

    const reasons = [];

    if (file.role === "entry-point") {
      reasons.push(
        "Filename matches a common entry-point convention"
      );
    }

    if (
      /\b(?:app|server)\.listen\s*\(/.test(content)
    ) {
      reasons.push(
        "Possible HTTP server startup"
      );
    }

    if (
      /\b(?:createRoot|ReactDOM\.render)\s*\(/
        .test(content)
    ) {
      reasons.push(
        "Possible React application initialization"
      );
    }

    if (
      file.language === "Python" &&
      /if\s+__name__\s*==\s*["']__main__["']/
        .test(file.content)
    ) {
      reasons.push(
        "Python main-module guard"
      );
    }

    if (
      file.functions.some(
        (fn) =>
          ["main", "Main"].includes(fn.name)
      )
    ) {
      reasons.push(
        "Possible main function"
      );
    }

    if (
      /SpringApplication\.run\s*\(/.test(content)
    ) {
      reasons.push(
        "Possible Spring Boot application startup"
      );
    }

    if (reasons.length) {
      entryPoints.push({
        file: file.path,

        language: file.language,

        reasons,

        confidence: "heuristic",
      });
    }
  }

  return entryPoints;
}

/* ========================================
   AI Context Builder

   Builds bounded source metadata for
   the next AI analysis service.
   ======================================== */

export function buildSourceAnalysisContext(
  analysis,
  maxCharacters = 30000
) {
  const context = {
    metrics: analysis.metrics,

    languages: analysis.languages,

    entryPoints: analysis.entryPoints,

    concepts: analysis.concepts,

    files: analysis.sourceFiles.map((file) => ({
      path: file.path,

      language: file.language,

      role: file.role,

      metrics: file.metrics,

      imports: file.imports.map((item) => ({
        source: item.source,
        resolvedPath: item.resolvedPath,
      })),

      functions: file.functions.map((fn) => ({
        name: fn.qualifiedName,

        signature: fn.signature,

        startLine: fn.startLine,

        endLine: fn.endLine,

        calls: fn.calls,

        complexity: fn.complexity,
      })),

      classes: file.classes.map((item) => ({
        name: item.name,
        kind: item.kind,
        startLine: item.startLine,
        endLine: item.endLine,
      })),
    })),

    fileRelationships: analysis.fileRelationships,

    limitations: analysis.limitations,
  };

  const limit = Math.max(
    1000,
    Math.floor(Number(maxCharacters) || 30000)
  );

  let serialized = JSON.stringify(context);

  // Remove complete entries rather than cutting
  // JSON in the middle of a property.

  while (
    serialized.length > limit &&
    context.files.length
  ) {
    context.files.pop();
    context.truncated = true;
    serialized = JSON.stringify(context);
  }

  while (
    serialized.length > limit &&
    context.fileRelationships.length
  ) {
    context.fileRelationships.pop();
    context.truncated = true;
    serialized = JSON.stringify(context);
  }

  if (serialized.length > limit) {
    return JSON.stringify({
      truncated: true,
      metrics: analysis.metrics,
    });
  }

  return serialized;
}

/* ========================================
   Complete Repository Source Analysis

   Main exported service function.
   ======================================== */

export function analyzeRepositorySources(
  sourceFiles,
  repositoryFiles = []
) {
  const startedAt = Date.now();

  const analyzedFiles = [];

  const failedFiles = [];

  for (const file of asArray(sourceFiles)) {
    try {
      analyzedFiles.push(
        analyzeSourceFile(file)
      );
    } catch (error) {
      failedFiles.push({
        path: file?.path || "Unknown",

        language: file?.language || "Unknown",

        reason: error.message,
      });
    }
  }

  const fileResult = buildFileRelationships(
    analyzedFiles,
    asArray(repositoryFiles)
  );

  const functionResult =
    buildFunctionRelationships(
      fileResult.files
    );

  const finalFiles = functionResult.files;

  const metrics =
    calculateRepositoryMetrics(finalFiles);

  const languages =
    calculateLanguageStatistics(finalFiles);

  const entryPoints =
    detectEntryPoints(finalFiles);

  const concepts = unique(
    finalFiles.flatMap(
      (file) => file.concepts || []
    )
  );

  const limitations = [
    "Analysis covers selected source files only.",

    "Language-specific extraction uses heuristic patterns, not full AST parsing.",

    "Multiline declarations, nested scopes and advanced language syntax may be missed.",

    "File and function relationships are possible static relationships, not verified runtime execution.",

    "No repository code was executed.",

    "Security, performance and correctness require additional analysis and verification.",
  ];

  return {
    sourceFiles: finalFiles,

    analyzedFiles: finalFiles.map(
      (file) => file.path
    ),

    failedFiles,

    metrics: {
      ...metrics,

      languageCount: languages.length,

      failedFileCount: failedFiles.length,

      analysisDurationMs:
        Date.now() - startedAt,
    },

    languages,

    primaryLanguage:
      languages[0]?.name || "Unknown",

    entryPoints,

    concepts,

    fileRelationships:
      fileResult.relationships,

    functionRelationships:
      functionResult.relationships,

    analysisMethod: "heuristic-static",

    limitations,
  };
}

export default analyzeRepositorySources;
