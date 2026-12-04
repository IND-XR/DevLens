
import { detectLanguage } from "../lib/github.js";

/* ========================================
   Analysis Configuration
   ======================================== */

const MAX_DEPENDENCIES = 250;
const MAX_ENDPOINTS = 150;
const MAX_DATABASE_ENTITIES = 100;
const MAX_EXECUTION_FLOWS = 25;
const MAX_ARCHITECTURE_NODES = 100;
const MAX_CONNECTIONS = 250;

/* ========================================
   Technology Registry

   Multi-language framework detection.
   ======================================== */

const TECHNOLOGY_REGISTRY = [
  // JavaScript and TypeScript
  ["react", "React", "Frontend", "JavaScript", "User interface development"],
  ["react-dom", "React DOM", "Frontend", "JavaScript", "Browser rendering"],
  ["react-native", "React Native", "Mobile", "JavaScript", "Mobile application development"],
  ["expo", "Expo", "Mobile", "JavaScript", "React Native development platform"],
  ["next", "Next.js", "Full Stack", "JavaScript", "React application framework"],
  ["vue", "Vue.js", "Frontend", "JavaScript", "Reactive user interfaces"],
  ["nuxt", "Nuxt", "Full Stack", "JavaScript", "Vue application framework"],
  ["@angular/core", "Angular", "Frontend", "TypeScript", "Frontend application framework"],
  ["svelte", "Svelte", "Frontend", "JavaScript", "Component-based interfaces"],
  ["express", "Express.js", "Backend", "JavaScript", "HTTP server and REST APIs"],
  ["fastify", "Fastify", "Backend", "JavaScript", "HTTP application framework"],
  ["@nestjs/core", "NestJS", "Backend", "TypeScript", "Modular backend framework"],
  ["koa", "Koa", "Backend", "JavaScript", "HTTP middleware framework"],
  ["mongoose", "Mongoose", "Database", "JavaScript", "MongoDB object modeling"],
  ["mongodb", "MongoDB Driver", "Database", "JavaScript", "MongoDB connectivity"],
  ["pg", "PostgreSQL Driver", "Database", "JavaScript", "PostgreSQL connectivity"],
  ["mysql2", "MySQL Driver", "Database", "JavaScript", "MySQL connectivity"],
  ["sequelize", "Sequelize", "ORM", "JavaScript", "Relational database modeling"],
  ["prisma", "Prisma", "ORM", "TypeScript", "Database access and schema management"],
  ["@prisma/client", "Prisma Client", "ORM", "TypeScript", "Database query client"],
  ["@supabase/supabase-js", "Supabase", "Backend Platform", "JavaScript", "Authentication and database services"],
  ["@reduxjs/toolkit", "Redux Toolkit", "State Management", "JavaScript", "Application state management"],
  ["zustand", "Zustand", "State Management", "JavaScript", "Client-side state management"],
  ["tailwindcss", "Tailwind CSS", "Styling", "CSS", "Utility-based styling"],
  ["vite", "Vite", "Build Tool", "JavaScript", "Frontend development and build tooling"],
  ["jsonwebtoken", "JSON Web Token", "Authentication", "JavaScript", "Token-based authentication"],
  ["bcrypt", "bcrypt", "Security", "JavaScript", "Password hashing"],
  ["bcryptjs", "bcryptjs", "Security", "JavaScript", "Password hashing"],
  ["socket.io", "Socket.IO", "Communication", "JavaScript", "Real-time communication"],
  ["groq-sdk", "Groq SDK", "Artificial Intelligence", "JavaScript", "AI model integration"],
  ["openai", "OpenAI SDK", "Artificial Intelligence", "Multiple", "AI model integration"],

  // Python
  ["django", "Django", "Backend", "Python", "Web application framework"],
  ["flask", "Flask", "Backend", "Python", "Lightweight web framework"],
  ["fastapi", "FastAPI", "Backend", "Python", "API development framework"],
  ["sqlalchemy", "SQLAlchemy", "ORM", "Python", "Relational database access"],
  ["pymongo", "PyMongo", "Database", "Python", "MongoDB connectivity"],
  ["psycopg2", "psycopg2", "Database", "Python", "PostgreSQL connectivity"],
  ["psycopg", "Psycopg", "Database", "Python", "PostgreSQL connectivity"],
  ["mysql-connector-python", "MySQL Connector", "Database", "Python", "MySQL connectivity"],
  ["pandas", "Pandas", "Data Science", "Python", "Data manipulation"],
  ["numpy", "NumPy", "Data Science", "Python", "Numerical computing"],
  ["tensorflow", "TensorFlow", "Machine Learning", "Python", "Machine learning"],
  ["torch", "PyTorch", "Machine Learning", "Python", "Deep learning"],
  ["scikit-learn", "Scikit-learn", "Machine Learning", "Python", "Machine learning algorithms"],
  ["opencv-python", "OpenCV", "Computer Vision", "Python", "Image and video processing"],
  ["dlib", "Dlib", "Computer Vision", "Python", "Machine learning and facial feature processing"],
  ["face-recognition", "Face Recognition", "Computer Vision", "Python", "Face recognition"],
  ["pytest", "Pytest", "Testing", "Python", "Automated testing"],

  // Java and JVM
  ["spring-boot-starter-web", "Spring Boot", "Backend", "Java", "Web applications and REST APIs"],
  ["spring-boot-starter-data-jpa", "Spring Data JPA", "ORM", "Java", "Database persistence"],
  ["spring-boot-starter-security", "Spring Security", "Security", "Java", "Authentication and authorization"],
  ["spring-boot-starter-webflux", "Spring WebFlux", "Backend", "Java", "Reactive web applications"],
  ["hibernate-core", "Hibernate", "ORM", "Java", "Object-relational mapping"],
  ["mysql-connector-j", "MySQL Connector/J", "Database", "Java", "MySQL connectivity"],
  ["postgresql", "PostgreSQL Driver", "Database", "Java", "PostgreSQL connectivity"],
  ["junit-jupiter", "JUnit", "Testing", "Java", "Automated unit testing"],
  ["ktor-server-core", "Ktor", "Backend", "Kotlin", "Kotlin server applications"],

  // PHP
  ["laravel/framework", "Laravel", "Backend", "PHP", "Web application framework"],
  ["symfony/framework-bundle", "Symfony", "Backend", "PHP", "Web application framework"],
  ["codeigniter4/framework", "CodeIgniter", "Backend", "PHP", "MVC web framework"],

  // Ruby
  ["rails", "Ruby on Rails", "Full Stack", "Ruby", "MVC web application framework"],
  ["sinatra", "Sinatra", "Backend", "Ruby", "Web application framework"],

  // Go
  ["github.com/gin-gonic/gin", "Gin", "Backend", "Go", "HTTP web framework"],
  ["github.com/gofiber/fiber/v2", "Fiber", "Backend", "Go", "Web application framework"],
  ["github.com/labstack/echo/v4", "Echo", "Backend", "Go", "HTTP application framework"],
  ["gorm.io/gorm", "GORM", "ORM", "Go", "Database object mapping"],

  // Rust
  ["actix-web", "Actix Web", "Backend", "Rust", "Web application framework"],
  ["axum", "Axum", "Backend", "Rust", "HTTP application framework"],
  ["tokio", "Tokio", "Runtime", "Rust", "Asynchronous runtime"],
  ["diesel", "Diesel", "ORM", "Rust", "Database access"],

  // Microsoft
  ["microsoft.aspnetcore.app", "ASP.NET Core", "Backend", "C#", "Web application framework"],
  ["microsoft.entityframeworkcore", "Entity Framework Core", "ORM", "C#", "Database object mapping"],
  ["microsoft.entityframeworkcore.sqlserver", "SQL Server Provider", "Database", "C#", "SQL Server connectivity"],
  ["npgsql.entityframeworkcore.postgresql", "Npgsql", "Database", "C#", "PostgreSQL connectivity"],

  // Mobile
  ["flutter", "Flutter", "Mobile", "Dart", "Cross-platform mobile interfaces"],
  ["firebase_auth", "Firebase Auth", "Authentication", "Dart", "User authentication"],
  ["cloud_firestore", "Cloud Firestore", "Database", "Dart", "Cloud database access"],

  // Blockchain
  ["ethers", "Ethers.js", "Blockchain", "JavaScript", "Ethereum blockchain interaction"],
  ["web3", "Web3.js", "Blockchain", "JavaScript", "Blockchain connectivity"],
  ["hardhat", "Hardhat", "Blockchain", "JavaScript", "Smart contract development"],
  ["@openzeppelin/contracts", "OpenZeppelin", "Blockchain", "Solidity", "Reusable smart contract components"],
];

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

