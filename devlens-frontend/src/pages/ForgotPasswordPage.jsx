import { authAPI } from "../services/api";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  Mail,

  MailCheck,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

import Layout from "../components/Layout";
import Logo from "../components/branding/Logo";

/* ========================================
   Email Validation
   ======================================== */

const MAX_EMAIL_LENGTH = 254;

const RECOVERY_MESSAGE =
  "If an account exists and email delivery succeeds, a password reset link will be sent.";

function isValidEmail(email) {
  if (typeof email !== "string") {
    return false;
  }

  const normalizedEmail = email.trim().toLowerCase();

  return (
    normalizedEmail.length <= MAX_EMAIL_LENGTH &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  );
}

/* ========================================
   Error Message
   ======================================== */

function ErrorMessage({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-[var(--dl-error)] bg-[var(--dl-error-bg)] p-4"
    >
      <AlertCircle
        size={18}
        className="mt-0.5 shrink-0 text-[var(--dl-error)]"
      />

      <p className="text-sm leading-relaxed text-[var(--dl-error)]">
        {message}
      </p>
    </div>
  );
}

/* ========================================
   Password Recovery Information
   ======================================== */

function RecoveryInformation() {
  return (
    <aside className="hidden flex-col justify-between border-r border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-10 lg:flex">

      <div>
        <Logo size="lg" />

        <div className="mt-14">
          <p className="dl-section-label">
            Account recovery
          </p>

          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight">
            Recover access to your engineering workspace.
          </h2>

          <p className="mt-5 text-sm leading-7 text-[var(--dl-text-secondary)]">
            Reset your password to regain access to your
            repositories, source code analysis and technical
            reports.
          </p>
        </div>

        <div className="mt-10 space-y-6">

          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] text-[var(--dl-accent)]">
              <Mail size={19} />
            </div>

            <div>
              <h3 className="text-sm font-medium">
                Email-based recovery
              </h3>

              <p className="mt-1 text-xs leading-6 text-[var(--dl-text-muted)]">
                Request a password reset link using your
                registered email address.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] text-[var(--dl-accent)]">
              <KeyRound size={19} />
            </div>

            <div>
              <h3 className="text-sm font-medium">
                Temporary reset link
              </h3>

              <p className="mt-1 text-xs leading-6 text-[var(--dl-text-muted)]">
                Password reset links expire after a
                limited period for account protection.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] text-[var(--dl-accent)]">
              <ShieldCheck size={19} />
            </div>

            <div>
              <h3 className="text-sm font-medium">
                Your workspace remains intact
              </h3>

              <p className="mt-1 text-xs leading-6 text-[var(--dl-text-muted)]">
                Resetting your password does not delete
                your saved repositories or analysis reports.
              </p>
            </div>
          </div>

        </div>
      </div>

      <div className="mt-12 border-t border-[var(--dl-border)] pt-5">
        <p className="text-xs text-[var(--dl-text-muted)]">
          DevLens — Code Intelligence & Engineering
        </p>
      </div>

    </aside>
  );
}

/* ========================================
   Recovery Form
   ======================================== */

function RecoveryForm({
  email,
  setEmail,
  loading,
  error,
  onSubmit,
}) {
  return (
    <div className="w-full max-w-md">

      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-sm text-[var(--dl-text-muted)] transition-colors hover:text-[var(--dl-accent)]"
      >
        <ArrowLeft size={16} />
        Back to login
      </Link>

      <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]">
        <KeyRound size={26} />
      </div>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Forgot your password?
      </h1>

      <p className="mt-3 text-sm leading-7 text-[var(--dl-text-muted)]">
        Enter your registered email address to request
        a password reset link.
      </p>

      <form
  onSubmit={onSubmit}
  className="mt-8 space-y-5"
  aria-busy={loading}
>
        <div>
          <label
            htmlFor="recovery-email"
            className="mb-2 block text-sm font-medium"
          >
            Email address
          </label>

          <div className="relative">
            <Mail
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
            />

            <input
              id="recovery-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              autoComplete="email"
              maxLength={MAX_EMAIL_LENGTH}
              placeholder="you@example.com"
              required
              disabled={loading}
              className="field w-full pl-10"
            />
          </div>

          <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
            Use the email associated with your DevLens account.
          </p>
        </div>

        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={loading || !email.trim()}
          className="dl-button dl-button-primary w-full justify-center py-3"
        >
          {loading ? (
            <>
              <Loader2
                size={17}
                className="animate-spin"
              />

              Requesting reset link...
            </>
          ) : (
            <>
              Send reset link
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>

      <div className="mt-7 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
          />

          <p className="text-xs leading-6 text-[var(--dl-text-muted)]">
            For privacy and security, DevLens does not
            disclose whether an email address is registered.
          </p>
        </div>
      </div>

      <p className="mt-7 text-center text-sm text-[var(--dl-text-muted)]">
        Remember your password?{" "}

        <Link
          to="/login"
          className="font-medium text-[var(--dl-accent)] hover:underline"
        >
          Sign in
        </Link>
      </p>

    </div>
  );
}

/* ========================================
   Recovery Success State
   ======================================== */

function RecoverySuccess({
  email,
  message,
  error,
  loading,
  onResend,
  onChangeEmail,
}) {
  return (
    <div
      className="w-full max-w-md"
      aria-live="polite"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-success-bg)] text-[var(--dl-success)]">
        <MailCheck size={30} />
      </div>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Check your email
      </h1>

      <p className="mt-3 text-sm leading-7 text-[var(--dl-text-secondary)]">
        {message || RECOVERY_MESSAGE}
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">
        <Mail
          size={18}
          className="shrink-0 text-[var(--dl-accent)]"
        />

        <span className="break-all text-sm">
          {email}
        </span>
      </div>

      <div className="mt-6 rounded-lg border border-[var(--dl-border)] p-5">
        <h2 className="text-sm font-semibold">
          What to do next
        </h2>

        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-[var(--dl-text-secondary)]">
          <li>Open your email inbox.</li>

          <li>Look for the DevLens password reset email.</li>

          <li>Open the reset link.</li>

          <li>Create a new password and sign in.</li>
        </ol>
      </div>

      <p className="mt-5 text-xs leading-6 text-[var(--dl-text-muted)]">
        Didn't receive an email? Check your spam or junk
        folder and confirm that you entered the correct
        email address.
      </p>

      <div className="mt-5">
        <ErrorMessage message={error} />
      </div>

      <div className="mt-6 space-y-3">
        <Link
          to="/login"
          className="dl-button dl-button-primary w-full justify-center py-3"
        >
          <ArrowLeft size={16} />
          Back to login
        </Link>

        <button
          type="button"
          disabled={loading}
          onClick={onResend}
          className="dl-button dl-button-secondary w-full justify-center py-3"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />

          {loading ? "Requesting..." : "Resend reset link"}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={onChangeEmail}
          className="dl-button dl-button-ghost w-full justify-center"
        >
          Use a different email
        </button>
      </div>

      <p className="mt-5 text-center text-xs text-[var(--dl-text-muted)]">
        Password recovery requests are rate-limited
        to protect your account.
      </p>

    </div>
  );
}

