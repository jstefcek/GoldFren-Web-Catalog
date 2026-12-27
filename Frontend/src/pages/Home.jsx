import { useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { SearchX } from "lucide-react";
import SearchForm from "../components/SearchForm/SearchForm";
import { categories } from "../components/SearchForm/Categories";
import { filterConfigs } from "../components/SearchForm/CategoriesFilters";
import { filterKeys } from "../components/SearchForm/filterState";
import PublicDataGrid from "../components/DataGrid/public/PublicDataGrid";
import { addMediaUrls, useCatalogRead } from "../hooks/UseCatalogQuery";
import { catalogApi } from "../services/apiClient";
import { trackVehicleSearch, trackSortimentSearch } from "../utils/GoogleAnalytics";
import { RequestError, RouteLoading } from "../utils/RouteState";
import PageHeading from "../components/ui/PageHeading";
import StatusPanel from "../components/ui/StatusPanel";
import { Card } from "../components/ui/shadcn/card";

const discTypes = { OEM: 1, Oversize: 2 };

// Restore the submitted search and allow only fields from its category.
function parseSearch(encoded) {
  try {
    const search = JSON.parse(encoded);
    const category = categories.find(({ key }) => key === search?.category);
    if (!category || !search.filters || typeof search.filters !== "object") return null;
    const filters = {};
    for (const field of filterConfigs[category.key]) {
      for (const key of filterKeys(field)) {
        const input = search.filters[key];
        if (typeof input === "number" || typeof input === "string") filters[key] = input;
        if (typeof input?.label === "string" && ["string", "number"].includes(typeof input.value)) {
          filters[key] = { label: input.label, value: input.value, vozidlo_kod: input.vozidlo_kod };
        }
      }
    }
    const vehicleId = Number(search.vozidlo_kod);
    if (category.type === "vehicle" && (!Number.isInteger(vehicleId) || vehicleId < 1 || vehicleId > 2 ** 31 - 1)) return null;
    return { category: category.key, type: category.type, product: category.page_category, filters, vehicleId };
  } catch {
    return null;
  }
}

function NoDataFound({ type }) {
  const { t } = useTranslation();
  return (
    <StatusPanel
      icon={SearchX}
      title={t(type === "vehicle" ? "noVehicleResults" : "noSortimentResults")}
      titleAs="h3"
      description={t(type === "vehicle" ? "noVehicleResultsDescription" : "noSortimentResultsDescription")}
      centered
      className="min-h-44"
    />
  );
}

function Home() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const encoded = params.get("catalog");
  const search = useMemo(() => parseSearch(encoded), [encoded]);
  const draftCategory = categories.find(({ key }) => key === params.get("category"))?.key;
  const titleRef = useRef(null);
  const scrollToResults = useRef(false);
  const vehicleSearch = search?.type === "vehicle";

  const summary = useCatalogRead(vehicleSearch ? catalogApi("vozidla/sortiment/summary/") : null, {
    params: { vozidlo_kod: search?.vehicleId },
    allowEmpty: {},
  });
  const summaryData = summary.data;
  const fitments = useMemo(() => Object.entries(summaryData ?? {})
    .filter(([, group]) => group.items?.length > 0)
    .map(([category, { items }]) => [category, items.map((item) => addMediaUrls(item, category))]), [summaryData]);

  // Track new searches and keep their pagination shareable.
  const isSearchComplete = (data, selectedCategory) => {
    const next = new URLSearchParams(params);
    for (const key of ["category", "catalog", "page", "size", "sort", "filters"]) next.delete(key);
    if (data) {
      next.set("catalog", JSON.stringify(data));
      const { filters, category } = data;
      if (data.vozidlo_kod) {
        trackVehicleSearch({
          vyrobce: filters.vyrobce?.label,
          objem: filters.objem?.label,
          model: filters.model?.label,
          rok_vyroby: filters.year?.label,
        });
      } else {
        trackSortimentSearch({ category: categories.find(({ key }) => key === category)?.page_category });
      }
    }
    if (!data && selectedCategory && selectedCategory !== categories[0].key) {
      next.set("category", selectedCategory);
    }
    if (next.toString() !== params.toString()) {
      scrollToResults.current = Boolean(data);
      setParams(next, { replace: !encoded && !data, preventScrollReset: true });
    }
  };

  // Scroll to the result title when the submitted search is displayed.
  useEffect(() => {
    if (!scrollToResults.current || !encoded || !titleRef.current) return;
    scrollToResults.current = false;
    const top = titleRef.current.getBoundingClientRect().top + window.scrollY - 80;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
  }, [encoded]);

  const productFilters = Object.fromEntries(Object.entries(search?.filters || {}).map(([key, value]) => [
    key, value?.value ?? value,
  ]));
  if (search?.product === "kotouce" && productFilters.typ) {
    productFilters.typ = discTypes[productFilters.typ];
  }

  const vehicleName = [search?.filters.vyrobce?.label, search?.filters.model?.label].filter(Boolean).join(" ");

  return (
    <div className="container mx-auto bg-white">
      <PageHeading
        variant="plain"
        title={t("searchTitle")}
        description={t("homeCatalog.search_help")}
        className="mx-auto max-w-2xl px-4 pt-7 pb-5 text-center sm:pt-9 sm:pb-7"
      />
      <SearchForm
        key={encoded || "search"}
        initialSearch={search || { category: draftCategory }}
        isSearchComplete={isSearchComplete}
      />

      {search && (
        <section aria-labelledby="search-results-title" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 xl:px-8">
          <PageHeading
            as="h2"
            id="search-results-title"
            ref={titleRef}
            title={vehicleSearch ? vehicleName || t("datagrid.catalog_results") : t(`search.${search.category}.title`)}
            description={vehicleSearch ? search.filters.year?.label : undefined}
            className="mb-4"
          />
          {vehicleSearch ? (
            summary.isPending ? (
              <RouteLoading />
            ) : summary.isError ? (
              <Card><RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => summary.refetch()} /></Card>
            ) : !fitments.length ? (
              <Card><NoDataFound type="vehicle" /></Card>
            ) : (
              <>
                {fitments.length > 1 && (
                  <nav aria-label={t("homeCatalog.result_groups")} className="mb-4 flex flex-wrap gap-2">
                    {fitments.map(([category, items]) => (
                      <a key={category} href={`#results-${category}`} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-800 hover:border-red-200 hover:bg-red-50 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                        {t(category)}<span className="rounded bg-gray-100 px-1.5 text-xs tabular-nums">{items.length}</span>
                      </a>
                    ))}
                  </nav>
                )}
                <div className="space-y-5">
                  {fitments.map(([category, items]) => (
                    <section key={category} id={`results-${category}`} className="scroll-mt-24">
                      <h3 className="mb-2 text-base font-semibold text-gray-950 sm:text-lg">{t(category)}</h3>
                      <PublicDataGrid
                        category={category}
                        apiCategory={category + "_home"}
                        apiData={items}
                        listAll={true}
                      />
                    </section>
                  ))}
                </div>
              </>
            )
          ) : (
            <PublicDataGrid
              key={encoded}
              category={search.product}
              apiCategory={search.category}
              catalogPath={catalogApi(`${search.product}/filter/`)}
              filters={productFilters}
              emptyState={<NoDataFound type="sortiment" />}
            />
          )}
        </section>
      )}
    </div>
  );
}

export default Home;
