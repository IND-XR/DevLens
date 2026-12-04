import { useRef, useState } from "react";

import {
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Github,
  ScanSearch,
  ShieldCheck,
  FileCode2,
  GitBranch,
  AlertCircle,
  Terminal,
  Check,
} from "lucide-react";

import Layout from "../components/Layout";
import Logo from "../components/branding/Logo";
import { useAuth } from "../context/AuthContext";

/* ========================================
   Authentication Validation
   ======================================== */

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const MAX_NAME_LENGTH = 80;

function getPasswordBytes(password) {
  return new TextEncoder().encode(password).length;
}

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= MIN_PASSWORD_LENGTH &&
    getPasswordBytes(password) <= MAX_PASSWORD_BYTES
  );
}

/* ========================================
   Authentication Features
   ======================================== */

const features = [
  {
    icon: Github,
    title: "Repository intelligence",
    description:
      "Analyze supported GitHub repositories.",
  },
  {
    icon: FileCode2,
    title: "Source-level findings",
    description:
      "Understand issues with source code evidence.",
  },
  {
    icon: ShieldCheck,
    title: "Security inspection",
    description:
      "Identify potential security risks.",
  },
  {
    icon: ScanSearch,
    title: "Engineering insights",
    description:
      "Discover actionable code improvements.",
  },
];

/* ========================================
   Authentication Information Panel
   ======================================== */

function AuthInformation() {
  return (
    <aside
      className="
        relative hidden min-h-[720px]
        flex-col justify-between
        overflow-hidden
        border-r border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        p-10 lg:flex xl:p-16
      "
    >
      <div>
        <Logo size="lg" showTagline />

        <div className="mt-16">
          <div
            className="
              inline-flex items-center gap-2
              rounded-md border
              border-[var(--dl-border)]
              px-3 py-1.5
            "
          >
            <Terminal
              size={14}
              className="text-[var(--dl-accent)]"
            />

            <span
              className="
                dl-mono text-[11px]
                text-[var(--dl-text-secondary)]
              "
            >
              Developer workspace
            </span>
          </div>

          <h2
            className="
              dl-heading mt-6
              max-w-lg text-4xl
              leading-tight xl:text-5xl
            "
          >
            Better code begins with
            <span
              className="
                mt-2 block
                text-[var(--dl-accent)]
              "
            >
              better understanding.
            </span>
          </h2>

          <p
            className="
              dl-description mt-5
              max-w-md text-sm
            "
          >
            Your workspace for repository
            inspection, code understanding
            and informed engineering decisions.
          </p>
        </div>

        {/* Platform Features */}

        <div className="mt-10 space-y-6">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <div
                key={feature.title}
                className="flex items-start gap-4"
              >
                <div
                  className="
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-md border
                    border-[var(--dl-border)]
                    bg-[var(--dl-surface)]
                    text-[var(--dl-accent)]
                  "
                >
                  <Icon
                    size={19}
                    strokeWidth={1.8}
                  />
                </div>

                <div>
                  <h3
                    className="
                      text-sm font-medium
                      text-[var(--dl-text)]
                    "
                  >
                    {feature.title}
                  </h3>

                  <p
                    className="
                      mt-1 text-xs
                      text-[var(--dl-text-muted)]
                    "
                  >
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Terminal Preview */}

      <div
        className="
          mt-12 overflow-hidden
          rounded-lg border
          border-[var(--dl-border)]
          bg-[var(--dl-editor-bg)]
        "
      >
        <div
          className="
            flex items-center justify-between
            border-b border-[var(--dl-border)]
            px-4 py-3
          "
        >
          <div className="flex items-center gap-2">
            <Terminal
              size={14}
              className="text-[var(--dl-text-muted)]"
            />

            <span
              className="
                dl-mono text-[11px]
                text-[var(--dl-text-secondary)]
              "
            >
              Analysis workflow
            </span>
          </div>

          <span
            className="
              dl-status dl-status-neutral
            "
          >
            Example
          </span>
        </div>

        <div
          className="
            space-y-3 p-4
            font-mono text-xs
          "
        >
          <div className="flex items-center gap-2">
            <span className="text-[var(--dl-accent)]">
              $
            </span>

            <span className="text-[var(--dl-text)]">
              repository analysis
            </span>
          </div>

          <div
            className="
              flex items-center gap-2
              text-[var(--dl-text-secondary)]
            "
          >
            <GitBranch
              size={14}
              className="text-[var(--dl-info)]"
            />

            Connect GitHub repository
          </div>

          <div
            className="
              flex items-center gap-2
              text-[var(--dl-text-secondary)]
            "
          >
            <FileCode2
              size={14}
              className="text-[var(--dl-syntax)]"
            />

            Inspect eligible source files
          </div>

          <div
            className="
              flex items-center gap-2
              text-[var(--dl-text-secondary)]
            "
          >
            <ScanSearch
              size={14}
              className="text-[var(--dl-warning)]"
            />

            Review potential issues
          </div>

          <div
            className="
              flex items-center gap-2
              text-[var(--dl-accent)]
            "
          >
            <ArrowRight size={14} />
            Explore analysis report
          </div>
        </div>
      </div>

      <p
        className="
          mt-6 text-[11px]
          text-[var(--dl-text-muted)]
        "
      >
        AI-assisted analysis supports manual
        code review and engineering judgment.
      </p>
    </aside>
  );
}

