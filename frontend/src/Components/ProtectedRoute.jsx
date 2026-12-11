import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

function ProtectedRoute({ requiredRole }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="grid min-h-screen place-items-center text-slate-500">Checking account access...</main>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={user.role === "admin" ? "/dashboard" : "/dashboard"} replace />;
  }
  return <Outlet />;
}

export default ProtectedRoute;
