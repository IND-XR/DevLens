
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";

import {
  authAPI,
  getToken,
  setToken,
  clearToken,
  onSessionExpired,
  isRequestCancelled,
} from "../services/api";

/* ========================================
   Authentication Context
   ======================================== */

const AuthContext = createContext(null);

/* ========================================
   Authentication Hook
   ======================================== */

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}

/* ========================================
   Authentication Provider
   ======================================== */

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const [isLoading, setIsLoading] = useState(true);

  const [authError, setAuthError] = useState(null);

  const [sessionExpired, setSessionExpired] =
    useState(false);

  const activeRequest = useRef(null);

  /* ========================================
     Cancel Previous Session Request
     ======================================== */

  const cancelActiveRequest = useCallback(() => {
    if (activeRequest.current) {
      activeRequest.current.abort();

      activeRequest.current = null;
    }
  }, []);

  /* ========================================
     Logout
     ======================================== */

  const logout = useCallback(() => {
    cancelActiveRequest();

    clearToken();

    setUser(null);

    setAuthError(null);

    setSessionExpired(false);

    setIsLoading(false);
  }, [cancelActiveRequest]);

  /* ========================================
     Restore User Session
     ======================================== */

  const restoreSession = useCallback(async () => {
    cancelActiveRequest();

    const token = getToken();

    if (!token) {
      setUser(null);

      setIsLoading(false);

      return null;
    }

    const controller = new AbortController();

    activeRequest.current = controller;

    setIsLoading(true);

    setAuthError(null);

    try {
      const result = await authAPI.me({
        signal: controller.signal,
      });

      if (
        controller.signal.aborted ||
        getToken() !== token
      ) {
        return null;
      }

      if (!result?.user) {
        throw new Error(
          "Invalid user session response"
        );
      }

      setUser(result.user);

      setSessionExpired(false);

      return result.user;
    } catch (error) {
      if (
        isRequestCancelled(error) ||
        controller.signal.aborted
      ) {
        return null;
      }

      // Ignore responses from an older session.
      if (getToken() !== token) {
        return null;
      }

      if (
        error.status === 401 ||
        error.status === 403
      ) {
        clearToken();

        setUser(null);

        setSessionExpired(true);
      } else {
        // A network failure does not necessarily
        // mean that the JWT token is invalid.

        setAuthError(
          error.message ||
          "Unable to restore your session"
        );
      }

      return null;
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;

        setIsLoading(false);
      }
    }
  }, [cancelActiveRequest]);

  /* ========================================
     Save Authenticated Session
     ======================================== */

  const saveSession = useCallback(
    (result) => {
      if (
  typeof result?.token !== "string" ||
  !result.token.trim() ||
  !result?.user ||
  typeof result.user !== "object" ||
  Array.isArray(result.user)
) {
  throw new Error(
    "Invalid authentication response"
  );
}

      cancelActiveRequest();

      setToken(result.token);

      setUser(result.user);

      setAuthError(null);

      setSessionExpired(false);

      setIsLoading(false);

      return result.user;
    },
    [cancelActiveRequest]
  );

  /* ========================================
     Login
     ======================================== */

  const login = useCallback(
    async (credentials) => {
      setAuthError(null);

      try {
        const result = await authAPI.login({
          email: credentials.email.trim().toLowerCase(),
          password: credentials.password,
        });

        return saveSession(result);
      } catch (error) {
        setAuthError(
          error.message || "Login failed"
        );

        throw error;
      }
    },
    [saveSession]
  );

  /* ========================================
     Register
     ======================================== */

  const register = useCallback(
    async (userData) => {
      setAuthError(null);

      try {
        const result = await authAPI.register({
          name: userData.name.trim(),
          email: userData.email.trim().toLowerCase(),
          password: userData.password,
        });

        return saveSession(result);
      } catch (error) {
        setAuthError(
          error.message || "Registration failed"
        );

        throw error;
      }
    },
    [saveSession]
  );

  /* ========================================
     Update Local User Profile
     ======================================== */

  const updateUser = useCallback((updates) => {
    if (!updates || typeof updates !== "object") {
      return;
    }

    setUser((currentUser) => {
      if (!currentUser) {
        return null;
      }

      return {
        ...currentUser,
        ...updates,
      };
    });
  }, []);

  /* ========================================
     Clear Authentication Error
     ======================================== */

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  /* ========================================
     Dismiss Session Expired Message
     ======================================== */

  const dismissSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  /* ========================================
     Authentication Lifecycle
     ======================================== */

  useEffect(() => {
    // Listen for expired JWT responses
    // from the centralized API service.

    const unsubscribe = onSessionExpired(() => {
      cancelActiveRequest();

      clearToken();

      setUser(null);

      setIsLoading(false);

      setSessionExpired(true);

      setAuthError(
        "Your session has expired. Please sign in again."
      );
    });

    /* ========================================
       Cross-Tab Authentication Synchronization
       ======================================== */

    function handleStorageChange(event) {
      if (
        event.key !== "devlens_token" &&
        event.key !== null
      ) {
        return;
      }

      if (!getToken()) {
        logout();

        return;
      }

      setUser(null);

      restoreSession();
    }

    window.addEventListener(
      "storage",
      handleStorageChange
    );

    // Restore existing session on page load.
    restoreSession();

    return () => {
      unsubscribe();

      cancelActiveRequest();

      window.removeEventListener(
        "storage",
        handleStorageChange
      );
    };
  }, [
    restoreSession,
    logout,
    cancelActiveRequest,
  ]);

  /* ========================================
     Authentication Context Value
     ======================================== */

  const contextValue = useMemo(
    () => ({
      // Existing properties
      user,
      setUser,
      logout,
      isLoading,

      // Authentication state
      isAuthenticated: Boolean(user),
      authError,
      sessionExpired,

      // Authentication operations
      login,
      register,
      saveSession,

      // Profile operations
      updateUser,
      refreshUser: restoreSession,

      // Session operations
      restoreSession,
      clearAuthError,
      dismissSessionExpired,
    }),
    [
      user,
      logout,
      isLoading,
      authError,
      sessionExpired,
      login,
      register,
      saveSession,
      updateUser,
      restoreSession,
      clearAuthError,
      dismissSessionExpired,
    ]
  );

  /* ========================================
     Context Provider
     ======================================== */

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