/* ========================================
   Reusable Authentication Input
   ======================================== */

function AuthInput({
  id,
  label,
  icon: Icon,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  required = true,
  minLength,
maxLength,
disabled = false,
  rightElement,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="
          mb-2 block text-xs
          font-medium
          text-[var(--dl-text-secondary)]
        "
      >
        {label}
      </label>

      <div className="relative">
        <Icon
          size={17}
          strokeWidth={1.8}
          aria-hidden="true"
          className="
            pointer-events-none
            absolute left-3 top-1/2
            -translate-y-1/2
            text-[var(--dl-text-muted)]
          "
        />

        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          className={`
            field min-h-[48px] pl-10
            ${rightElement ? "pr-12" : "pr-4"}
          `}
        />

        {rightElement && (
          <div
            className="
              absolute right-2 top-1/2
              -translate-y-1/2
            "
          >
            {rightElement}
          </div>
        )}
      </div>
    </div>
  );
}

/* ========================================
   Password Requirements
   ======================================== */


function PasswordRequirements({ password }) {
  const bytes = getPasswordBytes(password);

  const requirements = [
    {
      label: "At least 8 characters",
      valid: password.length >= MIN_PASSWORD_LENGTH,
    },
    {
      label: "Maximum 72 UTF-8 bytes",
      valid: Boolean(password) && bytes <= MAX_PASSWORD_BYTES,
    },
  ];

  return (
    <div className="mt-3 space-y-2">
      {requirements.map((item) => (
        <div
          key={item.label}
          className="flex items-center gap-2 text-[11px]"
          style={{
            color: item.valid
              ? "var(--dl-success)"
              : "var(--dl-text-muted)",
          }}
        >
          {item.valid ? (
            <Check size={14} />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          )}

          {item.label}
        </div>
      ))}

      <div className="flex items-center justify-between text-[11px]">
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
    </div>
  );
}


/* ========================================
   Authentication Notification
   ======================================== */

function AuthNotification({ reason }) {
  const notifications = {
    "password-changed": {
      type: "success",
      title: "Password updated successfully",
      message:
        "Your previous sessions have been revoked. Sign in using your new password.",
    },

    "password-reset": {
      type: "success",
      title: "Password reset successfully",
      message:
        "You can now sign in using your new password.",
    },

    "session-expired": {
      type: "error",
      title: "Session expired",
      message:
        "Your session is no longer valid. Please sign in again.",
    },

    "session-revoked": {
      type: "error",
      title: "Session revoked",
      message:
        "Your account session has changed. Please sign in again.",
    },
  };

  const notification = notifications[reason];

  if (!notification) return null;

  const success = notification.type === "success";

  const Icon = success
    ? CheckCircle2
    : AlertCircle;

  return (
    <div
      role={success ? "status" : "alert"}
      className="mb-6 flex items-start gap-3 rounded-lg border p-4"
      style={{
        borderColor: success
          ? "var(--dl-success)"
          : "var(--dl-error)",

        backgroundColor: success
          ? "var(--dl-success-bg)"
          : "var(--dl-error-bg)",

        color: success
          ? "var(--dl-success)"
          : "var(--dl-error)",
      }}
    >
      <Icon
        size={19}
        className="mt-0.5 shrink-0"
      />

      <div>
        <p className="text-sm font-medium">
          {notification.title}
        </p>

        <p className="mt-1 text-xs leading-relaxed">
          {notification.message}
        </p>
      </div>
    </div>
  );
}



/* ========================================
   Authentication Form
   ======================================== */

