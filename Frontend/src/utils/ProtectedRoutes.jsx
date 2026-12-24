import { Navigate } from "react-router-dom";
import { useAuth } from "../services/authContext";

const ProtectedRoute = ({ children, permission }) => {
  const { userInfo, initialized } = useAuth();

  // Restore the session before evaluating permissions on a direct visit.
  if (!initialized) return null;
  if (!userInfo) {
    return <Navigate to="/login" replace />;
  }
  if (permission && !userInfo[permission]) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
