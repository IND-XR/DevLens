
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  User,
  Mail,
  Shield,
  LockKeyhole,
  Eye,
  EyeOff,
  Save,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings,
  KeyRound,
  Github,
  Code2,
} from "lucide-react";

import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { request } from "../services/api";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const MAX_NAME_LENGTH = 80;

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
   Utility Functions
   ======================================== */

function getInitials(name) {
  return String(name || "User")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function formatDate(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

/* ========================================
   Feedback Message
   ======================================== */

function FeedbackMessage({ message, type = "success" }) {
  if (!message) return null;

  const success = type === "success";
  const Icon = success ? CheckCircle2 : AlertCircle;

  return (
    <div
      role={success ? "status" : "alert"}
      className="flex items-start gap-3 rounded-lg border p-3 text-sm"
      style={{
        color: success
          ? "var(--dl-success)"
          : "var(--dl-error)",

        backgroundColor: success
          ? "var(--dl-success-bg)"
          : "var(--dl-error-bg)",

        borderColor: success
          ? "var(--dl-success)"
          : "var(--dl-error)",
      }}
    >
      <Icon size={17} className="mt-0.5 shrink-0" />

      <span>{message}</span>
    </div>
  );
}

/* ========================================
   Section Heading
   ======================================== */

function SectionHeading({
  icon: Icon,
  title,
  description,
}) {
  return (
    <div className="flex items-start gap-3 border-b border-[var(--dl-border)] p-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] text-[var(--dl-accent)]">
        <Icon size={19} />
      </div>

      <div>
        <h2 className="font-semibold">
          {title}
        </h2>

        <p className="mt-1 text-xs leading-relaxed text-[var(--dl-text-muted)]">
          {description}
        </p>
      </div>
    </div>
  );
}

/* ========================================
   Profile Summary
   ======================================== */

function ProfileSummary({ user }) {
  return (
    <section className="dl-panel overflow-hidden">
      <div className="h-20 border-b border-[var(--dl-border)] bg-[var(--dl-surface-secondary)]" />

      <div className="px-5 pb-5">
        <div className="-mt-10 flex h-20 w-20 items-center justify-center rounded-xl border-4 border-[var(--dl-surface)] bg-[var(--dl-accent)] text-2xl font-semibold text-[var(--dl-accent-text)]">
          {getInitials(user?.name)}
        </div>

        <h2 className="mt-4 break-words text-xl font-semibold">
          {user?.name || "DevLens user"}
        </h2>

        <p className="mt-1 break-all text-sm text-[var(--dl-text-muted)]">
          {user?.email || "Email unavailable"}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-md border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] px-3 py-1.5 text-xs">
          <Code2
            size={14}
            className="text-[var(--dl-accent)]"
          />

          Developer workspace
        </div>

        <div className="mt-6 space-y-4 border-t border-[var(--dl-border)] pt-5">
          <div>
            <p className="text-xs text-[var(--dl-text-muted)]">
              Member since
            </p>

            <p className="mt-1 text-sm">
              {formatDate(user?.createdAt)}
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--dl-text-muted)]">
              Current session
            </p>

            <p className="mt-2 flex items-center gap-2 text-sm text-[var(--dl-success)]">
              <span className="h-2 w-2 rounded-full bg-[var(--dl-success)]" />

              Signed in
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--dl-text-muted)]">
              Account ID
            </p>

            <p className="dl-mono mt-1 break-all text-xs text-[var(--dl-text-secondary)]">
              {user?._id || user?.id || "Unavailable"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Personal Information Form
   ======================================== */

function PersonalInformation({ user, setUser }) {
  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  const hasChanges =
    name.trim() !== String(user?.name || "").trim();

  async function saveProfile(event) {
    event.preventDefault();

    if (saving || !hasChanges) return;

    setMessage("");
    setError("");

    const cleanName = name.trim();

    if (!cleanName) {
  setError("Please enter your name.");
  return;
}

if (cleanName.length > MAX_NAME_LENGTH) {
  setError("Your name must not exceed 80 characters.");
  return;
}
    setSaving(true);

    try {
      const result = await request("/users/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: cleanName,
        }),
      });

      if (!result?.user) {
        throw new Error("Invalid profile response.");
      }

      setUser(result.user);
      setName(result.user.name || cleanName);
      setMessage("Your profile has been updated successfully.");
    } catch (requestError) {
      setError(
        requestError.message || "Unable to update your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setName(user?.name || "");
    setMessage("");
    setError("");
  }

  return (
    <section className="dl-panel overflow-hidden">
      <SectionHeading
        icon={User}
        title="Personal information"
        description="Manage your name and account information."
      />

      <form onSubmit={saveProfile} className="space-y-5 p-5">

        {/* Full name */}

        <div>
          <label
            htmlFor="profile-name"
            className="mb-2 block text-sm font-medium"
          >
            Full name
          </label>

          <div className="relative">
            <User
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
            />

            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setMessage("");
                setError("");
              }}
              disabled={saving}
              autoComplete="name"
              required
              maxLength={MAX_NAME_LENGTH}
              placeholder="Enter your full name"
              className="field w-full pl-10"
            />
          </div>
        </div>

        {/* Email address */}

        <div>
          <label
            htmlFor="profile-email"
            className="mb-2 block text-sm font-medium"
          >
            Email address
          </label>

          <div className="relative">
            <Mail
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-text-muted)]"
            />

            <input
              id="profile-email"
              type="email"
              value={user?.email || ""}
              readOnly
              className="field w-full pl-10 text-[var(--dl-text-muted)]"
            />
          </div>

          <p className="mt-2 text-xs text-[var(--dl-text-muted)]">
            Email changes are not currently supported.
          </p>
        </div>

        <FeedbackMessage message={message} />

        <FeedbackMessage
          message={error}
          type="error"
        />

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--dl-border)] pt-5">
          <button
            type="button"
            disabled={saving || !hasChanges}
            onClick={resetForm}
            className="dl-button dl-button-secondary"
          >
            Discard changes
          </button>

          <button
            type="submit"
            disabled={saving || !hasChanges || !name.trim()}
            className="dl-button dl-button-primary"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}

            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </section>
  );
}