/* ========================================
   Main Forgot Password Page
   ======================================== */

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const requestLock = useRef(false);

  /* ========================================
     Request Password Reset
     ======================================== */


async function requestPasswordReset(address) {
  if (requestLock.current || loading) {
    return;
  }

  setError("");

  const normalizedEmail =
    typeof address === "string"
      ? address.trim().toLowerCase()
      : "";

  /* Validate email address */

  if (!isValidEmail(normalizedEmail)) {
    setError("Please enter a valid email address.");
    return;
  }

  /* Prevent duplicate requests */

  requestLock.current = true;
  setLoading(true);

  try {

     await authAPI.forgotPassword(normalizedEmail);

  /* Preserve account privacy */
    

    /* Preserve account privacy */

    setSubmittedEmail(normalizedEmail);
    setMessage(RECOVERY_MESSAGE);
    setSubmitted(true);

  } catch (requestError) {
    const status =
      requestError?.status ??
      requestError?.statusCode;

    /* Rate limit handling */

    if (status === 429) {
      setError(
        "Too many recovery requests. Please wait before trying again."
      );

      return;
    }

    /* Invalid request */

    if (status === 400) {
      setError(
        "Unable to process this email address. Please check it and try again."
      );

      return;
    }

    /* Service unavailable */

    if (status >= 500) {
      setError(
        "Password recovery is temporarily unavailable. Please try again later."
      );

      return;
    }

    /* Network and other errors */

    setError(
      "Unable to request a password reset link. Please check your connection and try again."
    );

  } finally {
    requestLock.current = false;
    setLoading(false);
  }
}

  
  /* ========================================
     Form Submission
     ======================================== */

  function handleSubmit(event) {
    event.preventDefault();
    requestPasswordReset(email);
  }

  /* ========================================
     Resend Reset Link
     ======================================== */

  function handleResend() {
    requestPasswordReset(submittedEmail);
  }

  /* ========================================
     Change Email Address
     ======================================== */

  function handleChangeEmail() {
  if (requestLock.current || loading) {
    return;
  }

  setEmail(submittedEmail);
  setSubmittedEmail("");
  setSubmitted(false);
  setMessage("");
  setError("");
}

  /* ========================================
     Main Rendering
     ======================================== */

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-64px)] items-center justify-center px-4 py-10 text-[var(--dl-text)] sm:px-6">

        <div className="grid w-full max-w-[1080px] overflow-hidden rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface)] lg:grid-cols-2">

          <RecoveryInformation />

          <main className="flex min-h-[580px] items-center justify-center p-6 sm:p-10 lg:p-12">

            {submitted ? (
              <RecoverySuccess
                email={submittedEmail}
                message={message}
                error={error}
                loading={loading}
                onResend={handleResend}
                onChangeEmail={handleChangeEmail}
              />
            ) : (
              <RecoveryForm
                email={email}
                setEmail={(value) => {
                  setEmail(value);
                  setError("");
                }}
                loading={loading}
                error={error}
                onSubmit={handleSubmit}
              />
            )}

          </main>

        </div>

      </div>
    </Layout>
  );
}
