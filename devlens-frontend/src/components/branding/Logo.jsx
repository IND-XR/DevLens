
import React from "react";

/**
 * DevLens Brand Logo
 *
 * Symbol:
 * - Code bracket represents source code.
 * - Magnifying lens represents inspection.
 * - Check mark represents verification.
 */

const logoSizes = {
  xs: {
    icon: 20,
    text: 16,
    gap: 6,
  },
  sm: {
    icon: 26,
    text: 19,
    gap: 8,
  },
  md: {
    icon: 34,
    text: 24,
    gap: 10,
  },
  lg: {
    icon: 44,
    text: 30,
    gap: 12,
  },
  xl: {
    icon: 64,
    text: 40,
    gap: 14,
  },
};

/* ========================================
   Brand Symbol
   ======================================== */

export function LogoMark({
  size = 34,
  className = "",
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{
        display: "block",
        flexShrink: 0,
      }}
    >
      {/* Source code bracket */}

      <path
        d="M15 10L4 21L15 32"
        stroke="var(--dl-accent, #83D6B0)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Inspection lens */}

      <circle
        cx="28"
        cy="21"
        r="11"
        stroke="var(--dl-text, #E2E8F0)"
        strokeWidth="3.5"
      />

      {/* Lens handle */}

      <path
        d="M36 29L44 37"
        stroke="var(--dl-text, #E2E8F0)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Verification check */}

      <path
        d="M23 21L27 25L34 17"
        stroke="var(--dl-accent, #83D6B0)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ========================================
   Main Logo Component
   ======================================== */

export default function Logo({
  size = "md",
  iconOnly = false,
  showTagline = false,
  className = "",
}) {
  const dimensions =
    logoSizes[size] || logoSizes.md;

  return (
    <span
      className={className}
      role="img"
      aria-label="DevLens — Code Intelligence"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: dimensions.gap,
        flexShrink: 0,
        userSelect: "none",
        verticalAlign: "middle",
      }}
    >
      <LogoMark size={dimensions.icon} />

      {!iconOnly && (
        <span
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            minWidth: 0,
          }}
        >
          {/* Brand name */}

          <span
            style={{
              display: "block",
              fontFamily:
                "var(--dl-font-ui, system-ui)",
              fontSize: dimensions.text,
              fontWeight: 700,
              letterSpacing: "-0.055em",
              lineHeight: 1.05,
              color:
                "var(--dl-text, #E2E8F0)",
              whiteSpace: "nowrap",
            }}
          >
            devlens
            <span
              style={{
                color:
                  "var(--dl-accent, #83D6B0)",
              }}
            >
              .
            </span>
          </span>

          {/* Optional brand tagline */}

          {showTagline && (
            <span
              style={{
                display: "block",
                marginTop: 5,
                fontFamily:
                  "var(--dl-font-ui, system-ui)",
                fontSize:
                  size === "xl" ? 12 : 10,
                fontWeight: 400,
                letterSpacing: "0.015em",
                lineHeight: 1.4,
                color:
                  "var(--dl-text-muted, #8492A6)",
              }}
            >
              Code Intelligence & Engineering
            </span>
          )}
        </span>
      )}
    </span>
  );
}