function AuthForm({ register }) {
  const navigate = useNavigate();
  const location = useLocation();

  const {
  login,
  register: registerUser,
  sessionExpired,
  dismissSessionExpired,
} = useAuth();

  const requestLock = useRef(false);
const notificationReason = register
  ? null
  : location.state?.reason ||
    (sessionExpired ? "session-expired" : null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  /* Update Form Fields */

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    if (error) {
      setError("");
    }
  }

  /* Handle Authentication */

  

async function handleSubmit(event) {
  event.preventDefault();

  if (requestLock.current || loading) {
    return;
  }

  setError("");

  const email = form.email.trim().toLowerCase();
  const name = form.name.trim();
  const password = form.password;

  /* Registration validation */

  if (register && !name) {
    setError("Please enter your full name.");
    return;
  }

  if (register && name.length > MAX_NAME_LENGTH) {
    setError(
      "Your name must not exceed 80 characters."
    );
    return;
  }

  /* Email validation */

  if (!isValidEmail(email)) {
    setError("Please enter a valid email address.");
    return;
  }

  /* Password validation */

  if (!password) {
    setError("Please enter your password.");
    return;
  }

  if (register && !isValidPassword(password)) {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        "Password must contain at least 8 characters."
      );
    } else {
      setError(
        "Password must not exceed 72 UTF-8 bytes."
      );
    }

    return;
  }

  /* Prevent duplicate requests */

  requestLock.current = true;
  setLoading(true);

  try {
    if (register) {
      await registerUser({
        name,
        email,
        password,
      });
    } else {
      await login({
        email,
        password,
      });
    }

    dismissSessionExpired();

    setForm({
      name: "",
      email: "",
      password: "",
    });

    navigate("/dashboard", {
      replace: true,
    });

  } catch (requestError) {
    setError(
      requestError?.message ||
        "Unable to authenticate. Please try again."
    );

  } finally {
    requestLock.current = false;
    setLoading(false);
  }
}


  return (
    <div
      className="
        flex min-h-[720px] flex-col
        justify-center
        px-5 py-12
        sm:px-10 xl:px-16
      "
    >
      <div className="mx-auto w-full max-w-[420px]">
        {/* Back Navigation */}

        <Link
          to="/"
          className="
            mb-10 inline-flex items-center
            gap-2 text-xs
            text-[var(--dl-text-muted)]
            hover:text-[var(--dl-accent)]
          "
        >
          <ArrowLeft size={15} />
          Back to home
        </Link>

        {/* Mobile Logo */}

        <div className="mb-8 lg:hidden">
          <Logo size="lg" showTagline />
        </div>

        {/* Form Heading */}

        <div className="mb-8">
          <p className="dl-section-label mb-3">
            {register
              ? "Get started"
              : "Developer workspace"}
          </p>

          <h1
            className="
              dl-heading text-3xl
              sm:text-4xl
            "
          >
            {register
              ? "Create your account."
              : "Welcome back."}
          </h1>

          <p
            className="
              dl-description mt-3
              text-sm
            "
          >
            {register
              ? "Create your DevLens account and start exploring repositories."
              : "Sign in to continue to your DevLens workspace."}
          </p>
        </div>

        {/* Login / Register Switch */}

        <div
          className="
            mb-8 grid grid-cols-2 gap-1
            rounded-lg border
            border-[var(--dl-border)]
            bg-[var(--dl-surface-secondary)]
            p-1
          "
        >
          <Link
            to="/login"
            aria-current={
              !register ? "page" : undefined
            }
            className={`
              rounded-md px-4 py-2.5
              text-center text-xs
              font-medium transition-colors
              ${
                !register
                  ? "bg-[var(--dl-surface-hover)] text-[var(--dl-text)]"
                  : "text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
              }
            `}
          >
            Sign in
          </Link>

          <Link
            to="/register"
            aria-current={
              register ? "page" : undefined
            }
            className={`
              rounded-md px-4 py-2.5
              text-center text-xs
              font-medium transition-colors
              ${
                register
                  ? "bg-[var(--dl-surface-hover)] text-[var(--dl-text)]"
                  : "text-[var(--dl-text-muted)] hover:text-[var(--dl-text)]"
              }
            `}
          >
            Create account
          </Link>
        </div>

        {/* Authentication Form */}
        <AuthNotification reason={notificationReason} />

        

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
          aria-busy={loading}
        >
          {/* Full Name */}

          {register && (
            <AuthInput
              id="name"
              label="Full name"
              icon={UserRound}
              placeholder="Enter your full name"
              autoComplete="name"
              value={form.name}
              disabled={loading}
              onChange={(event) =>
                updateField(
                  "name",
                  event.target.value
                )
              }
            />
          )}

          {/* Email Address */}

          <AuthInput
            id="email"
            label="Email address"
            icon={Mail}
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={form.email}
            disabled={loading}
            onChange={(event) =>
              updateField(
                "email",
                event.target.value
              )
            }
          />

          {/* Password */}

          <div>
            <AuthInput
              id="password"
              label="Password"
              icon={LockKeyhole}
              type={
                showPassword
                  ? "text"
                  : "password"
              }
              placeholder={
                register
                  ? "Create a password"
                  : "Enter your password"
              }
              autoComplete={
                register
                  ? "new-password"
                  : "current-password"
              }
              value={form.password}
              minLength={
  register ? MIN_PASSWORD_LENGTH : undefined
}
              disabled={loading}
              onChange={(event) =>
                updateField(
                  "password",
                  event.target.value
                )
              }
              rightElement={
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  aria-pressed={showPassword}
                  onClick={() =>
                    setShowPassword(
                      (previous) => !previous
                    )
                  }
                  className="dl-icon-button"
                >
                  {showPassword ? (
                    <EyeOff size={17} />
                  ) : (
                    <Eye size={17} />
                  )}
                </button>
              }
            />

            {register && (
              <PasswordRequirements
                password={form.password}
              />
            )}
          </div>

          {/* Forgot Password */}

          {!register && (
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="
                  text-xs font-medium
                  text-[var(--dl-accent)]
                  hover:underline
                "
              >
                Forgot password?
              </Link>
            </div>
          )}

          {/* Error Message */}

          {error && (
            <div
              role="alert"
              className="
                flex items-start gap-3
                rounded-md border
                border-[var(--dl-error)]
                bg-[var(--dl-error-bg)]
                p-3
              "
            >
              <AlertCircle
                size={17}
                className="
                  mt-0.5 shrink-0
                  text-[var(--dl-error)]
                "
              />

              <p
                className="
                  break-words text-xs
                  leading-relaxed
                  text-[var(--dl-error)]
                "
              >
                {error}
              </p>
            </div>
          )}

          {/* Submit Button */}

          <button
            type="submit"
            disabled={loading}
            className="
              dl-button dl-button-primary
              min-h-[48px] w-full
            "
          >
            {loading ? (
              <>
                <span
                  className="dl-spinner"
                  aria-hidden="true"
                  style={{
                    borderColor:
                      "rgba(0,0,0,0.15)",
                    borderTopColor:
                      "var(--dl-accent-text)",
                  }}
                />

                {register
                  ? "Creating account..."
                  : "Signing in..."}
              </>
            ) : (
              <>
                {register
                  ? "Create account"
                  : "Sign in"}

                <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        {/* Authentication Navigation */}

        <div
          className="
            mt-7 text-center text-xs
            text-[var(--dl-text-muted)]
          "
        >
          {register
            ? "Already have an account? "
            : "New to DevLens? "}

          <Link
            to={
              register
                ? "/login"
                : "/register"
            }
            className="
              font-medium
              text-[var(--dl-accent)]
              hover:underline
            "
          >
            {register
              ? "Sign in"
              : "Create an account"}
          </Link>
        </div>

        {/* Account Information */}

        <div
          className="
            mt-8 flex items-start gap-3
            border-t
            border-[var(--dl-border)]
            pt-6
          "
        >
          <LockKeyhole
            size={16}
            className="
              mt-0.5 shrink-0
              text-[var(--dl-text-muted)]
            "
          />

          <p
            className="
              text-[11px] leading-relaxed
              text-[var(--dl-text-muted)]
            "
          >
            Your DevLens account provides
            access to your repository analysis
            history and personal workspace.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Main Authentication Page
   ======================================== */

export default function AuthPage({
  register = false,
}) {
  return (
    <Layout>
      <div
        className="
          mx-auto min-h-[calc(100vh-64px)]
          max-w-[1600px]
          bg-[var(--dl-bg)]
          text-[var(--dl-text)]
        "
      >
        <div
          className="
            grid grid-cols-1
            lg:grid-cols-[1.05fr_0.95fr]
          "
        >
          <AuthInformation />

          <AuthForm
            key={register ? "register" : "login"}
            register={register}
          />
        </div>
      </div>
    </Layout>
  );
}