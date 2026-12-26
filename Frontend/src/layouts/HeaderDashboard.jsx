import { useEffect, useRef, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { topNavigationConfig } from "./DashboardConfig/topNavigationConfig";
import { NavigationItem } from "./DashboardConfig/NavigationItem";
import { bottomNavigationConfig } from "./DashboardConfig/bottomNavigationConfig";
import { useAuth } from "../services/authContext";
import { useViewScroll } from "../hooks/UseViewScroll";
import { cn } from "../utils/cn";
import { Button } from "../components/ui/shadcn/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "../components/ui/shadcn/dialog";

function DashboardNavigation({ collapsed = false, onNavigate, branding }) {
  const { t } = useTranslation("admin");
  const { userInfo, logout } = useAuth();
  const items = topNavigationConfig.filter(({ permissions }) =>
    !permissions || permissions.every((permission) => userInfo?.[permission])
  );
  const groups = [
    ["overview", ["dashboard"]],
    ["catalog", ["sortiment-vyrobce", "sortiment", "vehicles"]],
    ["management", ["users", "audit", "import", "statistics"]],
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-gray-950">
      {branding}
      <nav aria-label={t("admin.layout.navigation")} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 py-4 [scrollbar-color:#d1d5db_transparent] [scrollbar-width:thin]">
          {groups.map(([group, ids]) => {
            const links = items.filter(({ id }) => ids.includes(id));
            if (!links.length) return null;
            const title = t(`admin.layout.sections.${group}`);
            return (
              <div key={group} role="group" aria-label={title} className="space-y-1">
                {!collapsed && <p aria-hidden="true" className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-gray-600 uppercase">{title}</p>}
                {links.map((item) => <NavigationItem key={item.id} item={item} isCollapsed={collapsed} onLinkClick={onNavigate} />)}
              </div>
            );
          })}
        </div>
        <div className="shrink-0 space-y-1 border-t border-gray-200 px-2.5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {bottomNavigationConfig.map((item) => (
            <NavigationItem
              key={item.id}
              item={item.id === "logout" ? { ...item, onClick: logout } : item}
              isCollapsed={collapsed}
              onLinkClick={onNavigate}
            />
          ))}
        </div>
      </nav>
    </div>
  );
}

export default function HeaderDashboard({ children }) {
  const { t } = useTranslation("admin");
  const { userInfo } = useAuth();
  const viewport = useRef(null);
  const content = useRef(null);
  useViewScroll(content, { viewportRef: viewport, scope: `private.${userInfo?.raw.user.id}` });
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("goldfren.admin.sidebar") === "collapsed"; }
    catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = t("admin.layout.admin_title_text");

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("goldfren.admin.sidebar", next ? "collapsed" : "expanded"); }
    catch { /* The preference still applies for this visit. */ }
  };

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event) => { if (event.matches) setMobileOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div data-admin-shell className="flex h-dvh w-full overflow-hidden bg-white">
      {/* Desktop navigation */}
      <aside className={cn("hidden shrink-0 border-r border-gray-200 lg:block", collapsed ? "w-16" : "w-64")}>
        <DashboardNavigation
          collapsed={collapsed}
          branding={(
            <div className={cn("flex shrink-0 items-center border-b border-gray-200", collapsed ? "flex-col gap-1 px-2 py-2" : "h-16 gap-2.5 px-3")}>
              <img src="/logo/goldfren.ico" alt={collapsed ? "GoldFren" : ""} className="size-9 shrink-0 rounded-lg border border-gray-200 bg-white p-1.5" />
              {!collapsed && <div className="min-w-0 flex-1"><p className="leading-tight font-semibold">GoldFren</p><p className="text-xs text-gray-600">{title}</p></div>}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t(collapsed ? "admin.layout.expand_sidebar" : "admin.layout.collapse_sidebar")}
                aria-expanded={!collapsed}
                onClick={toggleSidebar}
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              </Button>
            </div>
          )}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header and mobile navigation */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 sm:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("admin.layout.open_navigation")}>
                  <Menu />
                </Button>
              </DialogTrigger>
              <DialogContent
                className="right-auto m-0 h-dvh max-h-none w-[min(20rem,85vw)] overflow-hidden rounded-none border-0 bg-white p-0 sm:p-0 lg:hidden"
                aria-describedby={undefined}
              >
                <DashboardNavigation
                  onNavigate={() => setMobileOpen(false)}
                  branding={(
                    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-gray-200 px-4">
                      <img src="/logo/goldfren.ico" alt="" className="size-9 rounded-lg border border-gray-200 bg-white p-1.5" />
                      <div className="flex-1"><p className="leading-tight font-semibold">GoldFren</p><DialogTitle className="text-xs text-gray-600">{title}</DialogTitle></div>
                      <DialogClose asChild>
                        <Button variant="ghost" size="icon" aria-label={t("admin.layout.close_navigation")}><X /></Button>
                      </DialogClose>
                    </div>
                  )}
                />
              </DialogContent>
            </Dialog>
            <img src="/logo/goldfren-logo.svg" alt="GoldFren" className="h-7 w-28 object-contain object-left" />
          </div>
          {userInfo && <Button asChild variant="outline" size="sm" className="min-w-0 shrink">
            <Link to="/admin/account"><UserRound aria-hidden="true" className="text-red-700" /><span className="truncate">{userInfo.displayName}</span></Link>
          </Button>}
        </header>
        <main ref={viewport} className="min-w-0 flex-1 overflow-y-auto">
          <div ref={content}>{children}</div>
        </main>
      </div>
    </div>
  );
}
