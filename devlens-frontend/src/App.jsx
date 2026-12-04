
import { lazy, Suspense } from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  Outlet,
  Link,
  useLocation,
} from "react-router-dom";

import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  FileQuestion,
  Loader2,
} from "lucide-react";

import {
  AuthProvider,
  useAuth,
} from "./context/AuthContext";

import Layout from "./components/Layout";
import Logo from "./components/branding/Logo";

/* ========================================
   Lazy Loaded Pages
   ======================================== */

const LandingPage = lazy(
  () => import("./pages/LandingPage")
);

const AuthPage = lazy(
  () => import("./pages/AuthPage")
);

const DashboardPage = lazy(
  () => import("./pages/DashboardPage")
);

const AnalyzePage = lazy(
  () => import("./pages/AnalyzePage")
);

const AnalysisPage = lazy(
  () => import("./pages/AnalysisPage")
);

const RepositoriesPage = lazy(
  () => import("./pages/RepositoriesPage")
);

const ProfilePage = lazy(
  () => import("./pages/ProfilePage")
);

const ForgotPasswordPage = lazy(
  () => import("./pages/ForgotPasswordPage")
);

const ResetPasswordPage = lazy(
  () => import("./pages/ResetPasswordPage")
);

/* ========================================
   Application Loading Screen
   ======================================== */

function LoadingScreen({
  message = "Loading workspace...",
}) {
  return (
    <div
      className="
        flex min-h-screen items-center
        justify-center bg-[var(--dl-bg)]
        px-6 text-[var(--dl-text)]
      "
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-6">
        <Logo size="lg" />

        <Loader2
          size={26}
          className="
            animate-spin
            text-[var(--dl-accent)]
          "
          aria-hidden="true"
        />

        <div className="space-y-2 text-center">
          <p className="text-sm font-medium">
            {message}
          </p>

          <p className="text-xs text-[var(--dl-text-muted)]">
            Preparing your DevLens environment
          </p>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Session Connection Error
   ======================================== */

function SessionErrorScreen({
  message,
  onRetry,
  onLogout,
}) {
  return (
    <div
      className="
        flex min-h-screen items-center
        justify-center bg-[var(--dl-bg)]
        px-6 text-[var(--dl-text)]
      "
    >
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="dl-panel p-8">
          <div
            className="
              mb-5 flex h-12 w-12
              items-center justify-center
              rounded-lg
              bg-[var(--dl-warning-bg)]
              text-[var(--dl-warning)]
            "
          >
            <AlertCircle size={24} />
          </div>

          <h1 className="text-xl font-semibold">
            Unable to restore your session
          </h1>

          <p
            className="
              mt-3 text-sm leading-relaxed
              text-[var(--dl-text-secondary)]
            "
          >
            {message ||
              "Check your connection and make sure the DevLens backend is running."}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="dl-button dl-button-primary"
            >
              <RefreshCw size={16} />
              Try again
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="dl-button dl-button-secondary"
            >
              Sign in again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================
   Protected Workspace Routes
   ======================================== */

function ProtectedWorkspace() {
  const location = useLocation();

  const {
    user,
    isLoading,
    authError,
    sessionExpired,
    restoreSession,
    logout,
  } = useAuth();

  if (isLoading) {
    return (
      <LoadingScreen
        message="Restoring your session..."
      />
    );
  }

  if (!user && authError && !sessionExpired) {
    return (
      <SessionErrorScreen
        message={authError}
        onRetry={restoreSession}
        onLogout={logout}
      />
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          sessionExpired,
        }}
      />
    );
  }

  return <Outlet />;
}

/* ========================================
   Guest Routes

   Prevent authenticated users from
   opening login and registration pages.
   ======================================== */

function GuestRoute({ children }) {
  const {
    user,
    isLoading,
  } = useAuth();

  if (isLoading) {
    return (
      <LoadingScreen
        message="Checking your session..."
      />
    );
  }

  if (user) {
    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );
  }

  return children;
}

/* ========================================
   Page Not Found
   ======================================== */

function NotFoundPage() {
  const { user } = useAuth();

  return (
    <div
      className="
        flex min-h-screen flex-col
        bg-[var(--dl-bg)]
        text-[var(--dl-text)]
      "
    >
      <header
        className="
          border-b border-[var(--dl-border)]
          px-6 py-5
        "
      >
        <Link to="/">
          <Logo size="md" />
        </Link>
      </header>

      <main
        className="
          flex flex-1 items-center
          justify-center px-6 py-16
        "
      >
        <div className="max-w-lg text-center">
          <div
            className="
              mx-auto mb-6 flex h-20 w-20
              items-center justify-center
              rounded-xl
              border border-[var(--dl-border)]
              bg-[var(--dl-surface)]
              text-[var(--dl-accent)]
            "
          >
            <FileQuestion size={36} />
          </div>

          <p
            className="
              dl-mono mb-3 text-sm
              text-[var(--dl-accent)]
            "
          >
            ERROR 404
          </p>

          <h1
            className="
              text-3xl font-semibold
              tracking-tight sm:text-4xl
            "
          >
            Page not found
          </h1>

          <p
            className="
              mt-4 text-sm leading-relaxed
              text-[var(--dl-text-secondary)]
            "
          >
            The page you are looking for does not
            exist, has been moved, or is no longer
            available.
          </p>

          <div
            className="
              mt-8 flex flex-wrap
              justify-center gap-3
            "
          >
            <Link
              to="/"
              className="dl-button dl-button-secondary"
            >
              <ArrowLeft size={16} />
              Back to home
            </Link>

            {user && (
              <Link
                to="/dashboard"
                className="dl-button dl-button-primary"
              >
                Open dashboard
                <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </div>
      </main>

      <footer
        className="
          border-t border-[var(--dl-border)]
          px-6 py-5 text-center text-xs
          text-[var(--dl-text-muted)]
        "
      >
        DevLens — Code Intelligence & Engineering
      </footer>
    </div>
  );
}

/* ========================================
   Application Routes
   ======================================== */

function AppRoutes() {
  return (
    <Suspense
      fallback={
        <LoadingScreen message="Loading page..." />
      }
    >
      <Routes>

        {/* Public landing page */}

        <Route
          path="/"
          element={
            <Layout>
              <LandingPage />
            </Layout>
          }
        />

        {/* Authentication pages */}

        <Route
          path="/login"
          element={
            <GuestRoute>
              <AuthPage />
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <AuthPage register />
            </GuestRoute>
          }
        />

        {/* Password recovery */}

        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />

        <Route
          path="/reset-password"
          element={<ResetPasswordPage />}
        />

        {/* Protected workspace */}

        <Route element={<ProtectedWorkspace />}>

          <Route
            path="/dashboard"
            element={<DashboardPage />}
          />

          <Route
            path="/analyze"
            element={<AnalyzePage />}
          />

          <Route
            path="/analysis/:id"
            element={<AnalysisPage />}
          />

          <Route
            path="/repositories"
            element={<RepositoriesPage />}
          />

          <Route
            path="/profile"
            element={<ProfilePage />}
          />

        </Route>

        {/* Unknown routes */}

        <Route
          path="*"
          element={<NotFoundPage />}
        />

      </Routes>
    </Suspense>
  );
}

/* ========================================
   Root Application
   ======================================== */


export default function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
