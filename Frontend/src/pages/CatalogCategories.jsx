import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PageHeading from "../components/ui/PageHeading";
import { productLinks, sortimentLink } from "../layouts/HeaderConfig/menuItemsConfig";

export default function CatalogCategories() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="catalog-title" className="mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 sm:pt-7 xl:px-8">
      <PageHeading id="catalog-title" title={t(sortimentLink.label)} className="mb-5 sm:mb-6" />
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {productLinks.map(({ label, path, icon }) => (
          <li key={path}>
            <Link
              to={path}
              aria-labelledby={`catalog-${label}`}
              aria-describedby={`catalog-${label}-description`}
              className="group grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm transition-colors hover:border-red-300 hover:bg-red-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 sm:p-4"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-gray-200 bg-gray-50 group-hover:border-red-100 group-hover:bg-white sm:size-12">
                <img src={`/icons/${icon}.svg`} alt="" className="size-7 object-contain sm:size-8" />
              </span>
              <div className="min-w-0 wrap-anywhere">
                <h2 id={`catalog-${label}`} className="font-semibold text-gray-950 group-hover:text-red-800">{t(label)}</h2>
                <p id={`catalog-${label}-description`} className="mt-1 text-sm leading-5 text-gray-600">{t(`catalog.descriptions.${label}`)}</p>
              </div>
              <ArrowRight aria-hidden="true" className="mt-1 size-4 text-gray-500 group-hover:text-red-700" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
