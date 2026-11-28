import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { request } from "../services/api";

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!localStorage.getItem("devlens_token")) {
      return;
    }

    request("/auth/me")
      .then((result) => setUser(result.user))
      .catch(() => localStorage.removeItem("devlens_token"));
  }, []);

  function logout() {
    localStorage.removeItem("devlens_token");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
