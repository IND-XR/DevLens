import { useEffect, useState } from "react";

import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  LayoutDashboard,
  ScanSearch,
  FolderGit2,
  UserRound,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  PanelLeft,
  GitBranch,
  CircleHelp,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import Logo from "./branding/Logo";

/* ========================================
   Navigation Configuration
   ======================================== */

const navigation = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Analyze Repository",
    path: "/analyze",
    icon: ScanSearch,
  },
  {
    label: "Repositories",
    path: "/repositories",
    icon: FolderGit2,
  },
];

const settingsNavigation = [
  {
    label: "My Profile",
    path: "/profile",
    icon: UserRound,
  },
];

/* ========================================
   Sidebar Navigation Item
   ======================================== */

function SidebarItem({
  item,
  collapsed,
  onClick,
}) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      className={({ isActive }) =>
        [
          "flex items-center gap-3",
          "min-h-[42px] rounded-md",
          "text-[13px] font-medium",
          "transition-colors duration-150",
          collapsed
            ? "justify-center px-2"
            : "px-3",
          isActive
            ? "bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]"
            : "text-[var(--dl-text-secondary)] hover:bg-[var(--dl-surface-hover)] hover:text-[var(--dl-text)]",
        ].join(" ")
      }
    >
      <Icon
        size={18}
        strokeWidth={1.8}
        className="shrink-0"
      />

      {!collapsed && (
        <span className="truncate">
          {item.label}
        </span>
      )}
    </NavLink>
  );
}

/* ========================================
   User Avatar
   ======================================== */

function UserAvatar({ user }) {
  const name =
    user?.name ||
    user?.username ||
    user?.email ||
    "User";

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div
      className="
        flex h-9 w-9 shrink-0
        items-center justify-center
        rounded-md
        border border-[var(--dl-border)]
        bg-[var(--dl-accent-soft)]
        text-xs font-semibold
        text-[var(--dl-accent)]
      "
      aria-hidden="true"
    >
      {initials || "U"}
    </div>
  );
}

/* ========================================
   Public Navigation
   ======================================== */

