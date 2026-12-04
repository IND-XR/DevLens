
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";

import Layout from "../components/Layout";
import Logo from "../components/branding/Logo";
import { request } from "../services/api";

/* ========================================
   Reset Token Validation
   ======================================== */

function isValidToken(token) {
  return /^[a-f0-9]{64}$/i.test(token || "");
}

/* ========================================
   Password Validation
   ======================================== */

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

function getPasswordBytes(password) {
  return new TextEncoder().encode(password).length;
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= MIN_PASSWORD_LENGTH &&
    getPasswordBytes(password) <= MAX_PASSWORD_BYTES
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
      className="flex items-start gap-3 rounded-lg border border-[var(--dl-error)] bg-[var(--dl-error-bg)] p-4 text-sm text-[var(--dl-error)]"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0" />

      <p className="leading-relaxed">
        {message}
      </p>
    </div>
  );
}

/* ========================================
   Password Input
   ======================================== */

function PasswordInput({
  id,
  label,
  value,
  onChange,
  disabled,
  placeholder,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium"
      >
        {label}
      </label>

      <div className="relative">
        <LockKeyhole
          size={17}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
        />

        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="new-password"
         minLength={MIN_PASSWORD_LENGTH}
          required
          disabled={disabled}
          className="field w-full pl-10 pr-11"
        />

        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
        >
          {visible ? (
            <EyeOff size={17} />
          ) : (
            <Eye size={17} />
          )}
        </button>
      </div>
    </div>
  );
}

/* ========================================
   Password Requirements
   ======================================== */


function PasswordRequirements({
  password,
  confirmPassword,
}) {
  const bytes = getPasswordBytes(password);

  const requirements = [
    {
      label: "At least 8 characters",
      valid: password.length >= MIN_PASSWORD_LENGTH,
    },
    {
      label: "Maximum 72 UTF-8 bytes",
      valid:
        Boolean(password) &&
        bytes <= MAX_PASSWORD_BYTES,
    },
    {
      label: "Passwords match",
      valid:
        Boolean(password) &&
        password === confirmPassword,
    },
  ];

  return (
    <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">

      <p className="mb-3 text-xs font-semibold">
        Password requirements
      </p>

      <div className="space-y-3">
        {requirements.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-2 text-xs"
            style={{
              color: item.valid
                ? "var(--dl-success)"
                : "var(--dl-text-muted)",
            }}
          >
            {item.valid ? (
              <CheckCircle2 size={15} />
            ) : (
              <span className="h-3.5 w-3.5 rounded-full border border-current" />
            )}

            {item.label}
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--dl-border)] pt-3 text-xs">
        <span className="text-[var(--dl-text-muted)]">
          Password size
        </span>

        <span
          style={{
            color:
              bytes > MAX_PASSWORD_BYTES
                ? "var(--dl-error)"
                : "var(--dl-text-muted)",
          }}
        >
          {bytes} / {MAX_PASSWORD_BYTES} bytes
        </span>
      </div>

      <p className="mt-3 text-xs leading-6 text-[var(--dl-text-muted)]">
        Use a long, unique password that you do not
        use for other accounts.
      </p>

    </div>
  );
}

/* ========================================
   Security Information Panel
   ======================================== */

