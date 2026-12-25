import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../utils/cn";
import { Button } from "../../components/ui/shadcn/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "../../components/ui/shadcn/dropdown-menu";

const languages = [
  { code: "cs", name: "Česky", icon: "/icons/czech.svg" },
  { code: "en", name: "English", icon: "/icons/english.svg" },
  { code: "de", name: "Deutsch", icon: "/icons/german.svg" },
];

function ItemIcon({ item }) {
  const Icon = item.icon;
  if (item.iconPath) return <img src={item.iconPath} alt="" className="size-4 shrink-0 brightness-0 opacity-70" />;
  return Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />;
}

const activeLink = "aria-[current=page]:bg-red-50 aria-[current=page]:font-semibold aria-[current=page]:text-red-800 aria-[current=page]:ring-1 aria-[current=page]:ring-inset aria-[current=page]:ring-red-200";
const activeGroup = "bg-red-50 text-brand-hover hover:bg-red-100 hover:text-red-900";

export function NavigationItem({ item, isCollapsed, onLinkClick }) {
  const { t, i18n } = useTranslation("admin");
  const { pathname } = useLocation();
  const sectionActive = item.items?.some(({ to }) => pathname.replace(/\/$/, "") === to);
  const [expanded, setExpanded] = useState(null);
  const open = expanded ?? sectionActive;
  const label = item.label ? t(`admin.layout.${item.label}_text`) : t("admin.layout.language");
  const layout = cn("w-full justify-start gap-3 px-3 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-950 lg:h-9", isCollapsed && "justify-center px-0");

  if (item.type === "lang_switcher") {
    const current = languages.find(({ code }) => code === i18n.resolvedLanguage) || languages[0];
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className={layout} title={label} aria-label={label}>
            {isCollapsed ? <Languages /> : <><img src={current.icon} alt="" className="size-5" />{current.name}<ChevronDown className="ml-auto" /></>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side={isCollapsed ? "right" : "top"} align="start" aria-label={label}>
          {languages.map(({ code, name, icon }) => (
            <DropdownMenuItem key={code} onSelect={() => { i18n.changeLanguage(code); onLinkClick?.(); }}>
              <img src={icon} alt="" className="mr-2 size-5" />
              {name}
              {current.code === code && <Check className="ml-auto size-4 text-red-700" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (item.type === "dropdown" && isCollapsed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className={cn(layout, sectionActive && activeGroup)} title={label} aria-label={label}>
            <ItemIcon item={item} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" aria-label={label}>
          {item.items.map((child) => (
            <DropdownMenuItem key={child.to} asChild>
              <NavLink to={child.to} onClick={onLinkClick} className={cn("gap-2", activeLink)}>
                <ItemIcon item={child} />
                {t(`admin.layout.${child.label}_text`)}
              </NavLink>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (item.type === "dropdown") {
    return (
      <div>
        <Button
          variant="ghost"
          className={cn(layout, sectionActive && activeGroup)}
          onClick={() => setExpanded(!open)}
          aria-expanded={Boolean(open)}
        >
          <ItemIcon item={item} />
          {label}
          <ChevronDown aria-hidden="true" className={cn("ml-auto text-gray-500 motion-safe:transition-transform", open && "rotate-180")} />
        </Button>
        {open && (
          <div className="my-1 ml-5 space-y-0.5 border-l border-gray-200 pl-2">
            {item.items.map((child) => (
              <Button key={child.to} variant="ghost" size="sm" asChild className={cn(layout, activeLink, "font-normal")}>
                <NavLink to={child.to} onClick={onLinkClick}>
                  <ItemIcon item={child} />
                  {t(`admin.layout.${child.label}_text`)}
                </NavLink>
              </Button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (item.type === "link") {
    return (
      <Button variant="ghost" asChild className={cn(layout, activeLink)}>
        <NavLink to={item.to} onClick={onLinkClick} title={isCollapsed ? label : undefined} aria-label={label}>
          <ItemIcon item={item} />
          {!isCollapsed && label}
        </NavLink>
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      className={cn(layout, "text-red-700 hover:bg-red-50 hover:text-red-800")}
      title={isCollapsed ? label : undefined}
      aria-label={label}
      onClick={() => { item.onClick?.(); onLinkClick?.(); }}
    >
      <ItemIcon item={item} />
      {!isCollapsed && label}
    </Button>
  );
}