/* ========================================
   Reusable Password Input
   ======================================== */

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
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
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          required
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
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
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
  confirmation,
  currentPassword,
}) {
  const requirements = [
  {
    label: "At least 8 characters",
    valid: password.length >= MIN_PASSWORD_LENGTH,
  },
  {
    label: "Maximum 72 UTF-8 bytes",
    valid:
      Boolean(password) &&
      getPasswordBytes(password) <= MAX_PASSWORD_BYTES,
  },
  {
    label: "Different from your current password",
    valid:
      Boolean(password) &&
      password !== currentPassword,
  },
  {
    label: "Passwords match",
    valid:
      Boolean(password) &&
      password === confirmation,
  },
];

  return (
    <div className="rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-secondary)] p-4">
      <p className="mb-3 text-xs font-medium">
        Password requirements
      </p>

      <div className="space-y-2">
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
              <CheckCircle2 size={14} />
            ) : (
              <span className="h-3.5 w-3.5 rounded-full border border-current" />
            )}

            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ========================================
   Change Password Form
   ======================================== */


function ChangePassword({ onPasswordChanged, onSessionExpired }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const requestLock = useRef(false);

  const valid =
    Boolean(currentPassword) &&
    isValidPassword(newPassword) &&
    newPassword !== currentPassword &&
    newPassword === confirmation;

  async function changePassword(event) {
    event.preventDefault();

    if (requestLock.current || saving) return;

    setError("");

    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(
        "New password must contain at least 8 characters."
      );
      return;
    }

    if (getPasswordBytes(newPassword) > MAX_PASSWORD_BYTES) {
      setError(
        "New password must not exceed 72 UTF-8 bytes."
      );
      return;
    }

    if (newPassword === currentPassword) {
      setError("Choose a different password.");
      return;
    }

    if (newPassword !== confirmation) {
      setError("New passwords do not match.");
      return;
    }

    requestLock.current = true;
    setSaving(true);

    try {
      await request("/users/change-password", {
        method: "PUT",

        // Incorrect current passwords also return 401.
        // Do not log out automatically for every 401.
        handleUnauthorized: false,

        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");

      // Backend has revoked existing JWT sessions.
      onPasswordChanged();

    } catch (requestError) {
      if (
        [
          "SESSION_REVOKED",
          "TOKEN_EXPIRED",
          "INVALID_TOKEN",
        ].includes(requestError?.code)
      ) {
        onSessionExpired();
        return;
      }

      setError(
        requestError.message ||
          "Unable to change your password."
      );

    } finally {
      requestLock.current = false;
      setSaving(false);
    }
  }

  function clearForm() {
    if (requestLock.current) return;

    setCurrentPassword("");
    setNewPassword("");
    setConfirmation("");
    setError("");
  }

  return (
    <section className="dl-panel overflow-hidden">
      <SectionHeading
        icon={KeyRound}
        title="Change password"
        description="Update your password and secure your DevLens account."
      />

      <form
        onSubmit={changePassword}
        className="space-y-5 p-5"
      >
        {/* Session revocation notice */}

        <div
          className="flex items-start gap-3 rounded-lg border p-4"
          style={{
            backgroundColor: "var(--dl-surface-secondary)",
            borderColor: "var(--dl-border)",
          }}
        >
          <Shield
            size={19}
            className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
          />

          <div>
            <p className="text-sm font-medium">
              Session security
            </p>

            <p className="mt-1 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              Changing your password will invalidate your
              existing sessions on all devices. You will
              need to sign in again using your new password.
            </p>
          </div>
        </div>

        <PasswordInput
          id="current-password"
          label="Current password"
          value={currentPassword}
          onChange={(value) => {
            setCurrentPassword(value);
            setError("");
          }}
          autoComplete="current-password"
          disabled={saving}
        />

        <PasswordInput
          id="new-password"
          label="New password"
          value={newPassword}
          onChange={(value) => {
            setNewPassword(value);
            setError("");
          }}
          autoComplete="new-password"
          disabled={saving}
        />

        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          value={confirmation}
          onChange={(value) => {
            setConfirmation(value);
            setError("");
          }}
          autoComplete="new-password"
          disabled={saving}
        />

        <PasswordRequirements
          password={newPassword}
          confirmation={confirmation}
          currentPassword={currentPassword}
        />

        <div className="flex items-center justify-between text-xs text-[var(--dl-text-muted)]">
          <span>New password size</span>

          <span
            style={{
              color:
                getPasswordBytes(newPassword) >
                MAX_PASSWORD_BYTES
                  ? "var(--dl-error)"
                  : "var(--dl-text-muted)",
            }}
          >
            {getPasswordBytes(newPassword)} / 72 bytes
          </span>
        </div>

        <FeedbackMessage
          message={error}
          type="error"
        />

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--dl-border)] pt-5">
          <button
            type="button"
            onClick={clearForm}
            disabled={saving}
            className="dl-button dl-button-secondary"
          >
            Clear
          </button>

          <button
            type="submit"
            disabled={saving || !valid}
            className="dl-button dl-button-primary"
          >
            {saving ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <LockKeyhole size={16} />
            )}

            {saving
              ? "Updating password..."
              : "Update password"}
          </button>
        </div>
      </form>
    </section>
  );
}


