import { useEffect, useState } from "react";
import { Check, ChevronDown, LogIn, LogOut, Menu, MonitorCog, UserRound, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import LanguageSelector from "../components/OtherComponents/LanguageSelector";
import { Button } from "../components/ui/shadcn/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "../components/ui/shadcn/dialog";
import { DropdownMenuItem } from "../components/ui/shadcn/dropdown-menu";
import { supportedLanguages } from "../localization/supportedLanguages";
import { useAuth } from "../services/authContext";
import { cn } from "../utils/cn";
import { HeaderDropdown } from "./HeaderConfig/HeaderDropdown";
import { contactLink, homeLink, newsLink, productLinks, sortimentLink } from "./HeaderConfig/menuItemsConfig";

const navLinkClass = "flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-gray-700 outline-none transition-colors hover:bg-red-50 hover:text-red-800 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-600 aria-[current=page]:bg-red-50 aria-[current=page]:text-red-800";
const openTriggerClass = "data-[state=open]:bg-red-50 data-[state=open]:text-red-800";

function ProductNavigation({ mobile = false, onNavigate }) {
  const { t } = useTranslation();

  return productLinks.map(({ label, path, icon }) => {
    const link = (
      <NavLink
        to={path}
        onClick={onNavigate}
        className={cn(mobile ? navLinkClass : "min-h-10 px-2.5 aria-[current=page]:bg-red-50 aria-[current=page]:text-red-800", "gap-3")}
      >
        <img src={`/icons/${icon}.svg`} alt="" className="size-5 shrink-0 object-contain" />
        {t(label)}
      </NavLink>
    );
    return mobile ? <li key={path}>{link}</li> : <DropdownMenuItem key={path} asChild>{link}</DropdownMenuItem>;
  });
}

function DesktopNavigation({ catalogActive, menus }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("header.navigation")} className="hidden items-center gap-0.5 rounded-xl border border-gray-200 bg-gray-50 p-1 lg:flex">
      <NavLink to={homeLink.path} end className={navLinkClass}>{t(homeLink.label)}</NavLink>
      <NavLink to={newsLink.path} className={navLinkClass}>{t(newsLink.label)}</NavLink>
      <HeaderDropdown
        id="products"
        menus={menus}
        trigger={
          <Button
            variant="ghost"
            className={cn("min-h-10 px-3 text-gray-700 [&_svg]:size-3.5", openTriggerClass, catalogActive && "bg-red-50 text-red-800")}
          >
            {t(sortimentLink.label)}
            <ChevronDown aria-hidden="true" />
          </Button>
        }
        align="start"
        sideOffset={10}
        className="w-56 rounded-xl p-1.5"
      >
        <DropdownMenuItem asChild className="mb-1 min-h-10 px-2.5 font-semibold">
          <NavLink to={sortimentLink.path} end>{t("catalog.overview")}</NavLink>
        </DropdownMenuItem>
        <ProductNavigation />
      </HeaderDropdown>
      <NavLink to={contactLink.path} className={navLinkClass}>{t(contactLink.label)}</NavLink>
    </nav>
  );
}

function DesktopLanguageMenu({ menus }) {
  const { t, i18n } = useTranslation();
  const current = supportedLanguages.find(({ code }) => code === i18n.resolvedLanguage) ?? supportedLanguages[0];

  return (
    <HeaderDropdown
      id="language"
      menus={menus}
      trigger={
        <Button
          variant="ghost"
          aria-label={`${t("header.language")}: ${current.name}`}
          className={cn("hidden px-2.5 text-gray-700 lg:inline-flex", openTriggerClass)}
        >
          <img src={current.flagIcon} alt="" className="size-5 rounded-sm object-contain" />
          <span className="hidden xl:inline">{current.name}</span>
          <ChevronDown aria-hidden="true" className="text-gray-500" />
        </Button>
      }
      align="end"
      className="rounded-xl p-1.5"
    >
      {supportedLanguages.map(({ code, name, flagIcon }) => (
        <DropdownMenuItem key={code} lang={code} onSelect={() => i18n.changeLanguage(code)} className="min-h-10 gap-2.5">
          <img src={flagIcon} alt="" className="size-5 rounded-sm object-contain" />
          <span className="flex-1">{name}</span>
          {current.code === code && (
            <>
              <Check aria-hidden="true" className="size-4 text-red-700" />
              <span className="sr-only">({t("header.current_language")})</span>
            </>
          )}
        </DropdownMenuItem>
      ))}
    </HeaderDropdown>
  );
}

