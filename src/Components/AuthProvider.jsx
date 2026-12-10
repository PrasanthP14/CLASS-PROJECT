import { useEffect, useMemo, useState } from "react";
import { AuthContext } from "./auth-context";
import API from "./api";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("token")));

  useEffect(() => {
    let active = true;
    const loadUser = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      try {
        const response = await API.get("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (active) setUser(response.data.data);
      } catch {
        localStorage.removeItem("token");
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    const handleAuthChange = () => loadUser();
    loadUser();
    window.addEventListener("auth-change", handleAuthChange);
    return () => {
      active = false;
      window.removeEventListener("auth-change", handleAuthChange);
    };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    setUser,
    logout: () => {
      localStorage.removeItem("token");
      setUser(null);
      window.dispatchEvent(new Event("auth-change"));
    }
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
