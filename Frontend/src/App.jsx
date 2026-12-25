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
import PageMetadata from "./components/Catalog/PageMetadata";

import { productLinks } from "./layouts/HeaderConfig/menuItemsConfig";
import Home from "/src/pages/Home";
import NotFound from "./pages/NotFoundPage";

// Import authContext for user authentication
import { AuthProvider } from "./services/authContext";

const discCategory = productLinks.find(({ label }) => label === "kotouce");

const SortimentPage = lazy(() => import("./pages/Sortiment_Page"));
const CatalogCategories = lazy(() => import("./pages/CatalogCategories"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Contact = lazy(() => import("./pages/Contact"));
const News = lazy(() => import("./pages/News"));
const Login = lazy(() => import("./pages/Login"));
const CookiesPolicy = lazy(() => import("./pages/Cookies/CookiesPolicy"));
const AdminRoutes = lazy(() => import("./admin/AdminRoutes"));

function PageOutlet() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  return (
    <RouteErrorBoundary key={pathname} message={t("error.loading_failed")} retryLabel={t("error.retry")}>
      <Suspense fallback={<RouteLoading />}>
        <Outlet />
      </Suspense>
    </RouteErrorBoundary>
  );
}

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
        <PageOutlet />
      </main>
      <Footer />
    </div>
  );
}

// Clean layout without header and footer
const CleanLayout = () => (
  <div className="min-h-screen">
    <main className="flex-grow">
      <PageOutlet />
    </main>
  </div>
);

function App() {
  const { t, i18n } = useTranslation();

  const language = i18n.resolvedLanguage;
  useEffect(() => {
    document.documentElement.lang = language || "cs";
  }, [language]);

  return (
    <>
      <AuthProvider>
        {/* Cookie Manager */}
        <CookieManager
          translations={t}
          translationI18NextPrefix="cookies."
          disableGeolocation={true}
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
            <Route path="/" element={<><PageMetadata /><Home /></>} />
            <Route path="/sortiment" element={<><PageMetadata titleKey="sortiment" /><CatalogCategories /></>} />
            {productLinks.flatMap((category) => [
              <Route key={category.path} path={category.path} element={
                <>
                  <PageMetadata titleKey={category.label} descriptionKey={`catalog.descriptions.${category.label}`} paginated />
                  <SortimentPage category={category} />
                </>
              } />,
              <Route key={`${category.path}/:id`} path={`${category.path}/:id`} element={<ProductDetail category={category} />} />,
            ])}
            <Route path="/kotouce/variants/:id" element={<ProductDetail category={discCategory} variant />} />
            <Route path="/cookies" element={<><PageMetadata titleKey="footer.cookies" descriptionKey="cookies.message" /><CookiesPolicy /></>} />
            <Route path="/contact" element={<><PageMetadata titleKey="kontakt" descriptionKey="contact.address_description" /><Contact /></>} />
            <Route path="/novinky" element={<><PageMetadata titleKey="news.title" descriptionKey="seo.news_description" paginated /><News /></>} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Clean route without header and footer */}
          <Route element={<CleanLayout />}>
            <Route path="/login" element={<><PageMetadata titleKey="login" noIndex /><Login /></>} />
            <Route path="/search" element={<><PageMetadata titleKey="searchTitle" noIndex /><Home /></>} />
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