function SecurityInformation() {
  const features = [
    {
      icon: KeyRound,
      title: "Single-use recovery link",
      description:
        "Your reset token becomes invalid after a successful password reset.",
    },
    {
      icon: ShieldCheck,
      title: "Password protection",
      description:
        "Your new password is processed and hashed by the authentication backend.",
    },
    {
      icon: LockKeyhole,
      title: "Protected workspace",
      description:
        "Your repositories, analysis history and technical reports remain unchanged.",
    },
    {
  icon: ShieldCheck,
  title: "Existing session revocation",
  description:
    "Resetting your password invalidates existing authentication sessions for your account.",
},
  ];

  return (
    <aside className="hidden flex-col justify-between border-r border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-10 lg:flex">
      <div>
        <Logo size="lg" />

        <div className="mt-14">
          <p className="dl-section-label">
            Account security
          </p>

          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight">
            Restore access to your developer workspace.
          </h2>

          <p className="mt-5 text-sm leading-7 text-[var(--dl-text-secondary)]">
            Create a new password and continue exploring,
            reviewing and improving your repositories
            with DevLens.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <div
                key={feature.title}
                className="flex items-start gap-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] text-[var(--dl-accent)]">
                  <Icon size={19} />
                </div>

                <div>
                  <h3 className="text-sm font-medium">
                    {feature.title}
                  </h3>

                  <p className="mt-1 text-xs leading-6 text-[var(--dl-text-muted)]">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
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
   Reset Password Form
   ======================================== */

function ResetPasswordForm({
  password,
  confirmPassword,
  setPassword,
  setConfirmPassword,
  loading,
  error,
  onSubmit,
}) {
  const valid =
  isValidPassword(password) &&
  password === confirmPassword;

  return (
    <div className="w-full max-w-md">
      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-sm text-[var(--dl-text-muted)] hover:text-[var(--dl-accent)]"
      >
        <ArrowLeft size={16} />
        Back to login
      </Link>

      <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]">
        <LockKeyhole size={26} />
      </div>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Create a new password
      </h1>

      <p className="mt-3 text-sm leading-7 text-[var(--dl-text-muted)]">
        Choose a new password to securely access
        your DevLens account.
      </p>

      <form
        onSubmit={onSubmit}
        className="mt-8 space-y-5"
      >
        <PasswordInput
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          disabled={loading}
          placeholder="Enter new password"
        />

        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          disabled={loading}
          placeholder="Confirm new password"
        />

        <PasswordRequirements
          password={password}
          confirmPassword={confirmPassword}
        />

        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={loading || !valid}
          className="dl-button dl-button-primary w-full justify-center py-3"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Updating password...
            </>
          ) : (
            <>
              Reset password
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link
          to="/forgot-password"
          className="text-xs text-[var(--dl-accent)] hover:underline"
        >
          Request another reset link
        </Link>
      </div>
    </div>
  );
}

/* ========================================
   Invalid or Expired Link State
   ======================================== */

function InvalidLinkState() {
  return (
    <div className="w-full max-w-md">
      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-error-bg)] text-[var(--dl-error)]">
        <AlertCircle size={30} />
      </div>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Reset link unavailable
      </h1>

      <p className="mt-3 text-sm leading-7 text-[var(--dl-text-secondary)]">
        This password reset link is invalid, has expired,
        or has already been used.
      </p>

      <div className="mt-6 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-5">
        <h2 className="text-sm font-semibold">
          Possible reasons
        </h2>

        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-[var(--dl-text-muted)]">
          <li>The reset link has expired.</li>
          <li>The password was already reset.</li>
          <li>A newer reset link was requested.</li>
          <li>The link is incomplete or incorrect.</li>
        </ul>
      </div>

      <p className="mt-5 text-xs leading-6 text-[var(--dl-text-muted)]">
        Request a new password reset link using your
        registered email address.
      </p>

      <div className="mt-6 space-y-3">
        <Link
          to="/forgot-password"
          className="dl-button dl-button-primary w-full justify-center py-3"
        >
          <RefreshCw size={16} />
          Request new reset link
        </Link>

        <Link
          to="/login"
          className="dl-button dl-button-secondary w-full justify-center py-3"
        >
          <ArrowLeft size={16} />
          Back to login
        </Link>
      </div>
    </div>
  );
}

/* ========================================
   Password Reset Success State
   ======================================== */

function SuccessState() {
  return (
    <div
      className="w-full max-w-md"
      role="status"
      aria-live="polite"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--dl-border)] bg-[var(--dl-success-bg)] text-[var(--dl-success)]">
        <CheckCircle2 size={32} />
      </div>

      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Password updated
      </h1>

      <p className="mt-3 text-sm leading-7 text-[var(--dl-text-secondary)]">
        Your password has been reset successfully.
        You can now sign in using your new password.
      </p>

      <div className="mt-6 space-y-4 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-5">
        {[
  "Your new password has been saved.",
  "The password reset token is no longer valid.",
  "Previous authentication sessions have been revoked.",
  "Your repositories and reports remain unchanged.",
].map((item) => (
          <div
            key={item}
            className="flex items-start gap-3 text-sm"
          >
            <CheckCircle2
              size={17}
              className="mt-0.5 shrink-0 text-[var(--dl-success)]"
            />

            <span>{item}</span>
          </div>
        ))}
      </div>

      <Link
  to="/login"
  replace
  state={{
    reason: "password-reset",
  }}
  className="dl-button dl-button-primary mt-7 w-full justify-center py-3"
