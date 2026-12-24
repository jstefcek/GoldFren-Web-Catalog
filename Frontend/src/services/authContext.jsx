// AuthContext.js
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

const AuthContext = createContext();
const sessionKeys = ["user_logged_in", "access_token", "session_data", "token_expire"];

export function AuthProvider({ children }) {
  const [userInfo, setUserInfo] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const navigate = useNavigate();
  const logoutTimerRef = useRef(null);
  const { t } = useTranslation();

  const logout = (reason = "") => {
    clearTimeout(logoutTimerRef.current);
    sessionKeys.forEach((key) => sessionStorage.removeItem(key));
    setUserInfo(null);
    window.dispatchEvent(new Event("userLoginChange"));
    
    // Redirect user to login page
    navigate("/login", {
      replace: true,
      state: reason ? { message: reason } : undefined
      });
  };

  const loadUser = () => {
    clearTimeout(logoutTimerRef.current);
    const loggedIn = sessionStorage.getItem("user_logged_in") === "true";
    if (loggedIn) {
      const sessionDataRaw = sessionStorage.getItem("session_data");
      try {
        // Parse the session data and extract user information
        const sessionData = JSON.parse(sessionDataRaw);
        const delay = sessionData?.expire * 1000 - Date.now();
        if (!sessionData?.access || !sessionData.user?.isActive || !sessionData.user?.isInternal ||
            typeof sessionData.user.canViewUsers !== "boolean" ||
            !Number.isFinite(delay) || delay <= 0) {
          logout(t("login_screen.session_expired"));
          return;
        }
        const firstname = sessionData?.user?.first_name || "User";
        const surname = sessionData?.user?.last_name || "";
        const username = sessionData?.user?.username || "";

        // Set user information in the context
        setUserInfo({
          username: username,
          displayName: `${firstname.charAt(0)}. ${surname}`,
          fullName: `${firstname} ${surname}`,
          loggedIn: true,
          isAdmin: sessionData?.user?.isAdmin || false,
          isActive: sessionData?.user?.isActive || false,
          isInternal: sessionData?.user?.isInternal || false,
          canViewUsers: sessionData.user.canViewUsers === true,
          canAddUsers: sessionData.user.canAddUsers === true,
          canChangeUsers: sessionData.user.canChangeUsers === true,
          access_token: sessionData.access,
          raw: sessionData
        });

        // Check the actual token expiration when the session timer fires.
        logoutTimerRef.current = setTimeout(loadUser, Math.min(delay, 2 ** 31 - 1));

      } catch {
        logout(t("login_screen.session_expired"));
      }
    } else {
      setUserInfo(null);
    }
  };

  useEffect(() => {
    loadUser();
    setInitialized(true);

    window.addEventListener("userLoginChange", loadUser);

    return () => {
      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
      }
      window.removeEventListener("userLoginChange", loadUser);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ userInfo, initialized, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
