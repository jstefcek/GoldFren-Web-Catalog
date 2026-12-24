import { Building2, Clock, ExternalLink, Mail, MapPin, Phone, Smartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { companyLocation, companyName, contactMethods } from "../../config/company";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";

const mapQuery = encodeURIComponent(companyName + ", Poběžovice u Holic");
const mapUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
const mapEmbed = `https://maps.google.com/maps?q=${mapQuery}&z=13&output=embed`;
const channels = [
  { key: "telephone", icon: Phone, ...contactMethods.telephone },
  { key: "mobile", icon: Smartphone, ...contactMethods.mobile },
  { key: "email", icon: Mail, ...contactMethods.email },
];

function ContactCardHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-3 text-base font-semibold text-gray-950">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
        <Icon aria-hidden="true" className="size-4.5" />
      </span>
      {children}
    </h2>
  );
}

export default function Contact_Layout() {
  const { t } = useTranslation();

  return (
    <section className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-7 xl:px-8">
      <header className="mb-5 border-b border-gray-200 pb-4 sm:mb-6">
        <h1 className="text-2xl leading-tight font-bold tracking-tight text-gray-950 sm:text-3xl">{t("contact.main_title")}</h1>
        <p className="mt-1 text-sm text-gray-600">{companyName}</p>
      </header>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {channels.map(({ key, icon: Icon, label, href }) => (
          <Card key={key} className="transition-colors hover:border-red-200">
            <a href={href} className="flex h-full items-center gap-3 rounded-xl p-4 text-gray-950 outline-none hover:text-red-800 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium text-gray-600">{t(`contact.${key}`)}</span>
                <span className="mt-0.5 block wrap-anywhere text-sm font-semibold">{label}</span>
              </span>
            </a>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid gap-3">
          <Card className="p-4 sm:p-5">
            <ContactCardHeading icon={MapPin}>{t("contact.contact_info")}</ContactCardHeading>
            <address className="mt-3 text-sm leading-6 text-gray-700 not-italic">
              <span className="font-semibold">{companyName}</span><br />
              Poběžovice 29<br />
              Poběžovice u Holic 130<br />
              CZ – {companyLocation}<br />
              {t("contact.czech_republic")}
            </address>
            <p className="mt-2 text-sm text-gray-600">{t("contact.address_description")}</p>
          </Card>

          <Card className="p-4 sm:p-5">
            <ContactCardHeading icon={Clock}>{t("contact.opening_hours")}</ContactCardHeading>
            <p className="mt-3 text-sm text-gray-600">{t("contact.opening_hours_text")}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-gray-950">{t("contact.opening_hours_text_clock")}</p>
          </Card>

          <Card className="p-4 sm:p-5">
            <ContactCardHeading icon={Building2}>{t("contact.company_info")}</ContactCardHeading>
            <dl className="mt-3 grid gap-2 text-sm">
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <dt className="text-gray-600">{t("contact.company_id")}</dt>
                <dd className="font-semibold tabular-nums">25997971</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <dt className="text-gray-600">{t("contact.vat_id")}</dt>
                <dd className="font-semibold tabular-nums">CZ25997971</dd>
              </div>
            </dl>
          </Card>
        </div>

        <Card className="flex flex-col overflow-hidden">
          {/* Keep the map link available when the cookie manager wraps the blocked iframe. */}
          <div className="group relative min-h-72 flex-1 bg-gray-50 has-[iframe[data-cookie-blocked=true]]:min-h-40 [&>div:has(>iframe[data-cookie-blocked=true])]:hidden!">
            <iframe
              title={t("contact.map_title")}
              className="absolute inset-0 h-full w-full border-0 bg-gray-100"
              src={mapEmbed}
              loading="lazy"
            />
            <div className="absolute inset-0 hidden flex-col items-center justify-center gap-2 p-4 text-center group-has-[iframe[data-cookie-blocked=true]]:flex">
              <span className="grid size-10 place-items-center rounded-lg bg-red-50 text-red-700">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <p className="text-sm font-semibold text-gray-950">Poběžovice u Holic</p>
              <p className="text-sm text-gray-600">{t("contact.map_fallback")}</p>
            </div>
          </div>
          <div className="flex justify-end border-t border-gray-200 p-3">
            <Button asChild variant="outline" size="sm">
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" />
                {t("contact.open_map")}
              </a>
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
