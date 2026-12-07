import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusError, setStatusError] = useState("");

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const { user: currentUser } = await apiRequest("/api/auth/me");
      setUser(currentUser);
      setStatusError("");
      return currentUser;
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setStatusError("");
        return null;
      }
      setStatusError("Unable to verify your sign-in with PropertyHub. Check that the API is available and try again.");
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession().catch(() => {});
  }, [refreshSession]);

  const login = useCallback(async (credentials, { admin = false } = {}) => {
    setStatusError("");
    try {
      const endpoint = admin ? "/api/auth/admin/login" : "/api/auth/login";
      const { user: signedInUser } = await apiRequest(endpoint, { method: "POST", body: credentials });
      setUser(signedInUser);
      return signedInUser;
    } catch (error) {
      if (error.status === undefined) {
        setStatusError("Unable to connect to PropertyHub. Check that the API is available and try again.");
      }
      throw error;
    }
  }, []);

  const register = useCallback(async (details) => {
    setStatusError("");
    try {
      const { user: registeredUser } = await apiRequest("/api/auth/register", { method: "POST", body: details });
      setUser(registeredUser);
      return registeredUser;
    } catch (error) {
      if (error.status === undefined) {
        setStatusError("Unable to connect to PropertyHub. Check that the API is available and try again.");
      }
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    setStatusError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      setUser(null);
    } catch (error) {
      setStatusError(error.status === undefined
        ? "Unable to sign out because the API could not be reached. Please try again."
        : error.message);
      throw error;
    }
  }, []);

  const updateCurrentUser = useCallback((updatedUser) => {
    setUser((currentUser) => currentUser?.id === updatedUser?.id ? updatedUser : currentUser);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, statusError, refreshSession, login, register, logout, updateCurrentUser }),
    [user, isLoading, statusError, refreshSession, login, register, logout, updateCurrentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider.");
  return context;
}

export function AuthStatusNotice() {
  const { statusError, refreshSession } = useAuth();
  if (!statusError) return null;

  return (
    <div className="auth-status-notice" role="alert">
      <span>{statusError}</span>
      <button type="button" onClick={() => refreshSession().catch(() => {})}>Try again</button>
    </div>
  );
}
