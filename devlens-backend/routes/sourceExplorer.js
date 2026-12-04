import express from "express";
import mongoose from "mongoose";

import Repository from "../models/Repository.js";
import CodeReview from "../models/CodeReview.js";

const router = express.Router();


/* ========================================
   Validation
   ======================================== */

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateId(id) {
  if (
    typeof id !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(id)
  ) {
    throw httpError("Invalid identifier", 400);
  }

  return new mongoose.Types.ObjectId(id);
}

function readQuery(value, maxLength = 2048) {
  if (value === undefined) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > maxLength ||
    value.includes("\0")
  ) {
    throw httpError("Invalid query parameter");
  }

  return value;
}

/* ========================================
   Secure Report Lookup
   ======================================== */

export async function getOwnedSourceReview(
  id,
  userId
) {
  const identifier = validateId(id);

  const projection =
    "repository sourceFiles languageStatistics " +
    "commitReference analysisStats status";

  let review = await CodeReview.findOne({
    _id: identifier,
    user: userId,
  })
    .select(projection)
    .lean();

  if (!review) {
    const repository = await Repository.findOne({
      _id: identifier,
      user: userId,
    })
      .select("_id")
      .lean();

    if (!repository) {
      throw httpError("Report not found", 404);
    }

    review = await CodeReview.findOne({
      repository: repository._id,
      user: userId,
    })
      .sort({ createdAt: -1, _id: -1 })
      .select(projection)
      .lean();
  }

  if (!review) {
    throw httpError("Report not found", 404);
  }

  const repository = await Repository.findOne({
    _id: review.repository,
    user: userId,
  })
    .select("_id")
    .lean();

  if (!repository) {
    throw httpError("Report not found", 404);
  }

  return review;
}

/* ========================================
   Source File Utilities
   ======================================== */

function getSourceFiles(review) {
  return Array.isArray(review.sourceFiles)
    ? review.sourceFiles.filter(
        (file) =>
          file &&
          typeof file.path === "string" &&
          file.path.length > 0
      )
    : [];
}

function summarizeFile(file) {
  return {
    path: file.path,

    name:
      file.name ||
      file.path.split("/").pop(),

    extension: file.extension || "",

    language: file.language || "Unknown",

    role: file.role || "source",

    size: file.size ?? null,

    lineCount: file.lineCount ?? null,

    description: file.description || "",

    analysisStatus:
      file.analysisStatus || "unknown",

    functionCount:
      file.functions?.length || 0,

    classCount:
      file.classes?.length || 0,

    metrics: file.metrics || {},

    scores: file.scores || {},
  };
}

function findSourceFile(review, path) {
  const requestedPath = readQuery(path);

  if (!requestedPath) {
    throw httpError("File path is required");
  }

  const file = getSourceFiles(review).find(
    (item) => item.path === requestedPath
  );

  if (!file) {
    throw httpError(
      "Source file not found in this report",
      404
    );
  }

  return file;
}

/* ========================================
   Build Directory Tree
   ======================================== */

export function buildSourceTree(files) {
  const root = [];

  const directories = new Map();

  for (const file of files) {
    const parts = file.path
      .split("/")
      .filter(Boolean);

    if (!parts.length) {
      continue;
    }

    let children = root;
    let currentPath = "";

    for (
      let index = 0;
      index < parts.length;
      index++
    ) {
      const name = parts[index];

      currentPath = currentPath
        ? `${currentPath}/${name}`
        : name;

      const isFile =
        index === parts.length - 1;

      if (isFile) {
        children.push({
          type: "file",
          name,
          path: file.path,
          language:
            file.language || "Unknown",
          size: file.size ?? null,
          lineCount:
            file.lineCount ?? null,
        });

        continue;
      }

      if (!directories.has(currentPath)) {
        const directory = {
          type: "directory",
          name,
          path: currentPath,
          children: [],
        };

        directories.set(
          currentPath,
          directory
        );

        children.push(directory);
      }

      children =
        directories.get(currentPath).children;
    }
  }

  function sortNodes(nodes) {
    nodes.sort((first, second) => {
      if (first.type !== second.type) {
        return first.type === "directory"
          ? -1
          : 1;
      }

      return first.name.localeCompare(
        second.name
      );
    });

    for (const node of nodes) {
      if (node.children) {
        sortNodes(node.children);
      }
    }

    return nodes;
  }

  return sortNodes(root);
}

/* ========================================
   Shared Route Handler
   ======================================== */

function sourceHandler(handler) {
  return async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");

      const review =
        await getOwnedSourceReview(
          req.params.id,
          req.user._id
        );

      const result = await handler(
        req,
        review
      );

      return res.json({
        success: true,

        reviewId: review._id,

        repositoryId: review.repository,

        commitReference:
          review.commitReference || null,

        ...result,
      });
    } catch (error) {
      return next(error);
    }
  };
}

