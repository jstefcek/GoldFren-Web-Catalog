// AuthContext.js
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { catalogApi, requestJson } from "./apiClient";
import { UnsavedChangesContext } from "../hooks/UseUnsavedChanges";
import { clearPrivateViewState } from "../utils/viewState";

const AuthContext = createContext();
const sessionKeys = ["user_logged_in", "access_token", "session_data", "token_expire"];

function readSession() {
  try {
    if (sessionStorage.getItem("user_logged_in") !== "true") return null;
    return JSON.parse(sessionStorage.getItem("session_data"));
  } catch {
    return null;
  }
}

function sessionUser(session) {
  const user = session?.user;
  if (!session?.access || !user?.isActive || !user?.isInternal || !Number.isFinite(session.expire) ||
      session.expire * 1000 <= Date.now()) return null;

  const firstname = user.first_name || "User";
  const surname = user.last_name || "";
  return {
    username: user.username || "",
    displayName: `${firstname.charAt(0)}. ${surname}`,
    fullName: `${firstname} ${surname}`,
    loggedIn: true,
    isAdmin: user.isAdmin || false,
    isActive: user.isActive,
    isInternal: user.isInternal,
    canViewUsers: user.canViewUsers === true,
    canAddUsers: user.canAddUsers === true,
    canChangeUsers: user.canChangeUsers === true,
    canViewAudit: user.canViewAudit === true,
    access_token: session.access,
    raw: session,
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [logoutState, setLogoutState] = useState(null);
  const userInfo = useMemo(() => sessionUser(session), [session]);
  const queryClient = useQueryClient();
  const sessionToken = useRef(userInfo?.access_token);
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { clear: clearUnsavedChanges, confirm: confirmDiscard } = useContext(UnsavedChangesContext);

  const logout = useCallback((reason = "", returnTo) => {
    const finish = () => {
      const state = { message: reason, returnTo };
      const token = readSession()?.access;
      if (!reason && token) {
        requestJson(catalogApi("auth/sign-out/"), { method: "POST", token, keepalive: true }).catch(() => {});
      }
      clearUnsavedChanges();
      clearPrivateViewState();
      queryClient.removeQueries({ queryKey: ["catalog", "private"] });
      sessionKeys.forEach((key) => sessionStorage.removeItem(key));
      setLogoutState(state);
      setSession(null);
      window.dispatchEvent(new Event("userLoginChange"));
      navigate("/login", { replace: true, state });
    };
    if (reason) finish();
    else confirmDiscard(finish);
  }, [clearUnsavedChanges, confirmDiscard, navigate, queryClient]);

  // Keep the dashboard and permission checks in sync with the server.
  const refreshSession = useCallback((token, user) => {
    const current = readSession();
    if (current?.access !== token) return;
    const updated = { ...current, user };
    sessionStorage.setItem("session_data", JSON.stringify(updated));
    setSession(updated);
  }, []);

  // Discard private results when a different session is restored.
  useEffect(() => {
    const token = userInfo?.access_token;
    if (sessionToken.current !== token) {
      queryClient.removeQueries({ queryKey: ["catalog", "private"] });
      sessionToken.current = token;
    }
  }, [queryClient, userInfo?.access_token]);

  useEffect(() => {
    const loadUser = () => {
      const current = readSession();
      if (current) setLogoutState(null);
      setSession(current);
    };
    window.addEventListener("userLoginChange", loadUser);
    return () => window.removeEventListener("userLoginChange", loadUser);
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    const expiresAt = session.expire * 1000;
    let timer;
    const schedule = () => {
      const remaining = expiresAt - Date.now();
      if (remaining > 0) {
        timer = setTimeout(schedule, Math.min(remaining, 2 ** 31 - 1));
      } else {
        const path = location.pathname + location.search + location.hash;
        logout(t("login_screen.session_expired"), /^\/admin(?:[/?#]|$)/.test(path) ? path : undefined);
      }
    };
    schedule();
    return () => clearTimeout(timer);
  }, [session, userInfo, location, logout, t]);

  return (
    <AuthContext.Provider value={{ userInfo, logout, logoutState, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