>
  Continue to login
  <ArrowRight size={17} />
</Link>

      <p className="mt-5 text-center text-xs text-[var(--dl-text-muted)]">
        Use your registered email and new password.
      </p>
    </div>
  );
}

/* ========================================
   Main Reset Password Page
   ======================================== */

export default function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);

  const requestLock = useRef(false);

  /* ========================================
     Submit New Password
     ======================================== */

  
async function handleSubmit(event) {
  event.preventDefault();

  if (
    requestLock.current ||
    loading ||
    complete ||
    invalidLink
  ) {
    return;
  }

  setError("");

  /* Validate reset token */

  if (!isValidToken(token)) {
    setInvalidLink(true);
    return;
  }

  /* Validate password length */

  if (password.length < MIN_PASSWORD_LENGTH) {
    setError(
      "Password must contain at least 8 characters."
    );
    return;
  }

  /* Validate bcrypt byte limit */

  if (getPasswordBytes(password) > MAX_PASSWORD_BYTES) {
    setError(
      "Password must not exceed 72 UTF-8 bytes."
    );
    return;
  }

  /* Validate password confirmation */

  if (password !== confirmPassword) {
    setError("Passwords do not match.");
    return;
  }

  /* Prevent duplicate requests */

  requestLock.current = true;
  setLoading(true);

  try {
    await request("/auth/reset-password", {
      method: "POST",

      // Password recovery is a public endpoint.
      auth: false,

      // Recovery errors must not trigger global logout.
      handleUnauthorized: false,

      body: JSON.stringify({
        token,
        password,
      }),
    });

    /* Clear sensitive form values */

    setPassword("");
    setConfirmPassword("");
    setError("");

    /* Display success state */

    setComplete(true);

    /* Remove consumed token from current URL */

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        next.delete("token");

        return next;
      },
      { replace: true }
    );

  } catch (requestError) {
    const status =
      requestError?.status ??
      requestError?.statusCode;

    const code = requestError?.code;

    const message =
      requestError?.message ||
      "Unable to reset your password. Please try again.";

    /* Invalid, expired or consumed reset token */

    const invalidResetToken =
      status === 400 &&
      (
        code === "INVALID_RESET_TOKEN" ||
        code === "RESET_TOKEN_EXPIRED" ||
        /(?:reset link|reset token).*(?:invalid|expired|used)|(?:invalid|expired).*(?:reset link|reset token)/i.test(
          message
        )
      );

    if (invalidResetToken) {
      setInvalidLink(true);

      setPassword("");
      setConfirmPassword("");

      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);

          next.delete("token");

          return next;
        },
        { replace: true }
      );

      return;
    }

    /* Rate limit handling */

    if (status === 429) {
      setError(
        "Too many password reset attempts. Please wait before trying again."
      );

      return;
    }

    /* Server availability */

    if (status >= 500) {
      setError(
        "Password recovery is temporarily unavailable. Please try again later."
      );

      return;
    }

    /* Other request errors */

    setError(message);

  } finally {
    requestLock.current = false;
    setLoading(false);
  }
}


  /* ========================================
     Main Rendering
     ======================================== */

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-64px)] items-center justify-center px-4 py-10 text-[var(--dl-text)] sm:px-6">
        <div className="grid w-full max-w-[1080px] overflow-hidden rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface)] lg:grid-cols-2">

          <SecurityInformation />

          <main className="flex min-h-[580px] items-center justify-center p-6 sm:p-10 lg:p-12">

            {complete ? (
              <SuccessState />
            ) : invalidLink || !isValidToken(token) ? (
              <InvalidLinkState />
            ) : (
              <ResetPasswordForm
                password={password}
                confirmPassword={confirmPassword}
                setPassword={(value) => {
                  setPassword(value);
                  setError("");
                }}
                setConfirmPassword={(value) => {
                  setConfirmPassword(value);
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