/* ========================================
   Account Security Information
   ======================================== */

function SecurityInformation() {
  return (
    <section className="dl-panel overflow-hidden">
      <SectionHeading
        icon={Shield}
        title="Account security"
        description="Authentication and repository access information."
      />

      <div className="divide-y divide-[var(--dl-border)]">
        <div className="flex items-start gap-3 p-5">
          <LockKeyhole
            size={19}
            className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
          />

          <div>
            <h3 className="text-sm font-medium">
              Token-based authentication
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              DevLens uses JWT authentication to protect
              account and repository analysis endpoints.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-5">
          <Github
            size={19}
            className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
          />

          <div>
            <h3 className="text-sm font-medium">
              GitHub repository access
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              Repository access is managed by the backend
              configuration. Only submit repositories you
              are authorized to analyze.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-5">
          <Code2
            size={19}
            className="mt-0.5 shrink-0 text-[var(--dl-accent)]"
          />

          <div>
            <h3 className="text-sm font-medium">
              AI-assisted source analysis
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
              Selected repository source may be processed
              by the configured AI provider. Avoid submitting
              credentials or confidential source without
              appropriate authorization.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================
   Session Management
   ======================================== */

function SessionManagement({ onLogout }) {
  return (
    <section className="dl-panel overflow-hidden">
      <SectionHeading
        icon={LogOut}
        title="Session management"
        description="Manage your current DevLens session."
      />

      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h3 className="text-sm font-medium">
            Sign out
          </h3>

          <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-muted)]">
            Sign out of DevLens in this browser.
            Your saved repositories and reports will remain available.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="dl-button dl-button-danger"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </section>
  );
}

/* ========================================
   Main Profile Page
   ======================================== */

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    const confirmed = window.confirm(
      "Are you sure you want to sign out of DevLens?"
    );

    if (!confirmed) return;

    logout();
    navigate("/login", { replace: true });
  }

  function handlePasswordChanged() {
  logout();

  navigate("/login", {
    replace: true,
    state: {
      message:
        "Password updated successfully. Please sign in with your new password.",
      reason: "password-changed",
    },
  });
}

function handleSessionExpired() {
  logout();

  navigate("/login", {
    replace: true,
    state: {
      message:
        "Your session is no longer valid. Please sign in again.",
      reason: "session-expired",
    },
  });
}

  if (!user) {
    return null;
  }

  return (
    <Layout>
      <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 text-[var(--dl-text)] sm:px-6">

        {/* Page heading */}

        <header>
          <p className="dl-section-label">
            Account workspace
          </p>

          <div className="mt-2 flex items-center gap-3">
            <Settings
              size={25}
              className="text-[var(--dl-accent)]"
            />

            <h1 className="text-2xl font-semibold tracking-tight">
              Profile & Settings
            </h1>
          </div>

          <p className="mt-3 text-sm text-[var(--dl-text-muted)]">
            Manage your personal information, password
            and account session.
          </p>
        </header>

        {/* Settings layout */}

        <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">

          {/* Profile sidebar */}

          <aside className="space-y-5">
            <ProfileSummary user={user} />

            <SecurityInformation />
          </aside>

          {/* Main settings */}

          <main className="min-w-0 space-y-5">
            <PersonalInformation
              user={user}
              setUser={setUser}
            />

            <ChangePassword
  onPasswordChanged={handlePasswordChanged}
  onSessionExpired={handleSessionExpired}
/>

            <SessionManagement
              onLogout={handleLogout}
            />
          </main>

        </div>

        {/* Footer */}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--dl-border)] py-4 text-xs text-[var(--dl-text-muted)]">
          <span>
            DevLens — Account Management
          </span>

          <span>
            Code Intelligence & Engineering
          </span>
        </footer>

      </div>
    </Layout>
  );
}