function PublicNavigation({ user }) {
  const [menuOpen, setMenuOpen] =
    useState(false);

  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <header
      className="
        sticky top-0 z-40
        border-b border-[var(--dl-border)]
        bg-[var(--dl-bg)]
      "
    >
      <div
        className="
          mx-auto flex h-16
          max-w-[1440px]
          items-center justify-between
          px-5 md:px-8
        "
      >
        <Link
          to="/"
          aria-label="DevLens home"
        >
          <Logo size="md" />
        </Link>

        <nav
          aria-label="Main navigation"
          className="
            hidden items-center gap-8
            md:flex
          "
        >
          <Link
            to="/"
            className="
              text-sm
              text-[var(--dl-text-secondary)]
              hover:text-[var(--dl-text)]
            "
          >
            Home
          </Link>

          <Link
            to="/#features"
            className="
              text-sm
              text-[var(--dl-text-secondary)]
              hover:text-[var(--dl-text)]
            "
          >
            Features
          </Link>

          <Link
            to="/#how-it-works"
            className="
              text-sm
              text-[var(--dl-text-secondary)]
              hover:text-[var(--dl-text)]
            "
          >
            How it works
          </Link>
        </nav>

        <div
          className="
            hidden items-center gap-3
            md:flex
          "
        >
          {user ? (
            <Link
              to="/dashboard"
              className="
                dl-button
                dl-button-primary
              "
            >
              Open workspace
              <ChevronRight size={16} />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="
                  dl-button
                  dl-button-ghost
                "
              >
                Log in
              </Link>

              <Link
                to="/register"
                className="
                  dl-button
                  dl-button-primary
                "
              >
                Get started
                <ChevronRight size={16} />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={
            menuOpen
              ? "Close navigation"
              : "Open navigation"
          }
          aria-expanded={menuOpen}
          onClick={() =>
            setMenuOpen((previous) => !previous)
          }
          className="dl-icon-button md:hidden"
        >
          {menuOpen ? (
            <X size={22} />
          ) : (
            <Menu size={22} />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="
            space-y-2
            border-t border-[var(--dl-border)]
            bg-[var(--dl-bg)]
            p-4 md:hidden
          "
        >
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="dl-button dl-button-ghost w-full"
          >
            Home
          </Link>

          <Link
            to="/#features"
            onClick={() => setMenuOpen(false)}
            className="dl-button dl-button-ghost w-full"
          >
            Features
          </Link>

          <Link
            to="/#how-it-works"
            onClick={() => setMenuOpen(false)}
            className="dl-button dl-button-ghost w-full"
          >
            How it works
          </Link>

          {user ? (
            <Link
              to="/dashboard"
              className="dl-button dl-button-primary w-full"
            >
              Open workspace
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="dl-button dl-button-secondary w-full"
              >
                Log in
              </Link>

              <Link
                to="/register"
                className="dl-button dl-button-primary w-full"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

/* ========================================
   Workspace Sidebar
   ======================================== */

function WorkspaceSidebar({
  user,
  collapsed,
  mobileOpen,
  onCollapse,
  onClose,
  onLogout,
}) {
  const displayName =
    user?.name ||
    user?.username ||
    "Developer";

  const compact = collapsed && !mobileOpen;

  return (
    <aside
      id="workspace-sidebar"
      aria-label="Workspace sidebar"
      className={`
        fixed inset-y-0 left-0 z-50
        flex flex-col
        border-r border-[var(--dl-border)]
        bg-[var(--dl-surface-secondary)]
        transition-[width,transform]
        duration-200
        lg:sticky lg:top-0 lg:h-screen
        lg:shrink-0 lg:translate-x-0
        ${
          mobileOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }
        ${
          collapsed
            ? "w-[250px] lg:w-[72px]"
            : "w-[250px]"
        }
      `}
    >
      {/* Brand */}

      <div
        className={`
          flex h-16 shrink-0
          items-center
          border-b border-[var(--dl-border)]
          ${
            compact
              ? "justify-center px-2"
              : "justify-between px-4"
          }
        `}
      >
        <Link
          to="/"
          onClick={onClose}
          aria-label="DevLens home"
        >
          <Logo
            size={compact ? "sm" : "md"}
            iconOnly={compact}
          />
        </Link>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="dl-icon-button lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      {/* Workspace Information */}

      <div className="px-3 pt-5">
        <div
          className={`
            flex items-center gap-3
            rounded-md
            border border-[var(--dl-border)]
            bg-[var(--dl-surface)]
            ${
              compact
                ? "justify-center p-2"
                : "p-3"
            }
          `}
        >
          <div
            className="
              flex h-8 w-8 shrink-0
              items-center justify-center
              rounded-md
              bg-[var(--dl-accent-soft)]
              text-[var(--dl-accent)]
            "
          >
            <GitBranch size={17} />
          </div>

          {!compact && (
            <div className="min-w-0">
              <p
                className="
                  truncate text-xs
                  font-semibold
                  text-[var(--dl-text)]
                "
              >
                Personal Workspace
              </p>

              <p
                className="
                  text-[11px]
                  text-[var(--dl-text-muted)]
                "
              >
                Repository intelligence
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main Navigation */}

      <nav
        aria-label="Workspace navigation"
        className="
          flex-1 overflow-y-auto
          px-3 py-6
        "
      >
        {!compact && (
          <p
            className="
              dl-section-label
              mb-3 px-3
            "
          >
            Workspace
          </p>
        )}

        <div className="space-y-1">
          {navigation.map((item) => (
            <SidebarItem
              key={item.path}
              item={item}
              collapsed={compact}
              onClick={onClose}
            />
          ))}
        </div>

        <div
          className="
            my-6
            border-t border-[var(--dl-border)]
          "
        />

        {!compact && (
          <p
            className="
              dl-section-label
              mb-3 px-3
            "
          >
            Account
          </p>
        )}

        <div className="space-y-1">
          {settingsNavigation.map((item) => (
            <SidebarItem
              key={item.path}
              item={item}
              collapsed={compact}
              onClick={onClose}
            />
          ))}
        </div>
      </nav>

      {/* Collapse Control */}

      <div className="hidden px-3 pb-3 lg:block">
        <button
          type="button"
          onClick={onCollapse}
          aria-label={
            collapsed
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          aria-expanded={!collapsed}
          className={`
            flex w-full items-center gap-3
            rounded-md p-2
            text-xs
            text-[var(--dl-text-muted)]
            hover:bg-[var(--dl-surface-hover)]
            hover:text-[var(--dl-text)]
            ${
              collapsed
                ? "justify-center"
                : "px-3"
            }
          `}
        >
          {collapsed ? (
            <ChevronRight size={18} />
          ) : (
            <>
              <ChevronLeft size={18} />
              Collapse sidebar
            </>
          )}
        </button>
      </div>

      {/* Account Section */}

      <div
        className="
          border-t border-[var(--dl-border)]
          p-3
        "
      >
        <Link
          to="/profile"
          onClick={onClose}
          aria-label="Open my profile"
          className={`
            flex items-center gap-3
            rounded-md p-2
            hover:bg-[var(--dl-surface-hover)]
            ${
              compact
                ? "justify-center"
                : ""
            }
          `}
        >
          <UserAvatar user={user} />

          {!compact && (
            <div className="min-w-0 flex-1">
              <p
                className="
                  truncate text-sm
                  font-medium
                  text-[var(--dl-text)]
                "
              >
                {displayName}
              </p>

              <p
                className="
                  truncate text-[11px]
                  text-[var(--dl-text-muted)]
                "
              >
                {user?.email || "My account"}
              </p>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className={`
            mt-2 flex w-full
            items-center gap-3
            rounded-md p-2
            text-xs
            text-[var(--dl-text-secondary)]
            hover:bg-[var(--dl-error-bg)]
            hover:text-[var(--dl-error)]
            ${
              compact
                ? "justify-center"
                : "px-3"
            }
          `}
        >
          <LogOut size={17} />

          {!compact && <span>Log out</span>}
        </button>
      </div>
    </aside>
  );
}

/* ========================================
   Current Page Title
   ======================================== */

function getPageTitle(pathname) {
  if (pathname.startsWith("/analysis/")) {
    return "Repository Analysis";
  }

  const titles = {
    "/dashboard": "Dashboard",
    "/analyze": "Analyze Repository",
    "/repositories": "Repositories",
    "/profile": "My Profile",
  };

  return titles[pathname] || "Workspace";
}

/* ========================================
   Workspace Header
   ======================================== */

function WorkspaceHeader({
  user,
  onMenuOpen,
  onLogout,
}) {
  const location = useLocation();

  const [profileOpen, setProfileOpen] =
    useState(false);

  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  return (
    <header
      className="
        sticky top-0 z-30
        flex h-16 shrink-0
        items-center justify-between
        gap-3
        border-b border-[var(--dl-border)]
        bg-[var(--dl-bg)]
        px-4 md:px-6
      "
    >
      {/* Page Breadcrumb */}

      <div
        className="
          flex min-w-0
          items-center gap-3
        "
      >
        <button
          type="button"
          onClick={onMenuOpen}
          aria-label="Open workspace sidebar"
          aria-controls="workspace-sidebar"
          className="dl-icon-button lg:hidden"
        >
          <PanelLeft size={20} />
        </button>

        <span
          className="
            hidden text-xs
            text-[var(--dl-text-muted)]
            sm:inline
          "
        >
          Workspace
        </span>

        <ChevronRight
          size={14}
          className="
            hidden shrink-0
            text-[var(--dl-text-muted)]
            sm:block
          "
        />

        <h1
          className="
            truncate text-sm
            font-medium
            text-[var(--dl-text)]
          "
        >
          {getPageTitle(location.pathname)}
        </h1>
      </div>

      {/* Header Actions */}

      <div
        className="
          flex shrink-0
          items-center gap-2
          md:gap-4
        "
      >
        <Link
          to="/analyze"
          className="
            dl-button dl-button-primary
            hidden sm:inline-flex
          "
        >
          <ScanSearch size={16} />
          New analysis
        </Link>

        <Link
          to="/analyze"
          aria-label="New analysis"
          title="New analysis"
          className="dl-icon-button sm:hidden"
        >
          <ScanSearch size={20} />
        </Link>

        <Link
          to="/#how-it-works"
          aria-label="How DevLens works"
          title="How DevLens works"
          className="dl-icon-button hidden md:flex"
        >
          <CircleHelp size={19} />
        </Link>

        <div
          className="
            hidden h-7 w-px
            bg-[var(--dl-border)]
            sm:block
          "
        />

        {/* Profile Dropdown */}

        <div className="relative">
          <button
            type="button"
            aria-label="Account options"
            aria-expanded={profileOpen}
            aria-controls="account-dropdown"
            onClick={() =>
              setProfileOpen(
                (previous) => !previous
              )
            }
            className="
              flex items-center gap-2
              rounded-md p-1
              hover:bg-[var(--dl-surface-hover)]
            "
          >
            <UserAvatar user={user} />

            <ChevronDown
              size={14}
              className="
                hidden
                text-[var(--dl-text-muted)]
                sm:block
              "
            />
          </button>

          {profileOpen && (
            <>
              <button
                type="button"
                aria-label="Close account options"
                onClick={() =>
                  setProfileOpen(false)
                }
                className="
                  fixed inset-0 z-40
                  cursor-default
                "
              />

              <div
                id="account-dropdown"
                className="
                  absolute right-0 top-full
                  z-50 mt-3 w-60
                  rounded-lg
                  border border-[var(--dl-border)]
                  bg-[var(--dl-surface)]
                  shadow-xl
                "
              >
                <div
                  className="
                    border-b
                    border-[var(--dl-border)]
                    p-4
                  "
                >
                  <p
                    className="
                      truncate text-sm
                      font-semibold
                      text-[var(--dl-text)]
                    "
                  >
                    {user?.name ||
                      user?.username ||
                      "Developer"}
                  </p>

                  <p
                    className="
                      mt-1 truncate text-xs
                      text-[var(--dl-text-muted)]
                    "
                  >
                    {user?.email || "My account"}
                  </p>
                </div>

                <div className="space-y-1 p-2">
                  <Link
                    to="/profile"
                    onClick={() =>
                      setProfileOpen(false)
                    }
                    className="
                      flex items-center gap-3
                      rounded-md px-3 py-2
                      text-sm
                      text-[var(--dl-text-secondary)]
                      hover:bg-[var(--dl-surface-hover)]
                    "
                  >
                    <UserRound size={16} />
                    My Profile
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="
                      flex w-full
                      items-center gap-3
                      rounded-md px-3 py-2
                      text-left text-sm
                      text-[var(--dl-error)]
                      hover:bg-[var(--dl-error-bg)]
                    "
                  >
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ========================================
   Main Application Layout
   ======================================== */

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] =
    useState(() => {
      try {
        return (
          localStorage.getItem(
            "devlens_sidebar_collapsed"
          ) === "true"
        );
      } catch {
        return false;
      }
    });

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const publicRoutes = [
    "/",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ];

  const isPublicPage = publicRoutes.includes(
    location.pathname
  );

  const isWorkspace = Boolean(
    user && !isPublicPage
  );

  /* Save Sidebar Preference */

  useEffect(() => {
    try {
      localStorage.setItem(
        "devlens_sidebar_collapsed",
        String(collapsed)
      );
    } catch {
      // Continue if storage is unavailable.
    }
  }, [collapsed]);

  /* Close Mobile Menu on Navigation */

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  /* Scroll to Landing Page Sections */

  useEffect(() => {
    if (!location.hash) return;

    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(
        location.hash.slice(1)
      );

      if (section) {
        section.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  /* Close Mobile Sidebar with Escape */

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  /* Logout Handler */

  function handleLogout() {
    logout();

    setMobileOpen(false);

    navigate("/login", {
      replace: true,
    });
  }

  /* ======================================
     Public Website Layout
     ====================================== */

  if (!isWorkspace) {
    return (
      <div
        className="
          min-h-screen
          bg-[var(--dl-bg)]
          text-[var(--dl-text)]
        "
      >
        <PublicNavigation user={user} />

        <main className="min-w-0">
          {children}
        </main>
      </div>
    );
  }

  /* ======================================
     Authenticated Workspace Layout
     ====================================== */

  return (
    <div
      className="
        flex min-h-screen
        bg-[var(--dl-bg)]
        text-[var(--dl-text)]
      "
    >
      {/* Mobile Sidebar Overlay */}

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close workspace sidebar"
          onClick={() => setMobileOpen(false)}
          className="
            fixed inset-0 z-40
            bg-black/60 lg:hidden
          "
        />
      )}

      {/* Workspace Sidebar */}

      <WorkspaceSidebar
        user={user}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCollapse={() =>
          setCollapsed(
            (previous) => !previous
          )
        }
        onClose={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Workspace */}

      <div
        className="
          flex min-h-screen min-w-0
          flex-1 flex-col
        "
      >
        <WorkspaceHeader
          user={user}
          onMenuOpen={() => setMobileOpen(true)}
          onLogout={handleLogout}
        />

        <main
          className="
            min-w-0 flex-1
          "
        >
          {children}
        </main>

        {/* Workspace Footer */}

        <footer
          className="
            flex flex-wrap
            items-center justify-between
            gap-2
            border-t border-[var(--dl-border)]
            px-4 py-3 md:px-6
          "
        >
          <span
            className="
              text-[11px]
              text-[var(--dl-text-muted)]
            "
          >
            DevLens — Repository Intelligence
          </span>

          <span
            className="
              text-[11px]
              text-[var(--dl-text-muted)]
            "
          >
            Developer Workspace
          </span>
        </footer>
      </div>
    </div>
  );
}