/* ========================================
   GET: Source File List
   ======================================== */

router.get(
  "/:id/files",

  sourceHandler((req, review) => {
    const search = readQuery(
      req.query.search,
      256
    ).toLowerCase();

    const language = readQuery(
      req.query.language,
      100
    ).toLowerCase();

    const role = readQuery(
      req.query.role,
      100
    ).toLowerCase();

    const sourceFiles =
      getSourceFiles(review);

    const files = sourceFiles
      .filter((file) => {
        const matchesSearch =
          !search ||
          file.path
            .toLowerCase()
            .includes(search);

        const matchesLanguage =
          !language ||
          language === "all" ||
          String(file.language || "")
            .toLowerCase() === language;

        const matchesRole =
          !role ||
          role === "all" ||
          String(file.role || "")
            .toLowerCase() === role;

        return (
          matchesSearch &&
          matchesLanguage &&
          matchesRole
        );
      })
      .map(summarizeFile);

    return {
      files,

      totalFiles: sourceFiles.length,

      filteredFiles: files.length,

      scope: "analyzed-source-files",
    };
  })
);

/* ========================================
   GET: Source File Tree
   ======================================== */

router.get(
  "/:id/files/tree",

  sourceHandler((req, review) => {
    const files = getSourceFiles(review);

    return {
      tree: buildSourceTree(files),

      totalFiles: files.length,

      scope: "analyzed-source-files",
    };
  })
);

/* ========================================
   GET: Individual Source File
   ======================================== */

router.get(
  "/:id/file",

  sourceHandler((req, review) => {
    const file = findSourceFile(
      review,
      req.query.path
    );

    return {
      file,
    };
  })
);

/* ========================================
   GET: File Explanation
   ======================================== */

router.get(
  "/:id/file/explanation",

  sourceHandler((req, review) => {
    const file = findSourceFile(
      review,
      req.query.path
    );

    return {
      path: file.path,

      language:
        file.language || "Unknown",

      description:
        file.description || "",

      purpose: file.purpose || "",

      role: file.role || "",

      responsibilities:
        file.responsibilities || [],

      explanation:
        file.explanation || null,

      explanations:
        file.explanations || [],

      concepts:
        file.concepts || [],

      designPatterns:
        file.designPatterns || [],

      dependencies:
        file.dependencies || [],

      relatedFiles:
        file.relatedFiles || [],

      strengths:
        file.strengths || [],

      weaknesses:
        file.weaknesses || [],

      recommendations:
        file.recommendations || [],

      analysisMethod:
        file.analysisMethod || "unknown",

      analysisStatus:
        file.analysisStatus || "unknown",

      limitations:
        file.limitations || [],
    };
  })
);

/* ========================================
   GET: Functions and Classes
   ======================================== */

router.get(
  "/:id/file/functions",

  sourceHandler((req, review) => {
    const file = findSourceFile(
      review,
      req.query.path
    );

    const functions = Array.isArray(
      file.functions
    )
      ? file.functions
      : [];

    const classes = Array.isArray(
      file.classes
    )
      ? file.classes
      : [];

    return {
      path: file.path,

      language:
        file.language || "Unknown",

      functions,

      classes,

      functionCount: functions.length,

      classCount: classes.length,

      imports: file.imports || [],

      exports: file.exports || [],
    };
  })
);

/* ========================================
   GET: Language Statistics
   ======================================== */

router.get(
  "/:id/languages",

  sourceHandler((req, review) => {
    const files = getSourceFiles(review);

    const languageMap = new Map();

    let totalLines = 0;

    for (const file of files) {
      const language =
        file.language || "Unknown";

      const lines = Number.isFinite(
        file.lineCount
      )
        ? Math.max(0, file.lineCount)
        : 0;

      if (!languageMap.has(language)) {
        languageMap.set(language, {
          language,
          fileCount: 0,
          lineCount: 0,
          functionCount: 0,
          classCount: 0,
        });
      }

      const item =
        languageMap.get(language);

      item.fileCount++;

      item.lineCount += lines;

      item.functionCount +=
        file.functions?.length || 0;

      item.classCount +=
        file.classes?.length || 0;

      totalLines += lines;
    }

    const languages = Array.from(
      languageMap.values()
    )
      .map((item) => ({
        ...item,

        percentage: totalLines
          ? Number(
              (
                (item.lineCount /
                  totalLines) *
                100
              ).toFixed(2)
            )
          : 0,
      }))
      .sort(
        (first, second) =>
          second.lineCount -
          first.lineCount
      );

    return {
      languages,

      primaryLanguage:
        languages[0]?.language || null,

      totalLanguages: languages.length,

      totalFiles: files.length,

      totalLines,

      scope: "analyzed-source-files",

      percentageBasis: "line-count",
    };
  })
);

export default router;