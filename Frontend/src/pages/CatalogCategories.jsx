import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Card } from "../components/ui/shadcn/card";
import { productLinks, sortimentLink } from "../layouts/HeaderConfig/menuItemsConfig";

export default function CatalogCategories() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="catalog-title" className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-7 xl:px-8">
      <header className="mb-5 border-b border-gray-200 pb-4 sm:mb-6">
        <h1 id="catalog-title" className="text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">{t(sortimentLink.label)}</h1>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {productLinks.map(({ label, path, icon }) => (
          <li key={path}>
            <Card className="h-full transition-colors hover:border-red-200">
              <Link
                to={path}
                aria-labelledby={`catalog-${label}`}
                aria-describedby={`catalog-${label}-description`}
                className="group grid h-full grid-cols-[auto_minmax(0,1fr)_auto] content-start items-start gap-x-3 rounded-xl p-3.5 outline-none hover:bg-red-50/40 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-y-3 sm:p-4"
              >
                <span className="grid size-10 place-items-center rounded-lg border border-red-100 bg-red-50 sm:size-11">
                  <img src={`/icons/${icon}.svg`} alt="" className="size-5 object-contain sm:size-6" />
                </span>
                <div className="min-w-0 wrap-anywhere sm:order-last sm:col-span-2">
                  <h2 id={`catalog-${label}`} className="font-semibold text-gray-950 group-hover:text-red-800">{t(label)}</h2>
                  <p id={`catalog-${label}-description`} className="mt-1 text-sm leading-5 text-gray-600">{t(`catalog.descriptions.${label}`)}</p>
                </div>
                <ArrowRight aria-hidden="true" className="mt-1 size-4 text-gray-500 group-hover:text-red-700 sm:mt-0 sm:self-center" />
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
