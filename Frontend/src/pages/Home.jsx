import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SearchX } from "lucide-react";
import SearchForm from "../components/SearchForm/SearchForm";
import { categories } from "../components/SearchForm/Categories";
import { filterConfigs } from "../components/SearchForm/CategoriesFilters";
import PublicDataGrid from "../components/DataGrid/public/PublicDataGrid";
import { addMediaUrls, useCatalogRead } from "../hooks/UseCatalogQuery";
import { catalogApi } from "../services/apiClient";
import { trackVehicleSearch, trackSortimentSearch } from "../utils/GoogleAnalytics";
import { RequestError, RouteLoading } from "../utils/RouteState";
import { Card } from "../components/ui/shadcn/card";

const discTypes = { OEM: 1, Oversize: 2 };

// Restore the submitted search and allow only fields from its category.
function parseSearch(encoded) {
  try {
    const search = JSON.parse(encoded);
    const category = categories.find(({ key }) => key === search?.category);
    if (!category || !search.filters || typeof search.filters !== "object") return null;
    const filters = {};
    for (const { name, type } of filterConfigs[category.key]) {
      const keys = type === "range-slider" ? [`${name}_min`, `${name}_max`] : [name];
      for (const key of keys) {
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
    <Card className="mx-4 my-5 flex flex-col items-center gap-2 p-6 text-center">
      <SearchX aria-hidden="true" className="mb-1 size-9 text-red-700" />
      <h3 className="font-semibold text-gray-950">{t(type === "vehicle" ? "noVehicleResults" : "noSortimentResults")}</h3>
      <p className="text-sm text-gray-600">{t(type === "vehicle" ? "noVehicleResultsDescription" : "noSortimentResultsDescription")}</p>
    </Card>
  );
}

function Home() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const encoded = params.get("catalog");
  const search = parseSearch(encoded);
  const draftCategory = categories.find(({ key }) => key === params.get("category"))?.key;
  const titleRef = useRef(null);
  const vehicleSearch = search?.type === "vehicle";

  const summary = useCatalogRead(vehicleSearch ? catalogApi("vozidla/sortiment/summary/") : null, {
    params: { vozidlo_kod: search?.vehicleId },
    allowEmpty: {},
  });
  const fitments = Object.entries(summary.data ?? {}).filter(([, group]) => group.items?.length > 0);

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
      setParams(next, { replace: !encoded && !data, preventScrollReset: true });
    }
  };

  // Scroll to the result title when the submitted search is displayed.
  useEffect(() => {
    if (!encoded || !titleRef.current) return;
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

  return (
    <div className="container mx-auto bg-white">
      <header className="px-4 pt-7 pb-5 text-center sm:pt-9 sm:pb-7">
        <h1 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">{t("searchTitle")}</h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">{t("homeCatalog.search_help")}</p>
      </header>

      {/* Search form component */}
      <SearchForm
        key={encoded || "search"}
        initialSearch={search || { category: draftCategory }}
        isSearchComplete={isSearchComplete}
      />

      {/* Show search results when search is complete */}
      {search && (vehicleSearch ? (
        <div>
          <h2 ref={titleRef} className="text-3xl font-bold mt-4 text-left ml-4 mr-4">
            {search.filters.vyrobce?.label} {search.filters.model?.label}
          </h2>
          <p className="font-light text-sm text-left ml-4 mr-4">{search.filters.year?.label}</p>
          {summary.isPending ? (
            <RouteLoading />
          ) : summary.isError ? (
            <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => summary.refetch()} />
          ) : !fitments.length ? (
            <NoDataFound type="vehicle" />
          ) : (
            <>
              {fitments.length > 1 && (
                <nav aria-label={t("homeCatalog.result_groups")} className="mx-4 mt-4 flex flex-wrap gap-2">
                  {fitments.map(([category, { items }]) => (
                    <a key={category} href={`#results-${category}`} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-800 hover:border-red-200 hover:bg-red-50 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600">
                      {t(category)}<span className="rounded bg-gray-100 px-1.5 text-xs tabular-nums">{items.length}</span>
                    </a>
                  ))}
                </nav>
              )}
              {fitments.map(([category, { items }]) => (
                <section key={category} id={`results-${category}`} className="mb-4 scroll-mt-24 px-4 pt-4 md:px-6">
                  <h3 className="mb-3 text-xl font-semibold text-gray-950">{t(category)}</h3>
                  <PublicDataGrid
                    category={category}
                    apiCategory={category + "_home"}
                    apiData={items.map((item) => addMediaUrls(item, category))}
                    listAll={true}
                  />
                </section>
              ))}
            </>
          )}
        </div>
      ) : (
        <div>
          <h2 ref={titleRef} className="text-3xl font-bold mt-4 mb-4 text-left ml-4 mr-4">
            {t(`search.${search.category}.title`)}
          </h2>
          <div className="p-4 md:p-6">
            <PublicDataGrid
              key={encoded}
              category={search.product}
              apiCategory={search.category}
              catalogPath={catalogApi(`${search.product}/filter/`)}
              filters={productFilters}
              emptyState={<NoDataFound type="sortiment" />}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default Home;
