import { Mail, MapPin, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { version as packageVersion } from "../../package.json";
import { companyLocation, companyName, contactMethods } from "../config/company";
import { contactLink, homeLink, newsLink, sortimentLink } from "./HeaderConfig/menuItemsConfig";

const version = (import.meta.env.VITE_APP_VERSION || packageVersion).replace(/^v/i, "");
const linkedinUrl = "https://www.linkedin.com/in/jakub-%C5%A1tef%C4%8Dek-a5447a253/";
const currentYear = new Date().getFullYear();
const footerLinks = [homeLink, newsLink, sortimentLink, contactLink, { label: "footer.cookies", path: "/cookies" }];
const footerContact = [
  { icon: Phone, ...contactMethods.telephone },
  { icon: Mail, ...contactMethods.email },
];
const linkClass = "rounded-sm text-gray-700 underline-offset-4 outline-none hover:text-red-800 hover:underline focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2";

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-gray-200 bg-white text-gray-950">
      <div className="container mx-auto px-4 sm:pl-6 sm:pr-19">
        <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start gap-x-4 py-3 sm:grid-cols-[1fr_1fr_1.25fr] sm:gap-x-6 sm:py-4">
          <Link
            to="/"
            aria-label={`GoldFren · ${t("home")}`}
            className="hidden min-h-9 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 sm:inline-flex sm:justify-self-start"
          >
            <img src="/logo/goldfren-logo.svg" alt="" className="h-7 w-30 object-contain object-left" />
          </Link>

          <nav aria-labelledby="footer-navigation">
            <h2 id="footer-navigation" className="mb-1 text-sm font-semibold">{t("footer.catalog")}</h2>
            <ul className="text-sm">
              {footerLinks.map(({ label, path }) => (
                <li key={path}><Link to={path} className={`inline-flex min-h-7 items-center py-0.5 ${linkClass}`}>{t(label)}</Link></li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            <h2 className="mb-1 text-sm font-semibold">{t(contactLink.label)}</h2>
            <address className="text-xs not-italic">
              <ul className="text-gray-600">
                <li className="flex min-h-7 items-start gap-1.5 py-1.5">
                  <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-red-700" />{companyLocation}
                </li>
                {footerContact.map(({ icon: Icon, label, href }) => (
                  <li key={href}>
                    <a href={href} className={`inline-flex min-h-7 items-center gap-1.5 wrap-anywhere ${linkClass}`}>
                      <Icon aria-hidden="true" className="size-3.5 shrink-0 text-red-700" />{label}
                    </a>
                  </li>
                ))}
              </ul>
            </address>
          </div>
        </div>

        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-5 gap-y-1 border-t border-gray-200 py-3 pr-16 text-xs text-gray-600 sm:min-h-0 sm:py-2.5 sm:pr-0">
          <p>© {currentYear} {companyName} · {t("footer.rights")}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular-nums">v{version}</span>
            <span>{t("footer_created")}{" "}
              <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className={`${linkClass} underline`}>Jakub Štefček</a>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