function getDirectory(path) {
  return String(path || "")
    .replace(/\\/g, "/")
    .split("/")
    .slice(0, -1)
    .join("/");
}

function splitLines(content) {
  return String(content || "").split(/\r\n|\n|\r/);
}

function normalizePackageName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");
}

function safeId(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-");
}

function escapeRegex(value) {
  return String(value).replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function safeJSON(content) {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

/* ========================================
   Dependency Manifest Analysis
   ======================================== */

export function parseDependencyManifest(manifest) {
  const content = String(manifest?.content || "");

  const path = String(manifest?.path || "");

  const filename = getFilename(path).toLowerCase();

  const packageManager =
    manifest?.packageManager || "Unknown";

  const dependencies = [];

  function add(name, version, type = "runtime") {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      dependencies.length >= MAX_DEPENDENCIES
    ) {
      return;
    }

    dependencies.push({
      name: name.trim(),

      version:
        typeof version === "string"
          ? version.trim()
          : undefined,

      type,

      packageManager,

      source: path,

      securityStatus: "not_checked",
    });
  }

  /* JavaScript / TypeScript */

  if (
    filename === "package.json" ||
    filename === "composer.json"
  ) {
    const data = safeJSON(content);

    if (!data) return dependencies;

    const groups =
      filename === "composer.json"
        ? [
            ["require", "runtime"],
            ["require-dev", "development"],
          ]
        : [
            ["dependencies", "runtime"],
            ["devDependencies", "development"],
            ["peerDependencies", "peer"],
            ["optionalDependencies", "optional"],
          ];

    for (const [key, type] of groups) {
      for (const [name, version] of Object.entries(
        data[key] || {}
      )) {
        add(name, version, type);
      }
    }
  }

  /* Python requirements */

  else if (
    /^requirements.*\.txt$/.test(filename)
  ) {
    for (const line of splitLines(content)) {
      const text = line.trim();

      if (
        !text ||
        text.startsWith("#") ||
        text.startsWith("-")
      ) {
        continue;
      }

      const match = text.match(
        /^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(.*)$/
      );

      if (match) {
        add(
          match[1],
          match[2].split(";")[0].trim()
        );
      }
    }
  }

  /* Python pyproject.toml */

  else if (filename === "pyproject.toml") {
    const projectDependencies = content.match(
      /\bdependencies\s*=\s*\[([\s\S]*?)\]/
    );

    if (projectDependencies) {
      for (const match of projectDependencies[1].matchAll(
        /["']([A-Za-z0-9_.-]+)([^"']*)["']/g
      )) {
        add(match[1], match[2]);
      }
    }

    let activeSection = "";

    for (const line of splitLines(content)) {
      const text = line.trim();

      const section = text.match(/^\[([^\]]+)\]/);

      if (section) {
        activeSection = section[1];
        continue;
      }

      if (
        activeSection === "tool.poetry.dependencies" ||
        activeSection === "tool.poetry.dev-dependencies"
      ) {
        const match = text.match(
          /^([\w.-]+)\s*=\s*["']([^"']+)["']/
        );

        if (match && match[1] !== "python") {
          add(
            match[1],
            match[2],
            activeSection.includes("dev")
              ? "development"
              : "runtime"
          );
        }
      }
    }
  }

  /* Java Maven */

  else if (filename === "pom.xml") {
    const blocks = content.matchAll(
      /<dependency\b[^>]*>([\s\S]*?)<\/dependency>/g
    );

    for (const block of blocks) {
      const name = block[1].match(
        /<artifactId>(.*?)<\/artifactId>/
      )?.[1];

      const version = block[1].match(
        /<version>(.*?)<\/version>/
      )?.[1];

      const scope = block[1].match(
        /<scope>(.*?)<\/scope>/
      )?.[1];

      add(
        name,
        version,
        scope === "test" ? "testing" : scope || "runtime"
      );
    }
  }

  /* Gradle / Kotlin */

  else if (
    filename === "build.gradle" ||
    filename === "build.gradle.kts"
  ) {
    for (const match of content.matchAll(
      /\b(implementation|api|compileOnly|runtimeOnly|testImplementation|androidTestImplementation)\s*\(?\s*["']([^"']+)["']/g
    )) {
      const parts = match[2].split(":");

      if (parts.length >= 2) {
        add(
          parts[1],
          parts.slice(2).join(":"),
          match[1].toLowerCase().includes("test")
            ? "testing"
            : "runtime"
        );
      }
    }
  }

  /* Go */

  else if (filename === "go.mod") {
    let inRequireBlock = false;

    for (const line of splitLines(content)) {
      const text = line.trim();

      if (/^require\s*\(/.test(text)) {
        inRequireBlock = true;
        continue;
      }

      if (text === ")") {
        inRequireBlock = false;
        continue;
      }

      if (
        inRequireBlock ||
        text.startsWith("require ")
      ) {
        const match = text
          .replace(/^require\s+/, "")
          .match(/^(\S+)\s+(v\S+)/);

        if (match) {
          add(
            match[1],
            match[2],
            text.includes("// indirect")
              ? "indirect"
              : "runtime"
          );
        }
      }
    }
  }

  /* Rust */

  else if (filename === "cargo.toml") {
    let section = "";

    for (const line of splitLines(content)) {
      const text = line.trim();

      const sectionMatch = text.match(
        /^\[([^\]]+)\]/
      );

      if (sectionMatch) {
        section = sectionMatch[1];
        continue;
      }

      if (
        ["dependencies", "dev-dependencies", "build-dependencies"]
          .includes(section)
      ) {
        const match = text.match(
          /^([\w-]+)\s*=\s*(.+)$/
        );

        if (match) {
          const version =
            match[2].match(/^["']([^"']+)["']/)?.[1] ||
            match[2].match(
              /\bversion\s*=\s*["']([^"']+)["']/
            )?.[1];

          add(
            match[1],
            version,
            section === "dev-dependencies"
              ? "development"
              : section === "build-dependencies"
                ? "build"
                : "runtime"
          );
        }
      }
    }
  }

  /* C# / .NET */

  else if (
    /\.(csproj|fsproj|vbproj)$/.test(filename) ||
    filename === "directory.packages.props"
  ) {
    for (const match of content.matchAll(
      /<(?:PackageReference|PackageVersion|FrameworkReference)\b([^>]*?)>/gi
    )) {
      const name = match[1].match(
        /\bInclude\s*=\s*["']([^"']+)["']/i
      )?.[1];

      const version = match[1].match(
        /\bVersion\s*=\s*["']([^"']+)["']/i
      )?.[1];

      add(name, version);
    }

    if (
      /Microsoft\.NET\.Sdk\.Web/i.test(content)
    ) {
      add("Microsoft.AspNetCore.App");
    }
  }

  /* Ruby */

  else if (filename === "gemfile") {
    for (const match of content.matchAll(
      /^\s*gem\s+["']([^"']+)["'](?:\s*,\s*["']([^"']+)["'])?/gm
    )) {
      add(match[1], match[2]);
    }
  }

  /* Flutter / Dart */

  else if (filename === "pubspec.yaml") {
    let section = "";

    for (const line of splitLines(content)) {
      const sectionMatch = line.match(
        /^([\w_]+):\s*$/
      );

      if (sectionMatch) {
        section = sectionMatch[1];
        continue;
      }

      if (
        ["dependencies", "dev_dependencies"]
          .includes(section)
      ) {
        const match = line.match(
          /^ {2}([\w_]+):\s*(.*)$/
        );

        if (match) {
          add(
            match[1],
            match[2] || undefined,
            section === "dev_dependencies"
              ? "development"
              : "runtime"
          );
        }
      }
    }
  }

  return dependencies;
}

/* ========================================
   Complete Dependency Collection
   ======================================== */

export function collectDependencies(manifests) {
  const dependencies = asArray(manifests)
    .flatMap(parseDependencyManifest);

  const seen = new Set();

  return dependencies
    .filter((item) => {
      const key = [
        item.packageManager,
        item.name,
        item.version,
        item.source,
      ].join(":");

      if (seen.has(key)) return false;

      seen.add(key);

      return true;
    })
    .slice(0, MAX_DEPENDENCIES);
}

/* ========================================
   Technology Stack Detection
   ======================================== */

export function detectTechnologies(
  sourceFiles,
  dependencies,
  manifests = []
) {
  const technologies = new Map();

  function addTechnology(
    name,
    category,
    language,
    purpose,
    evidence,
    version,
    source
  ) {
    if (technologies.has(name)) return;

    technologies.set(name, {
      name,
      category,
      language,
      purpose,
      evidence,
      version,
      source,
    });
  }

  for (const dependency of dependencies) {
    const packageName = normalizePackageName(
      dependency.name
    );

    const match = TECHNOLOGY_REGISTRY.find(
      ([name]) =>
        normalizePackageName(name) === packageName
    );

    if (!match) continue;

    addTechnology(
      match[1],
      match[2],
      match[3],
      match[4],
      `Declared dependency: ${dependency.name}`,
      dependency.version,
      dependency.source
    );
  }

  for (const file of sourceFiles) {
    for (const item of asArray(file.imports)) {
      const source = String(item.source || "");

      const match = TECHNOLOGY_REGISTRY.find(
        ([name]) =>
          normalizePackageName(source) ===
            normalizePackageName(name) ||
          normalizePackageName(source).startsWith(
            `${normalizePackageName(name)}/`
          )
      );

      if (match) {
        addTechnology(
          match[1],
          match[2],
          match[3],
          match[4],
          `Import: ${source}`,
          undefined,
          `${file.path}:${item.line || 1}`
        );
      }
    }

    if (
      file.language === "Java" &&
      /org\.springframework\.boot|@SpringBootApplication/
        .test(file.content)
    ) {
      addTechnology(
        "Spring Boot",
        "Backend",
        "Java",
        "Java application framework",
        "Spring Boot source pattern",
        undefined,
        file.path
      );
    }

    if (
      file.language === "Solidity" &&
      /\bpragma\s+solidity\b/.test(file.content)
    ) {
      addTechnology(
        "Solidity",
        "Blockchain",
        "Solidity",
        "Smart contract development",
        "Solidity pragma declaration",
        undefined,
        file.path
      );
    }
  }

  for (const manifest of manifests) {
    const filename = getFilename(
      manifest.path
    ).toLowerCase();

    if (filename.startsWith("dockerfile")) {
      addTechnology(
        "Docker",
        "Infrastructure",
        undefined,
        "Application container configuration",
        "Dockerfile detected",
        undefined,
        manifest.path
      );
    }

    if (
      /^(docker-compose|compose)\.ya?ml$/
        .test(filename)
    ) {
      addTechnology(
        "Docker Compose",
        "Infrastructure",
        "YAML",
        "Multi-container configuration",
        "Compose manifest detected",
        undefined,
        manifest.path
      );
    }
  }

  return [...technologies.values()];
}

/* ========================================
   Database Engine Detection
   ======================================== */

export function detectDatabaseEngines(
  technologies,
  sourceFiles
) {
  const engines = new Set();

  for (const item of technologies) {
    const name = item.name.toLowerCase();

    if (/mongoose|mongodb|pymongo/.test(name)) {
      engines.add("MongoDB");
    }

    if (
      /postgresql|psycopg|npgsql/.test(name)
    ) {
      engines.add("PostgreSQL");
    }

    if (/mysql/.test(name)) {
      engines.add("MySQL");
    }

    if (/sql server/.test(name)) {
      engines.add("SQL Server");
    }

    if (/firestore/.test(name)) {
      engines.add("Cloud Firestore");
    }

    if (/supabase/.test(name)) {
      engines.add("PostgreSQL (Supabase)");
    }
  }

  for (const file of sourceFiles) {
    const content = file.content || "";

    if (
      /\bmongoose\.connect\s*\(|mongodb(?:\+srv)?:\/\//
        .test(content)
    ) {
      engines.add("MongoDB");
    }

    if (
      /postgres(?:ql)?:\/\/|psycopg2?\.connect\s*\(/
        .test(content)
    ) {
      engines.add("PostgreSQL");
    }

    if (
      /mysql:\/\/|mysql\.connector\.connect\s*\(/
        .test(content)
    ) {
      engines.add("MySQL");
    }

    if (
      /sqlite3\.connect\s*\(|better-sqlite3/
        .test(content)
    ) {
      engines.add("SQLite");
    }

    if (
      /redis:\/\/|createRedisClient\s*\(/
        .test(content)
    ) {
      engines.add("Redis");
    }
  }

  return [...engines];
}

/* ========================================
   Database Entity Extraction
   ======================================== */

export function extractDatabaseEntities(
  sourceFiles
) {
  const entities = [];

  function addEntity(entity) {
    if (
      entities.length >= MAX_DATABASE_ENTITIES
    ) {
      return;
    }

    const exists = entities.some(
      (item) =>
        item.name === entity.name &&
        item.source === entity.source
    );

    if (!exists) {
      entities.push({
        ...entity,

        id: safeId(
          `${entity.source}-${entity.name}`
        ),

        fields: asArray(entity.fields),

        indexes: asArray(entity.indexes),

        constraints: asArray(entity.constraints),
      });
    }
  }

  for (const file of sourceFiles) {
    const content = file.content || "";

    /* MongoDB / Mongoose */

    for (const match of content.matchAll(
      /\b(?:mongoose\.)?model\s*\(\s*["']([^"']+)["']\s*,\s*([\w$]+)/g
    )) {
      addEntity({
        name: match[1],

        type: "document-model",

        source: file.path,

        description:
          `Possible Mongoose model using ${match[2]}.`,
      });
    }

    /* SQL CREATE TABLE */

    if (file.language === "SQL") {
      for (const match of content.matchAll(
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"\[]?([\w.]+)[`"\]]?\s*\(([\s\S]*?)\)\s*;/gi
      )) {
        const fields = [];

        for (const line of splitLines(match[2])) {
          const text = line.trim();

          if (
            /^(PRIMARY|FOREIGN|CONSTRAINT|UNIQUE|CHECK|KEY|INDEX)\b/i
              .test(text)
          ) {
            continue;
          }

          const field = text.match(
            /^[`"\[]?(\w+)[`"\]]?\s+([A-Za-z]+(?:\([^)]*\))?)/
          );

          if (!field) continue;

          fields.push({
            name: field[1],

            type: field[2],

            required: /\bNOT\s+NULL\b/i.test(text),

            unique: /\bUNIQUE\b/i.test(text),

            primaryKey: /\bPRIMARY\s+KEY\b/i.test(text),

            foreignKey: /\bREFERENCES\b/i.test(text),
          });
        }

        addEntity({
          name: match[1],

          type: "table",

          source: file.path,

          description: "SQL table declaration.",

          fields,
        });
      }
    }

    /* Prisma */

    if (file.language === "Prisma") {
      for (const match of content.matchAll(
        /\bmodel\s+(\w+)\s*\{([\s\S]*?)\}/g
      )) {
        const fields = [];

        for (const line of splitLines(match[2])) {
          const field = line.trim().match(
            /^(\w+)\s+([\w[\]?]+)(.*)$/
          );

          if (!field) continue;

          fields.push({
            name: field[1],

            type: field[2],

            required: !field[2].endsWith("?"),

            primaryKey: /@id\b/.test(field[3]),

            unique: /@unique\b/.test(field[3]),

            foreignKey: /@relation\b/.test(field[3]),
          });
        }

        addEntity({
          name: match[1],

          type: "prisma-model",

          source: file.path,

          description: "Prisma schema model.",

          fields,
        });
      }
    }

    /* Python Django / SQLAlchemy */

    if (file.language === "Python") {
      for (const item of asArray(file.classes)) {
        const parents = asArray(item.extends);

        if (
          parents.some((parent) =>
            /(?:^|\.)(Model|Base)$/.test(parent)
          )
        ) {
          addEntity({
            name: item.name,

            type: "orm-model",

            source: file.path,

            description:
              "Possible Python ORM model based on inheritance.",
          });
        }
      }
    }

    /* Java JPA */

    if (file.language === "Java") {
      const matches = content.matchAll(
        /@Entity\b[\s\S]{0,500}?\bclass\s+(\w+)/g
      );

      for (const match of matches) {
        addEntity({
          name: match[1],

          type: "jpa-entity",

          source: file.path,

          description: "Java JPA entity declaration.",
        });
      }
    }

    /* C# Entity Framework */

    if (file.language === "C#") {
      for (const match of content.matchAll(
        /\bDbSet\s*<\s*(\w+)\s*>/g
      )) {
        addEntity({
          name: match[1],

          type: "entity-framework-model",

          source: file.path,

          description:
            "Entity Framework DbSet declaration.",
        });
      }
    }

    /* PHP Laravel */

    if (file.language === "PHP") {
      for (const match of content.matchAll(
        /\bclass\s+(\w+)\s+extends\s+Model\b/g
      )) {
        addEntity({
          name: match[1],

          type: "eloquent-model",

          source: file.path,

          description:
            "Possible Laravel Eloquent model.",
        });
      }
    }
  }

  return entities;
}

/* ========================================
   Database Relationship Detection
   ======================================== */

export function extractDatabaseRelationships(
  sourceFiles,
  entities
) {
  const relationships = [];

  const entityNames = new Set(
    entities.map((item) => item.name)
  );

  for (const file of sourceFiles) {
    const content = file.content || "";

    /* SQL foreign keys */

    if (file.language === "SQL") {
      for (const table of content.matchAll(
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?([\w.]+)[`"]?\s*\(([\s\S]*?)\)\s*;/gi
      )) {
        for (const relation of table[2].matchAll(
          /FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s+[`"]?([\w.]+)[`"]?\s*\((\w+)\)/gi
        )) {
          relationships.push({
            source: table[1],

            target: relation[2],

            type: "foreign-key",

            sourceField: relation[1],

            targetField: relation[3],

            description:
              `Declared foreign key in ${file.path}`,
          });
        }
      }
    }

    /* Prisma relations */

    if (file.language === "Prisma") {
      for (const model of content.matchAll(
        /\bmodel\s+(\w+)\s*\{([\s\S]*?)\}/g
      )) {
        for (const line of splitLines(model[2])) {
          const field = line.trim().match(
            /^(\w+)\s+(\w+)(\[\]|\?)?/
          );

          if (
            !field ||
            !entityNames.has(field[2])
          ) {
            continue;
          }

          relationships.push({
            source: model[1],

            target: field[2],

            sourceField: field[1],

            type:
              field[3] === "[]"
                ? "collection-reference"
                : "model-reference",

            description:
              `Prisma relation field in ${file.path}`,
          });
        }
      }
    }
  }

  return relationships.slice(0, MAX_CONNECTIONS);
}

/* ========================================
   API Endpoint Extraction
   ======================================== */

export function extractApiEndpoints(
  sourceFiles
) {
  const endpoints = [];

  function addEndpoint(endpoint) {
    if (
      endpoints.length >= MAX_ENDPOINTS
    ) {
      return;
    }

    const method = String(
      endpoint.method || "UNKNOWN"
    ).toUpperCase();

    const exists = endpoints.some(
      (item) =>
        item.method === method &&
        item.path === endpoint.path &&
        item.file === endpoint.file &&
        item.line === endpoint.line
    );

    if (!exists) {
      endpoints.push({
        ...endpoint,

        method,

        middleware: asArray(endpoint.middleware),

        authentication: "not_verified",

        authorization: "not_verified",

        statusCodes: [],

        securityConcerns: [],

        recommendations: [],
      });
    }
  }

  for (const file of sourceFiles) {
    const lines = splitLines(file.content);

    lines.forEach((line, index) => {
      const text = line.trim();

      let match;

      /* Express.js / Fastify */

      if (
        ["JavaScript", "TypeScript"]
          .includes(file.language)
      ) {
        match = text.match(
          /\b(?:app|router|server|fastify)\.(get|post|put|patch|delete|options|head|all)\s*\(\s*["'`]([^"'`]+)["'`]/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: file.language,

            framework: "Express/Fastify-style routing",

            file: file.path,

            line: index + 1,

            description:
              "Possible route declaration. Mounted prefixes are not resolved.",
          });
        }

        /* NestJS */

        match = text.match(
          /@(Get|Post|Put|Patch|Delete|Options|Head)\s*\(\s*(?:["']([^"']*)["'])?\s*\)/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2] || "/",

            language: file.language,

            framework: "NestJS-style routing",

            file: file.path,

            line: index + 1,

            description:
              "Possible decorated route. Controller prefix is unresolved.",
          });
        }
      }

      /* Python Flask / FastAPI */

      if (file.language === "Python") {
        match = text.match(
          /@\w+\.(get|post|put|patch|delete|options|head)\s*\(\s*["']([^"']+)["']/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: "Python",

            framework: "Python decorator-based routing",

            file: file.path,

            line: index + 1,
          });
        }

        match = text.match(
          /@\w+\.route\s*\(\s*["']([^"']+)["']/
        );

        if (match) {
          const methodList = text.match(
            /methods\s*=\s*\[([^\]]+)\]/
          );

          const methods = methodList
            ? [...methodList[1].matchAll(
                /["'](\w+)["']/g
              )].map((item) => item[1])
            : ["GET"];

          for (const method of methods) {
            addEndpoint({
              method,

              path: match[1],

              language: "Python",

              framework: "Flask-style routing",

              file: file.path,

              line: index + 1,
            });
          }
        }
      }

      /* Java / Spring Boot */

      if (
        ["Java", "Kotlin"].includes(file.language)
      ) {
        match = text.match(
          /@(Get|Post|Put|Patch|Delete)Mapping\s*(?:\(\s*(?:(?:value|path)\s*=\s*)?["']([^"']*)["'])?/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2] || "/",

            language: file.language,

            framework: "Spring MVC",

            file: file.path,

            line: index + 1,

            description:
              "Method-level mapping. Class-level prefix is unresolved.",
          });
        }
      }

      /* PHP Laravel */

      if (file.language === "PHP") {
        match = text.match(
          /Route::(get|post|put|patch|delete|options|any)\s*\(\s*["']([^"']+)["']/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: "PHP",

            framework: "Laravel-style routing",

            file: file.path,

            line: index + 1,
          });
        }
      }

      /* Go */

      if (file.language === "Go") {
        match = text.match(
          /\b\w+\.(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD|Get|Post|Put|Patch|Delete)\s*\(\s*"([^"]+)"/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: "Go",

            framework: "Go HTTP framework routing",

            file: file.path,

            line: index + 1,
          });
        }
      }

      /* ASP.NET Core */

      if (file.language === "C#") {
        match = text.match(
          /\[Http(Get|Post|Put|Patch|Delete|Head|Options)(?:\(\s*"([^"]*)"\s*\))?\]/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2] || "/",

            language: "C#",

            framework: "ASP.NET Core",

            file: file.path,

            line: index + 1,

            description:
              "Controller action mapping. Route prefix is unresolved.",
          });
        }

        match = text.match(
          /\.Map(Get|Post|Put|Patch|Delete)\s*\(\s*"([^"]+)"/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: "C#",

            framework: "ASP.NET Minimal API",

            file: file.path,

            line: index + 1,
          });
        }
      }

      /* Rust */

      if (file.language === "Rust") {
        match = text.match(
          /#\[(get|post|put|patch|delete)\s*\(\s*"([^"]+)"\s*\)\]/
        );

        if (match) {
          addEndpoint({
            method: match[1],

            path: match[2],

            language: "Rust",

            framework: "Actix-style routing",

            file: file.path,

            line: index + 1,
          });
        }
      }
    });
  }

  return endpoints;
}

/* ========================================
   Architecture Layer Configuration
   ======================================== */

const ARCHITECTURE_LAYERS = [
  {
    id: "presentation",
    title: "Presentation Layer",
    type: "frontend",
    layer: 1,
    roles: ["component", "interface"],
    description:
      "User interface and presentation-related source files.",
  },
  {
    id: "entry",
    title: "Application Entry Points",
    type: "entry-point",
    layer: 2,
    roles: ["entry-point"],
    description:
      "Possible application startup and initialization modules.",
  },
  {
    id: "routing",
    title: "Routing Layer",
    type: "routing",
    layer: 3,
    roles: ["route"],
    description:
      "Application route and endpoint declarations.",
  },
  {
    id: "security",
    title: "Security and Middleware",
    type: "security",
    layer: 3,
    roles: ["security", "middleware"],
    description:
      "Possible authentication, authorization and middleware modules.",
  },
  {
    id: "controller",
    title: "Controller Layer",
    type: "controller",
    layer: 4,
    roles: ["controller"],
    description:
      "Request-handling and application coordination modules.",
  },
  {
    id: "service",
    title: "Business Logic Layer",
    type: "service",
    layer: 5,
    roles: ["service"],
    description:
      "Possible application services and business logic.",
  },
  {
    id: "data",
    title: "Data Access Layer",
    type: "database",
    layer: 6,
    roles: ["database", "model"],
    description:
      "Database access, data models and persistence-related source.",
  },
  {
    id: "configuration",
    title: "Configuration Layer",
    type: "configuration",
    layer: 7,
    roles: ["configuration", "manifest"],
    description:
      "Application and dependency configuration.",
  },
  {
    id: "utility",
    title: "Shared Utilities",
    type: "utility",
    layer: 7,
    roles: ["utility"],
    description:
      "Reusable helper functions and shared utilities.",
  },
  {
    id: "testing",
    title: "Testing Layer",
    type: "testing",
    layer: 8,
    roles: ["test"],
    description:
      "Detected automated test source files.",
  },
];

/* ========================================
   Architecture Node Construction
   ======================================== */

export function buildArchitectureNodes(
  sourceFiles,
  technologies
) {
  const nodes = [];

  const fileNodeMap = new Map();

  for (const layer of ARCHITECTURE_LAYERS) {
    const files = sourceFiles.filter(
      (file) => layer.roles.includes(file.role)
    );

    if (!files.length) continue;

    const languages = unique(
      files.map((file) => file.language)
    );

    const technologyNames = technologies
      .filter((technology) =>
        files.some(
          (file) =>
            technology.source === file.path ||
            String(technology.source || "")
              .startsWith(`${file.path}:`)
        )
      )
      .map((item) => item.name);

    nodes.push({
      id: layer.id,

      title: layer.title,

      type: layer.type,

      layer: layer.layer,

      description: layer.description,

      responsibilities: unique(
        files.map((file) => file.purpose)
      ),

      technologies: unique(technologyNames),

      languages,

      files: files.map((file) => file.path),
    });

    files.forEach((file) => {
      fileNodeMap.set(file.path, layer.id);
    });
  }

  const remainingFiles = sourceFiles.filter(
    (file) => !fileNodeMap.has(file.path)
  );

  if (remainingFiles.length) {
    nodes.push({
      id: "core-source",

      title: "Core Source Modules",

      type: "source",

      layer: 5,

      description:
        "Source files without a recognized architecture role.",

      responsibilities: [],

      technologies: [],

      languages: unique(
        remainingFiles.map((file) => file.language)
      ),

      files: remainingFiles.map(
        (file) => file.path
      ),
    });

    remainingFiles.forEach((file) => {
      fileNodeMap.set(file.path, "core-source");
    });
  }

  return {
    nodes: nodes.slice(0, MAX_ARCHITECTURE_NODES),
    fileNodeMap,
  };
}

/* ========================================
   Architecture Connections

   Only detected source relationships
   are used to construct connections.
   ======================================== */

export function buildArchitectureConnections(
  fileRelationships,
  fileNodeMap
) {
  const connections = new Map();

  for (const relation of asArray(fileRelationships)) {
    const source = fileNodeMap.get(
      relation.source
    );

    const target = fileNodeMap.get(
      relation.target
    );

    if (
      !source ||
      !target ||
      source === target
    ) {
      continue;
    }

    const key = `${source}:${target}`;

    if (!connections.has(key)) {
      connections.set(key, {
        id: safeId(key),

        source,

        target,

        label: "Imports / depends on",

        type: "dependency",

        description:
          "A possible dependency between architecture layers.",

        evidence: [],
      });
    }

    connections.get(key).evidence.push(
      relation.evidence ||
      `${relation.source} → ${relation.target}`
    );
  }

  return [...connections.values()]
    .map((item) => ({
      ...item,

      evidence: unique(item.evidence)
        .slice(0, 10)
        .join("\n"),
    }))
    .slice(0, MAX_CONNECTIONS);
}

/* ========================================
   Application Module Detection
   ======================================== */

export function buildModules(sourceFiles) {
  const modules = new Map();

  for (const file of sourceFiles) {
    const directory =
      getDirectory(file.path) || "root";

    if (!modules.has(directory)) {
      modules.set(directory, {
        id: safeId(directory),

        name:
          directory === "root"
            ? "Root module"
            : getFilename(directory),

        path: directory,

        languages: new Set(),

        description:
          `Source modules located in ${directory}.`,

        responsibilities: [],

        dependencies: [],

        files: [],
      });
    }

    const module = modules.get(directory);

    module.files.push(file.path);

    module.languages.add(file.language);

    module.responsibilities.push(file.purpose);

    module.dependencies.push(
      ...asArray(file.dependencies)
    );
  }

  return [...modules.values()].map((item) => {
    const { languages, ...module } = item;

    return {
      ...module,

      language: [...languages].join(", "),

      responsibilities: unique(
        module.responsibilities
      ),

      dependencies: unique(
        module.dependencies
      ).slice(0, 100),
    };
  });
}

/* ========================================
   Architecture Pattern Detection
   ======================================== */

export function detectArchitectureType(
  nodes,
  technologies
) {
  const types = new Set(
    nodes.map((item) => item.type)
  );

  const categories = new Set(
    technologies.map((item) => item.category)
  );

  const patterns = [];

  if (
    types.has("controller") &&
    types.has("frontend") &&
    types.has("database")
  ) {
    patterns.push("Possible MVC organization");
  }

  if (
    types.has("service") &&
    types.has("database") &&
    (
      types.has("controller") ||
      types.has("routing")
    )
  ) {
    patterns.push("Possible layered architecture");
  }

  if (types.has("frontend")) {
    patterns.push("Component-oriented presentation");
  }

  if (types.has("security")) {
    patterns.push("Separated security or middleware modules");
  }

  let architectureType = "General source organization";

  if (
    categories.has("Frontend") &&
    categories.has("Backend")
  ) {
    architectureType =
      "Possible full-stack application";
  } else if (categories.has("Full Stack")) {
    architectureType =
      "Possible full-stack framework application";
  } else if (categories.has("Mobile")) {
    architectureType =
      "Possible mobile application";
  } else if (categories.has("Blockchain")) {
    architectureType =
      "Possible blockchain application";
  } else if (
    categories.has("Machine Learning") ||
    categories.has("Computer Vision")
  ) {
    architectureType =
      "Possible AI or machine learning application";
  } else if (categories.has("Backend")) {
    architectureType =
      "Possible backend application";
  } else if (categories.has("Frontend")) {
    architectureType =
      "Possible frontend application";
  }

  return {
    architectureType,
    designPatterns: patterns,
  };
}

/* ========================================
   Execution Flow Construction

   Builds possible source-level flows.
   Does not execute repository code.
   ======================================== */

export function buildExecutionFlows(
  sourceAnalysis,
  endpoints
) {
  const flows = [];

  const files = asArray(
    sourceAnalysis.sourceFiles
  );

  /* Application startup flows */

  for (const entry of asArray(
    sourceAnalysis.entryPoints
  )) {
    const file = files.find(
      (item) => item.path === entry.file
    );

    if (!file) continue;

    const steps = [
      {
        id: "step-1",

        order: 1,

        title: "Possible application entry point",

        type: "entry",

        description:
          asArray(entry.reasons).join(". "),

        file: file.path,

        language: file.language,

        nextSteps: [],
      },
    ];

    const importedFiles = asArray(file.imports)
      .filter((item) => item.resolvedPath)
      .slice(0, 8);

    for (const item of importedFiles) {
      steps.push({
        id: `step-${steps.length + 1}`,

        order: steps.length + 1,

        title: `Referenced module: ${getFilename(item.resolvedPath)}`,

        type: "dependency",

        description:
          `The entry-point source references ${item.source}. Import order is not a verified execution order.`,

        file: file.path,

        line: item.line,

        language: file.language,

        evidence: item.source,

        nextSteps: [],
      });
    }

    flows.push({
      id: safeId(`startup-${file.path}`),

      title: `Startup structure: ${file.name || getFilename(file.path)}`,

      category: "application-startup",

      description:
        "Possible startup structure derived from entry-point indicators and module references.",

      entryPoint: file.path,

      language: file.language,

      languages: [file.language],

      trigger: "Possible application initialization",

      steps,

      involvedFiles: unique([
        file.path,

        ...importedFiles.map(
          (item) => item.resolvedPath
        ),
      ]),

      analysisMethod: "heuristic-static",

      limitations: [
        "Module references do not establish runtime execution order.",
        "Startup behavior has not been executed or verified.",
      ],
    });
  }

  /* API route flows */

  for (const endpoint of endpoints) {
    if (flows.length >= MAX_EXECUTION_FLOWS) {
      break;
    }

    flows.push({
      id: safeId(
        `api-${endpoint.method}-${endpoint.file}-${endpoint.line}`
      ),

      title: `${endpoint.method} ${endpoint.path}`,

      category: "api-request",

      description:
        "A possible request entry point identified from source route declarations.",

      entryPoint:
        `${endpoint.file}:${endpoint.line}`,

      language: endpoint.language,

      languages: [endpoint.language],

      trigger: "Possible HTTP request",

      steps: [
        {
          id: "step-1",

          order: 1,

          title: "Route declaration",

          type: "route",

          description:
            `A ${endpoint.method} route pattern was detected for ${endpoint.path}.`,

          file: endpoint.file,

          line: endpoint.line,

          language: endpoint.language,

          nextSteps: [],
        },
      ],

      involvedFiles: [endpoint.file],

      analysisMethod: "heuristic-static",

      limitations: [
        "Route prefixes may be unresolved.",
        "Middleware, handler execution and response behavior require further analysis.",
        "No HTTP request was executed.",
      ],
    });
  }

  /* Same-file function relationships */

  for (const file of files) {
    if (flows.length >= MAX_EXECUTION_FLOWS) {
      break;
    }

    const functions = asArray(file.functions);

    for (const fn of functions) {
      if (
        flows.length >= MAX_EXECUTION_FLOWS
      ) {
        break;
      }

      const targets = [];

      for (const call of asArray(fn.calls)) {
        if (call.includes(".")) continue;

        const matches = functions.filter(
          (item) => item.name === call
        );

        if (
          matches.length === 1 &&
          matches[0] !== fn
        ) {
          targets.push(matches[0]);
        }
      }

      if (!targets.length) continue;

      const steps = [
        {
          id: "step-1",

          order: 1,

          title: fn.qualifiedName || fn.name,

          type: "function",

          description:
            "Possible calling function.",

          file: file.path,

          line: fn.startLine,

          endLine: fn.endLine,

          functionName: fn.name,

          language: file.language,

          nextSteps: [],
        },
      ];

      for (const target of targets.slice(0, 8)) {
        steps.push({
          id: `step-${steps.length + 1}`,

          order: steps.length + 1,

          title:
            target.qualifiedName || target.name,

          type: "possible-function-call",

          description:
            `A possible call from ${fn.name} to ${target.name} was detected.`,

          file: file.path,

          line: target.startLine,

          endLine: target.endLine,

          functionName: target.name,

          language: file.language,

          nextSteps: [],
        });
      }

      flows.push({
        id: safeId(
          `function-${file.path}-${fn.startLine}`
        ),

        title:
          `Function relationships: ${fn.qualifiedName || fn.name}`,

        category: "function-call",

        description:
          "Possible same-file function call relationships.",

        entryPoint:
          `${file.path}:${fn.startLine}`,

        language: file.language,

        languages: [file.language],

        steps,

        involvedFiles: [file.path],

        involvedFunctions: unique([
          fn.name,

          ...targets.map((item) => item.name),
        ]),

        analysisMethod: "heuristic-static",

        limitations: [
          "Function resolution is based on matching names.",
          "Call sequence, conditions and runtime dispatch are not verified.",
        ],
      });
    }
  }

  return flows.slice(0, MAX_EXECUTION_FLOWS);
}

/* ========================================
   Architecture Recommendations
   ======================================== */

export function buildArchitectureRecommendations(
  sourceAnalysis,
  nodes,
  endpoints,
  dependencies
) {
  const recommendations = [];

  const roles = new Set(
    asArray(sourceAnalysis.sourceFiles)
      .map((file) => file.role)
  );

  if (
    endpoints.length &&
    !roles.has("service")
  ) {
    recommendations.push(
      "Review whether route handlers contain business logic that would benefit from a separate service layer. Service files may exist outside the analyzed selection."
    );
  }

  if (
    endpoints.length &&
    !roles.has("middleware") &&
    !roles.has("security")
  ) {
    recommendations.push(
      "Verify authentication, authorization and input validation for endpoints that handle protected resources."
    );
  }

  if (!roles.has("test")) {
    recommendations.push(
      "Inspect the complete repository for automated tests and add coverage where important behavior is untested."
    );
  }

  if (dependencies.length) {
    recommendations.push(
      "Review declared dependencies using the relevant package manager and vulnerability scanner. Dependency security has not been verified."
    );
  }

  if (
    asArray(sourceAnalysis.fileRelationships)
      .length === 0
  ) {
    recommendations.push(
      "Use language-specific dependency resolution to improve the accuracy of the architecture graph."
    );
  }

  if (nodes.length > 6) {
    recommendations.push(
      "Document responsibilities and dependency boundaries between application modules."
    );
  }

  recommendations.push(
    "Validate the inferred architecture against the complete repository and deployment configuration."
  );

  return unique(recommendations);
}

/* ========================================
   Testing Structure Detection
   ======================================== */

export function detectTestingStructure(
  sourceFiles,
  technologies
) {
  const testFiles = sourceFiles.filter(
    (file) => file.role === "test"
  );

  const frameworks = technologies
    .filter(
      (item) => item.category === "Testing"
    )
    .map((item) => item.name);

  let detectedTestCount = 0;

  for (const file of testFiles) {
    const content = file.content || "";

    const patterns = [
      /\b(?:test|it)\s*\(/g,
      /\bdef\s+test_\w+\s*\(/g,
      /@Test\b/g,
      /\[(?:Fact|Theory|TestMethod)\]/g,
      /\bfunc\s+Test\w+\s*\(/g,
      /#\[test\]/g,
    ];

    for (const pattern of patterns) {
      detectedTestCount +=
        (content.match(pattern) || []).length;
    }
  }

  return {
    frameworks: unique(frameworks),

    testFiles: testFiles.map(
      (file) => file.path
    ),

    testFileCount: testFiles.length,

    detectedTestCount,

    coveragePercentage: null,

    coverageSource: "not_measured",

    missingTests: [],

    recommendations: [
      "Run the repository's test suite to verify test results and actual code coverage.",
    ],

    limitations: [
      "Test counts are approximate.",
      "Only selected source files were inspected.",
      "No automated tests were executed.",
    ],
  };
}

/* ========================================
   README Documentation Analysis
   ======================================== */

export function analyzeDocumentation(readme) {
  const content =
    typeof readme === "string"
      ? readme.trim()
      : "";

  if (!content) {
    return {
      readmeAvailable: false,

      readmeScore: null,

      description:
        "README content was not available for analysis.",

      strengths: [],

      missingSections: [],

      recommendations: [
        "Verify whether the repository contains accessible project documentation.",
      ],
    };
  }

  const checks = [
    {
      name: "Project overview",
      pattern: /^#\s+.+/m,
    },
    {
      name: "Installation instructions",
      pattern: /installation|getting started|setup/i,
    },
    {
      name: "Usage instructions",
      pattern: /usage|how to use|running/i,
    },
    {
      name: "Configuration",
      pattern: /configuration|environment variables/i,
    },
    {
      name: "Testing",
      pattern: /testing|run tests/i,
    },
    {
      name: "API documentation",
      pattern: /api reference|api endpoints|api documentation/i,
    },
    {
      name: "License information",
      pattern: /\blicense\b/i,
    },
  ];

  const strengths = checks
    .filter((item) => item.pattern.test(content))
    .map((item) => item.name);

  const missingSections = checks
    .filter((item) => !item.pattern.test(content))
    .map((item) => item.name);

  return {
    readmeAvailable: true,

    readmeScore: null,

    description:
      "README inspected using documentation keyword indicators.",

    installationInstructions:
      checks[1].pattern.test(content),

    usageInstructions:
      checks[2].pattern.test(content),

    apiDocumentation:
      checks[5].pattern.test(content),

    licenseAvailable:
      checks[6].pattern.test(content),

    strengths,

    missingSections,

    recommendations: missingSections.map(
      (section) =>
        `Review whether ${section.toLowerCase()} should be documented.`
    ),
  };
}

/* ========================================
   Architecture Context for AI
   ======================================== */

export function buildArchitectureContext(
  analysis,
  maxCharacters = 25000
) {
  const architecture = analysis.architecture || {};

  const context = {
    architectureType:
      architecture.architectureType,

    summary: architecture.summary,

    technologies: [
      ...asArray(architecture.technologies),
    ],

    nodes: [
      ...asArray(architecture.nodes),
    ],

    connections: [
      ...asArray(architecture.connections),
    ],

    database: architecture.database,

    endpoints: [
      ...asArray(analysis.endpoints),
    ],

    executionFlows: [
      ...asArray(analysis.executionFlows),
    ],

    limitations: analysis.limitations,
  };

  const limit = Math.max(
    1000,
    Math.floor(Number(maxCharacters) || 25000)
  );

  let serialized = JSON.stringify(context);

  const removableGroups = [
    "executionFlows",
    "connections",
    "endpoints",
    "nodes",
    "technologies",
  ];

  for (const key of removableGroups) {
    while (
      serialized.length > limit &&
      context[key].length
    ) {
      context[key].pop();

      context.truncated = true;

      serialized = JSON.stringify(context);
    }
  }

  if (serialized.length > limit) {
    return JSON.stringify({
      architectureType:
        architecture.architectureType,

      truncated: true,
    });
  }

  return serialized;
}

/* ========================================
   Main Architecture Analysis Service
   ======================================== */

export function analyzeRepositoryArchitecture(
  sourceAnalysis,
  manifests = [],
  readme = null
) {
  if (
    !sourceAnalysis ||
    !Array.isArray(sourceAnalysis.sourceFiles)
  ) {
    throw new Error(
      "Valid source analysis is required"
    );
  }

  const sourceFiles = sourceAnalysis.sourceFiles
    .filter(
      (file) =>
        file &&
        typeof file.path === "string" &&
        typeof file.content === "string"
    )
    .map((file) => ({
      ...file,

      language:
        file.language ||
        detectLanguage(file.path),
    }));

  const normalizedSourceAnalysis = {
    ...sourceAnalysis,
    sourceFiles,
  };

  const dependencies = collectDependencies(
    manifests
  );

  const technologies = detectTechnologies(
    sourceFiles,
    dependencies,
    manifests
  );

  const databaseEngines = detectDatabaseEngines(
    technologies,
    sourceFiles
  );

  const entities = extractDatabaseEntities(
    sourceFiles
  );

  const databaseRelationships =
    extractDatabaseRelationships(
      sourceFiles,
      entities
    );

  const endpoints = extractApiEndpoints(
    sourceFiles
  );

  const {
    nodes,
    fileNodeMap,
  } = buildArchitectureNodes(
    sourceFiles,
    technologies
  );

  const connections =
    buildArchitectureConnections(
      sourceAnalysis.fileRelationships,
      fileNodeMap
    );

  const modules = buildModules(
    sourceFiles
  );

  const architecturePattern =
    detectArchitectureType(
      nodes,
      technologies
    );

  const executionFlows = buildExecutionFlows(
    normalizedSourceAnalysis,
    endpoints
  );

  const recommendations =
    buildArchitectureRecommendations(
      normalizedSourceAnalysis,
      nodes,
      endpoints,
      dependencies
    );

  const testing = detectTestingStructure(
    sourceFiles,
    technologies
  );

  const documentation =
    analyzeDocumentation(readme);

  const limitations = [
    "Architecture is inferred from selected repository source files.",

    "Dependency manifest parsing supports common declaration formats only.",

    "Detected dependencies do not establish installed versions or runtime usage.",

    "Technology detection does not verify deployment infrastructure.",

    "Database entities and relationships may be incomplete.",

    "API route prefixes, middleware and dynamic routing may be unresolved.",

    "Execution flows are possible static relationships, not runtime traces.",

    "No repository source code was executed.",
  ];

  const architecture = {
    title: "Repository Architecture",

    summary:
      `Inspected ${sourceFiles.length} selected source files. ` +
      `Detected ${technologies.length} technology indicators, ` +
      `${nodes.length} architecture components, ` +
      `${dependencies.length} dependency declarations and ` +
      `${endpoints.length} possible API route declarations.`,

    architectureType:
      architecturePattern.architectureType,

    designPatterns:
      architecturePattern.designPatterns,

    nodes,

    connections,

    technologies,

    modules,

    dependencies,

    database: {
      engine:
        databaseEngines.join(", ") ||
        "Not identified",

      description:
        databaseEngines.length
          ? "Possible database technologies detected from source and dependencies."
          : "No database engine was identified in the selected source.",

      entities,

      relationships: databaseRelationships,
    },

    strengths: [],

    concerns: [],

    recommendations,

    limitations,
  };

  return {
    architecture,

    endpoints,

    executionFlows,

    testing,

    documentation,

    technologies,

    dependencies,

    metrics: {
      technologyCount: technologies.length,

      architectureNodeCount: nodes.length,

      architectureConnectionCount:
        connections.length,

      moduleCount: modules.length,

      dependencyCount: dependencies.length,

      databaseEntityCount: entities.length,

      endpointCount: endpoints.length,

      executionFlowCount:
        executionFlows.length,
    },

    analysisMethod: "heuristic-static",

    limitations,
  };
}

export default analyzeRepositoryArchitecture;
