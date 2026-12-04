
import nodemailer from "nodemailer";

/* ========================================
   Email Provider Configuration
   ======================================== */

const BREVO_API_URL =
  "https://api.brevo.com/v3/smtp/email";

const EMAIL_TIMEOUT_MS = 15000;

const EMAIL_SUBJECT =
  "Reset your DevLens password";

/* ========================================
   Provider Selection
   ======================================== */

function getEmailProvider() {
  return (
    process.env.EMAIL_PROVIDER || "smtp"
  )
    .trim()
    .toLowerCase();
}

/* ========================================
   SMTP Configuration Validation
   ======================================== */

function isSMTPConfigured() {
  const port = Number(
    process.env.SMTP_PORT
  );

  const secure =
    process.env.SMTP_SECURE
      ?.trim()
      .toLowerCase();

  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535 &&
      (secure === "true" ||
        secure === "false") &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM?.trim()
  );
}

/* ========================================
   Brevo Configuration Validation
   ======================================== */

function isBrevoConfigured() {
  const senderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim();

  return Boolean(
    process.env.BREVO_API_KEY?.trim() &&
      senderEmail &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        senderEmail
      )
  );
}

/* ========================================
   Public Configuration Check
   ======================================== */

export function isPasswordResetEmailConfigured() {
  const provider = getEmailProvider();

  if (provider === "brevo") {
    return isBrevoConfigured();
  }

  if (provider === "smtp") {
    return isSMTPConfigured();
  }

  return false;
}

/* ========================================
   Password Reset Email Content
   ======================================== */

function buildEmailText(resetUrl) {
  return [
    "Hello,",
    "",
    "We received a request to reset your DevLens password.",
    "",
    "Use the following link within one hour to reset your password:",
    "",
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
    "",
    "Regards,",
    "DevLens Team",
  ].join("\n");
}

/* ========================================
   SMTP Email Provider
   ======================================== */

async function sendSMTPEmail(
  email,
  resetUrl
) {
  const transporter =
    nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),

      port: Number(
        process.env.SMTP_PORT
      ),

      secure:
        process.env.SMTP_SECURE
          .trim()
          .toLowerCase() === "true",

      requireTLS:
        process.env.SMTP_SECURE
          .trim()
          .toLowerCase() === "false",

      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },

      connectionTimeout:
        EMAIL_TIMEOUT_MS,

      greetingTimeout:
        EMAIL_TIMEOUT_MS,

      socketTimeout:
        EMAIL_TIMEOUT_MS,
    });

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: EMAIL_SUBJECT,
      text: buildEmailText(resetUrl),
    });
  } catch {
    throw new Error(
      "Unable to send password reset email using SMTP."
    );
  } finally {
    transporter.close();
  }
}

/* ========================================
   Brevo HTTPS Email Provider
   ======================================== */

async function sendBrevoEmail(
  email,
  resetUrl
) {
  const payload = {
    sender: {
      name:
        process.env.BREVO_SENDER_NAME
          ?.trim() || "DevLens",

      email:
        process.env.BREVO_SENDER_EMAIL
          .trim(),
    },

    to: [
      {
        email,
      },
    ],

    subject: EMAIL_SUBJECT,

    textContent:
      buildEmailText(resetUrl),
  };

  let response;

  try {
    response = await fetch(
      BREVO_API_URL,
      {
        method: "POST",

        headers: {
          Accept: "application/json",

          "Content-Type":
            "application/json",

          "api-key":
            process.env.BREVO_API_KEY
              .trim(),
        },

        body: JSON.stringify(payload),

        signal: AbortSignal.timeout(
          EMAIL_TIMEOUT_MS
        ),

        redirect: "error",
      }
    );
  } catch {
    throw new Error(
      "Unable to connect to the password reset email provider."
    );
  }

  if (!response.ok) {
    await response.body?.cancel().catch(
      () => {}
    );

    console.error(
      "[Email] Brevo request failed:",
      response.status
    );

    throw new Error(
      "Unable to send password reset email."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error(
      "Invalid response from email provider."
    );
  }

  if (
    typeof result?.messageId !== "string" ||
    !result.messageId.trim()
  ) {
    throw new Error(
      "Email provider did not confirm the request."
    );
  }
}

/* ========================================
   Public Password Reset Email Service
   ======================================== */

export async function sendPasswordResetEmail(
  email,
  resetUrl
) {
  if (
    !isPasswordResetEmailConfigured()
  ) {
    throw new Error(
      "Password reset email is not configured"
    );
  }

  const provider = getEmailProvider();

  if (provider === "brevo") {
    await sendBrevoEmail(
      email,
      resetUrl
    );

    return;
  }

  if (provider === "smtp") {
    await sendSMTPEmail(
      email,
      resetUrl
    );

    return;
  }

  throw new Error(
    "Unsupported email provider."
  );
}
