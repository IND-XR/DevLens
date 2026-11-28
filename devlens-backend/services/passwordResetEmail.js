import nodemailer from "nodemailer";

export function isPasswordResetEmailConfigured() {
  const port = Number(process.env.SMTP_PORT);
  const secure = process.env.SMTP_SECURE?.trim().toLowerCase();

  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535 &&
      (secure === "true" || secure === "false") &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM?.trim()
  );
}

export async function sendPasswordResetEmail(email, resetUrl) {
  if (!isPasswordResetEmailConfigured()) {
    throw new Error("Password reset email is not configured");
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE.trim().toLowerCase() === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Reset your DevLens password",
    text: `Use this link within one hour to reset your DevLens password:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
  });
}
