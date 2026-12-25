import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { sortimentLink } from "../../layouts/HeaderConfig/menuItemsConfig";

const linkClass = "rounded-sm underline-offset-4 hover:text-red-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600";

export default function CatalogBreadcrumbs({ category, product = false }) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t("catalog.navigation")} className="mb-4 text-sm text-gray-600">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <li><Link to={sortimentLink.path} className={linkClass}>{t(sortimentLink.label)}</Link></li>
        <li className="flex items-center gap-2">
          <ChevronRight aria-hidden="true" className="size-3.5 text-gray-400" />
          {product ? (
            <Link to={category.path} className={linkClass}>{t(category.label)}</Link>
          ) : (
            <span aria-current="page" className="font-medium text-gray-900">{t(category.label)}</span>
          )}
        </li>
      </ol>
    </nav>
  );
}
