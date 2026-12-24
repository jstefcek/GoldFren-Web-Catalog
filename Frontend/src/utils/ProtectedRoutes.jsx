import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../services/authContext";
import { catalogApi, requestJson } from "../services/apiClient";
import { RequestError, RouteLoading } from "./RouteState";

const ProtectedRoute = ({ children, permission, verifySession = false }) => {
  const { userInfo, logoutState, refreshSession } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const [verification, setVerification] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const token = verifySession ? userInfo?.access_token : null;

  // Check the server session before loading the dashboard on a direct visit.
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    requestJson(catalogApi("auth/session/"), { token, signal: controller.signal })
      .then((user) => {
        if (controller.signal.aborted) return;
        refreshSession(token, user);
        setVerification({ token, attempt });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setVerification({ token, attempt, error });
      });
    return () => controller.abort();
  }, [token, attempt, refreshSession]);

  const returnTo = location.pathname + location.search + location.hash;
  if (!userInfo) {
    return <Navigate to="/login" state={logoutState || { returnTo }} replace />;
  }
  if (verifySession) {
    if (verification?.token !== token || verification.attempt !== attempt) return <RouteLoading />;
    if ([401, 403].includes(verification.error?.status)) {
      return <ExpiredSession returnTo={returnTo} />;
    }
    if (verification.error) {
      return <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => setAttempt((value) => value + 1)} />;
    }
  }
  if (permission && !userInfo[permission]) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return children;
};

function ExpiredSession({ returnTo }) {
  const { logout } = useAuth();
  const { t } = useTranslation();
  useEffect(() => {
    logout(t("login_screen.session_expired"), returnTo);
  }, [logout, returnTo, t]);
  return <RouteLoading />;
}

export default ProtectedRoute;
