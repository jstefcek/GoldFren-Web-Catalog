import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";
import HeaderDashboard from "../layouts/HeaderDashboard";
import ProtectedRoute from "../utils/ProtectedRoutes";
import { RouteErrorBoundary, RouteLoading } from "../utils/RouteState";
import NotFound from "../pages/NotFoundPage";
import "./languages/setup";

// Load dashboard pages on demand.
const MainDashboard = lazy(() => import("../pages/AdminDashboard/MainDashboard"));
const Account = lazy(() => import("../pages/AdminDashboard/Account"));
const Users_Detail = lazy(() => import("../pages/AdminDashboard/Users_Detail"));
const AuditLog = lazy(() => import("../pages/AdminDashboard/AuditLog"));
const AuditRecord = lazy(() => import("../pages/AdminDashboard/AuditRecord"));
const Vehicle_Detail = lazy(() => import("../pages/AdminDashboard/Vehicle_Detail"));
const Sortiment_Detail = lazy(() => import("../pages/AdminDashboard/Sortiment_Detail"));
const VyrobceSortimentPage = lazy(() => import("../pages/AdminDashboard/Vyrobce_Sortiment"));
const Vyrobce = lazy(() => import("../pages/AdminDashboard/Vyrobce"));
const ImportData_Page = lazy(() => import("../pages/AdminDashboard/ImportData_Page"));
const WebStats_Page = lazy(() => import("../pages/AdminDashboard/WebStats_Page"));
const VehicleStats_Page = lazy(() => import("../pages/AdminDashboard/VehicleStats_Page"));
const SortimentStats_Page = lazy(() => import("../pages/AdminDashboard/SortimentStats_Page"));

export default function AdminRoutes() {
  const { t } = useTranslation();

  return (
    <HeaderDashboard>
      <RouteErrorBoundary message={t("error.loading_failed")} retryLabel={t("error.retry")}>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route index element={<Navigate to="dashboard" replace />} />
            {/* Main Dashboard and users page */}
            <Route path="dashboard" element={<MainDashboard />} />
            <Route path="users" element={<ProtectedRoute permission="canViewUsers"><Users_Detail /></ProtectedRoute>} />
            <Route path="audit" element={<ProtectedRoute permission="canViewAudit"><AuditLog /></ProtectedRoute>} />
            <Route path="records/:resource/:id" element={<AuditRecord />} />

            {/* Sortiment and vehicle pages */}
            <Route path="manufacturer-data" element={<VyrobceSortimentPage />} />
            <Route path="sortiment/*" element={<Sortiment_Detail />} />
            <Route path="manufacturer" element={<Vyrobce />} />
            <Route path="vehicles/*" element={<Vehicle_Detail />} />

            {/* Import data page */}
            <Route path="import-data" element={<ImportData_Page />} />

            {/* Statistics pages */}
            <Route path="stats/web-views" element={<WebStats_Page />} />
            <Route path="stats/vehicle-search" element={<VehicleStats_Page />} />
            <Route path="stats/sortiment-search" element={<SortimentStats_Page />} />

            {/* Account page */}
            <Route path="account" element={<Account />} />
            <Route path="*" element={<NotFound admin />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </HeaderDashboard>
  );
}
