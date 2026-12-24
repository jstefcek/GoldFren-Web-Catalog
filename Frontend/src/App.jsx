import { Outlet, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import "/src/localization/language_setup";
import { GAnalytics, initializeGA } from "/src/utils/GoogleAnalytics";
import { CookieManager } from "react-cookie-manager";

// Layouts
import Header from "/src/layouts/Header";
import Footer from "/src/layouts/Footer";

// Protected Route Component
import ProtectedRoute from "./utils/ProtectedRoutes";
import { RouteErrorBoundary, RouteLoading } from "./utils/RouteState";

// Pages
import Sortiment_Page from "./pages/Sortiment_Page";
import CatalogCategories from "./pages/CatalogCategories";
import Home from "/src/pages/Home";
import Contact from "./pages/Contact";
import News from "./pages/News";
import NotFound from "./pages/NotFoundPage";
import Login from "./pages/Login";
import CookiesPolicy from "./pages/Cookies/CookiesPolicy";

// Sortiment Detail Pages
import Adapter_Detail from "./pages/DetailPages/Adapter_Detail";
import Desticka_Detail from "./pages/DetailPages/Desticka_Detail";
import Brzdic_Detail from "./pages/DetailPages/Brzdic_Detail";
import Kotouc_Detail from "./pages/DetailPages/Kotouc_Detail";
import Hadicka_Detail from "./pages/DetailPages/Hadicka_Detail";
import Pumpa_Detail from "./pages/DetailPages/Pumpa_Detail";
import Prislusenstvi_Detail from "./pages/DetailPages/Prislusenstvi_Detail";

// Import authContext for user authentication
import { AuthProvider } from "./services/authContext";

// Main layout with header and footer
function MainLayout() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(null);

  // Show the destination heading after following a link from the footer.
  useLayoutEffect(() => {
    const pathChanged = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (pathChanged && navigationType !== "POP" && !hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname, hash, navigationType]);

  return (
    <div data-public-shell className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

// Clean layout without header and footer
const CleanLayout = () => (
  <div className="min-h-screen">
    <main className="flex-grow">
      <Outlet />
    </main>
  </div>
);

// Keep the dashboard entry point behind the session guard.
const AdminRoutes = lazy(() => import("./admin/AdminRoutes"));

function App() {
  const { t } = useTranslation();

  // Set the page title based on translation
  useEffect(() => {
    document.title = t("site_title");
  }, [t]);

  return (
    <>
      <AuthProvider>
        {/* Cookie Manager */}
        <CookieManager
          translations={t}
          translationI18NextPrefix="cookies."
          disableGeolocation={true}
          privacyPolicyLink="/privacy"
          cookiePolicyLink="/cookies"
          enableFloatingButton={true}
          privacyPolicyUrl="/cookies"
          displayType="popup"
          // Initial cookie preferences
          initialPreferences={{
            Analytics: true,
            Social: true,
            Advertising: true,
          }}
          // Cookie categories
          cookieCategories={{
            Analytics: true,
            Social: false, 
            Advertising: false,
          }}
          // Cookies setup
          cookieExpiration={30}
          cookieKey="cookie-consent"
          // UI custom design
          classNames={{
            acceptButton: "accept-button",
            declineButton: "decline-button",
            manageButton: "manage-button",
            manageSaveButton: "manageSaveButton",
            manageCookieToggle: "manageCookieToggle",
            manageCookieToggleChecked: "manageCookieToggleChecked",
          }}
          // Cookie consent callbacks
          onAccept={() => {
            console.debug("All cookies accepted");
            window.gtag?.("consent", "update", { analytics_storage: "granted" });
            initializeGA();
          }}
          onDecline={() => {
            console.debug("All cookies declined");
            window.gtag?.("consent", "update", { analytics_storage: "denied" });
          }}
          // Manage cookie preferences when changed
          onManage={(preferences) => {
            console.debug("Custom preferences saved:", preferences);
            if (preferences?.Analytics) {
              window.gtag?.("consent", "update", { analytics_storage: "granted" });
              initializeGA();
            } 
            else {
              window.gtag?.("consent", "update", { analytics_storage: "denied" });
            }
          }}
        />

        {/* Google Analytics tracking for every route change */}
        <GAnalytics />

        <Routes>
          {/* Main routes with header and footer */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/sortiment" element={<CatalogCategories />} />
            <Route path="/adaptery" element={<Sortiment_Page sortiment_category="adaptery" />} />
            <Route path="/adaptery/:id" element={<Adapter_Detail />} />
            <Route path="/desticky" element={<Sortiment_Page sortiment_category="desticky" />} />
            <Route path="/desticky/:id" element={<Desticka_Detail />} />
            <Route path="/brzdice" element={<Sortiment_Page sortiment_category="brzdice" />} />
            <Route path="/brzdice/:id" element={<Brzdic_Detail />} />
            <Route path="/kotouce" element={<Sortiment_Page sortiment_category="kotouce" />} />
            <Route path="/kotouce/:id" element={<Kotouc_Detail />} />
            <Route path="/kotouce/variants/:id" element={<Kotouc_Detail variant />} />
            <Route path="/hadicky" element={<Sortiment_Page sortiment_category="hadicky" />} />
            <Route path="/hadicky/:id" element={<Hadicka_Detail />} />
            <Route path="/pumpy" element={<Sortiment_Page sortiment_category="pumpy" />} />
            <Route path="/pumpy/:id" element={<Pumpa_Detail />} />
            <Route path="/prislusenstvi" element={<Sortiment_Page sortiment_category="prislusenstvi" />} />
            <Route path="/prislusenstvi/:id" element={<Prislusenstvi_Detail />} />
            <Route path="/cookies" element={<CookiesPolicy />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/novinky" element={<News />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Clean route without header and footer */}
          <Route element={<CleanLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/search" element={<Home />} />
          </Route>

          {/* Admin routes with dashboard header */}
          <Route path="/admin/*" element={
            <ProtectedRoute verifySession>
              <RouteErrorBoundary message={t("error.loading_failed")} retryLabel={t("error.retry")}>
                <Suspense fallback={<RouteLoading />}>
                  <AdminRoutes />
                </Suspense>
              </RouteErrorBoundary>
            </ProtectedRoute>
          } />
        </Routes>
      </AuthProvider>
    </>
  );
}

export default App;