function AccountMenu({ user, onLogout, menus }) {
  const { t, i18n } = useTranslation();
  const name = user.fullName.trim() || user.username;
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase(i18n.resolvedLanguage);

  return (
    <HeaderDropdown
      id="account"
      menus={menus}
      trigger={
        <Button
          variant="outline"
          aria-label={`${t("header.my_account")}: ${name}`}
          className={cn("h-11 max-w-48 gap-2 px-1.5 sm:pr-2.5 data-[state=open]:border-red-200", openTriggerClass)}
        >
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-red-700 text-xs font-semibold text-white">
            {initials || <UserRound />}
          </span>
          <span className="hidden min-w-0 truncate sm:block">{user.displayName}</span>
          <ChevronDown aria-hidden="true" className="hidden text-gray-500 sm:block" />
        </Button>
      }
      align="end"
      sideOffset={9}
      collisionPadding={12}
      className="w-64 max-w-[calc(100vw-1.5rem)] rounded-xl p-1.5 shadow-xl"
    >
      <div className="mb-1 flex items-start gap-3 rounded-lg bg-gray-50 p-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-100 text-sm font-semibold text-red-800">
          {initials || <UserRound className="size-4" />}
        </span>
        <div className="min-w-0">
          <p className="wrap-anywhere text-sm font-semibold text-gray-950">{name}</p>
          <p className="mt-0.5 text-xs font-medium text-gray-600">{t(user.isAdmin ? "header.admin_role" : "header.basic_role")}</p>
        </div>
      </div>
      <DropdownMenuItem asChild className="min-h-11 gap-2.5 px-2.5">
        <Link to="/admin/dashboard"><MonitorCog aria-hidden="true" className="size-4 shrink-0 text-gray-600" />{t("header.admin_page")}</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild className="min-h-11 gap-2.5 px-2.5">
        <Link to="/admin/account"><UserRound aria-hidden="true" className="size-4 shrink-0 text-gray-600" />{t("header.my_account")}</Link>
      </DropdownMenuItem>
      <div role="separator" className="my-1 border-t border-gray-200" />
      <DropdownMenuItem onSelect={onLogout} className="min-h-11 gap-2.5 px-2.5 font-medium text-red-700">
        <LogOut aria-hidden="true" className="size-4 shrink-0" />{t("header.logout")}
      </DropdownMenuItem>
    </HeaderDropdown>
  );
}

function MobileNavigation({ catalogActive }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event) => { if (event.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 text-gray-800 [&_svg]:size-5 lg:hidden" aria-label={t("header.open_navigation")}>
          <Menu aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent
        layer="z-[70]"
        aria-describedby={undefined}
        className="left-auto m-0 flex h-dvh max-h-none w-[min(22rem,calc(100vw-1.5rem))] max-w-none flex-col overflow-hidden rounded-none border-0 p-0 sm:p-0 lg:hidden"
      >
        <div className="flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4">
          <DialogTitle className="text-base font-semibold">{t("header.navigation")}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label={t("header.close_navigation")}><X aria-hidden="true" /></Button>
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <nav aria-label={t("header.navigation")} className="space-y-1">
            <NavLink to={homeLink.path} end onClick={close} className={cn(navLinkClass, "min-h-11")}>{t(homeLink.label)}</NavLink>
            <NavLink to={newsLink.path} onClick={close} className={cn(navLinkClass, "min-h-11")}>{t(newsLink.label)}</NavLink>
            <details open={catalogActive || undefined} className="group rounded-lg border border-gray-200">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-gray-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-600">
                {t("sortiment")}
                <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="space-y-0.5 border-t border-gray-100 p-1.5">
                <li><NavLink to={sortimentLink.path} end onClick={close} className={navLinkClass}>{t("catalog.overview")}</NavLink></li>
                <ProductNavigation mobile onNavigate={close} />
              </ul>
            </details>
            <NavLink to={contactLink.path} onClick={close} className={cn(navLinkClass, "min-h-11")}>{t(contactLink.label)}</NavLink>
          </nav>
          <p className="mt-5 border-t border-gray-200 px-1 pt-4 text-sm font-semibold text-gray-950">{t("header.language")}</p>
          <LanguageSelector className="mt-2 border-0 pt-0 sm:mt-2 [&_button]:h-11" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PublicHeader({ pathname }) {
  const { t } = useTranslation();
  const { userInfo, logout } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState(null);
  const menus = { active, setActive };
  const catalogActive = pathname === sortimentLink.path || productLinks.some(({ path }) => pathname === path || pathname.startsWith(path + "/"));

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-sm">
      <div className="container mx-auto flex h-16 items-center justify-between gap-2 px-3 sm:h-[4.5rem] sm:gap-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Link
          to="/"
          aria-label={`GoldFren · ${t("home")}`}
          className="shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-4 lg:justify-self-start"
        >
          <img src="/logo/goldfren-logo.svg" alt="" className="h-8 w-28 object-contain object-left sm:h-9 sm:w-37" />
        </Link>

        <DesktopNavigation catalogActive={catalogActive} menus={menus} />

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:justify-self-end">
          <DesktopLanguageMenu menus={menus} />
          {userInfo ? <AccountMenu user={userInfo} onLogout={handleLogout} menus={menus} /> : (
            <Button asChild className="h-11 px-2.5 sm:px-3.5">
              <Link to="/login" aria-label={t("login")}>
                <LogIn aria-hidden="true" />
                <span className="hidden min-[360px]:inline">{t("login")}</span>
              </Link>
            </Button>
          )}
          <MobileNavigation catalogActive={catalogActive} />
        </div>
      </div>
    </header>
  );
}

export default function Header() {
  const { pathname } = useLocation();
  return <PublicHeader key={pathname} pathname={pathname} />;
}
