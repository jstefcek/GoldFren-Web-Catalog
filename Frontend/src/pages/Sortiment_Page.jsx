import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import CatalogBreadcrumbs from "../components/Catalog/CatalogBreadcrumbs";
import PublicDataGrid from "../components/DataGrid/public/PublicDataGrid";
import PageHeading from "../components/ui/PageHeading";
import { trackTopSortimentCategory } from "../utils/GoogleAnalytics";
import { catalogApi } from "../services/apiClient";

export default function SortimentPage({ category }) {
  const { t } = useTranslation();
  const { label, icon } = category;

  useEffect(() => {
    trackTopSortimentCategory({ sortiment_category: label });
  }, [label]);

  return (
    <section aria-labelledby="catalog-category-title" className="mx-auto max-w-7xl px-4 pt-5 pb-10 sm:px-6 sm:pt-7 xl:px-8">
      <CatalogBreadcrumbs category={category} />
      <PageHeading
        id="catalog-category-title"
        title={t(`${label}_title`)}
        description={t(`catalog.descriptions.${label}`)}
        leading={<img src={`/icons/${icon}.svg`} alt="" className="size-8 object-contain sm:size-9" />}
        className="mb-5 sm:mb-6"
      />
      <PublicDataGrid category={label} catalogPath={catalogApi(`${label}/`)} />
    </section>
  );
}
