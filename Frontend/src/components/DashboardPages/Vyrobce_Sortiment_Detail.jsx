import { useMemo, useState } from "react";
import { isCancelledError, useQueryClient } from "@tanstack/react-query";
import { Factory, FileText, LoaderCircle, PackageSearch, Search, SearchX, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EXPORT_COLUMNS } from "../../config/export_columns";
import { useAuth } from "../../services/authContext";
import { catalogApi, retryRead } from "../../services/apiClient";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { useRememberedState } from "../../hooks/UseRememberedState";
import { addMediaUrls, readCatalogCollection, readCatalogPage } from "../../hooks/UseCatalogQuery";
import { ExportToCSV } from "../../utils/ExportFunctions/ExportCSV";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { AdminPage, AdminPageHeading } from "./AdminPage";
import CatalogGrid from "../DataGrid/shared/CatalogGrid";
import { CustomSelect } from "../SearchForm/ui/CustomSelect";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";

const categories = ["adaptery", "desticky", "brzdice", "kotouce", "hadicky", "pumpy", "prislusenstvi"];
const manufacturerTypes = ["motorbike", "car", "bike", "plane", "industry", "kart"];
const messages = "admin.sortiment_vyrobce.";
const scope = ["manufacturer-report"];
const reportPath = (category) => catalogApi(`sortiment/${category}/`);
const mediaMappers = Object.fromEntries(["brzdice", "pumpy", "prislusenstvi"].map(
  (category) => [category, (rows) => rows.map((row) => addMediaUrls(row, category))],
));

// Check which category tables have matches without loading the complete report.
async function readReportCategories(_path, { params, signal, token }) {
  const totals = await Promise.all(categories.map(async (category) => {
    const { count } = await readCatalogPage(reportPath(category), { params: { ...params, page_size: 1 }, signal, token });
    return [category, count];
  }));
  return totals.filter(([, count]) => count > 0);
}

function ManufacturerResults({ summaries, manufacturer, params, exporting, disabled, exportError, onExport }) {
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const { userInfo } = useAuth();
  const [selectedCategory, setSelectedCategory] = useRememberedState(
    `private.${userInfo.raw.user.id}.manufacturer-report.${manufacturer.value}.category`, null,
  );
  const [visited, setVisited] = useState([]);
  const active = summaries.some(([category]) => category === selectedCategory) ? selectedCategory : summaries[0][0];
  const number = new Intl.NumberFormat(i18n.resolvedLanguage);
  const total = summaries.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section aria-labelledby="manufacturer-results" className="space-y-4">
      <Card className="overflow-hidden">
        <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 id="manufacturer-results" className="wrap-anywhere text-lg font-semibold text-gray-950">{manufacturer.label}</h2>
            <p className="mt-1 text-sm text-gray-600">{t(messages + "fitment_count", { count: total, total: number.format(total) })}</p>
          </div>
          <Button variant="outline" type="button" disabled={disabled || exporting} onClick={onExport}>
            {exporting ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <FileText aria-hidden="true" />}
            {t(messages + (exporting ? "exporting_text" : "export_button_text"))}
          </Button>
        </header>
        {exportError && <p role="alert" className="px-4 pb-3 text-sm text-red-800 sm:px-5">{t("datagrid.export_failed")}</p>}
        <div role="group" aria-label={t(messages + "category_filter")} className="flex flex-wrap gap-2 border-t border-gray-200 bg-gray-50 px-4 py-3 sm:px-5">
          {summaries.map(([category, count]) => (
            <Button
              key={category}
              variant="outline"
              size="sm"
              aria-pressed={category === active}
              className="aria-pressed:border-red-200 aria-pressed:bg-red-50 aria-pressed:text-red-800"
              onClick={() => {
                setSelectedCategory(category);
                setVisited((previous) => previous.includes(active) ? previous : [...previous, active]);
              }}
            >
              {t(category)}
              <span className="rounded bg-gray-100 px-1.5 text-xs tabular-nums text-gray-700">{number.format(count)}</span>
            </Button>
          ))}
        </div>
      </Card>

      {summaries.filter(([category]) => category === active || visited.includes(category)).map(([category]) => (
        <section key={category} hidden={category !== active} aria-label={t(category)}>
          <CatalogGrid
            category={category}
            apiCategory={category + "_sortiment"}
            admin={{ path: reportPath(category), params, scope, mapRows: mediaMappers[category] }}
            exportCategory={category + "_sortiment"}
            label={t(category)}
          />
        </section>
      ))}
    </section>
  );
}

export default function VyrobceSortimentDetail() {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo } = useAuth();
  const queryClient = useQueryClient();
  const viewKey = `private.${userInfo.raw.user.id}.manufacturer-report`;
  const [selected, setSelected] = useRememberedState(viewKey + ".selected", null);
  const [submitted, setSubmitted] = useRememberedState(viewKey + ".submitted", null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const params = { vyrobce_kod: submitted?.value };
  const makerQuery = useAdminCatalogRead(catalogApi("vozidla/vyrobce/"), {
    scope: [...scope, "options"], read: readCatalogCollection,
  });
  const resultQuery = useAdminCatalogRead(catalogApi("sortiment/"), {
    scope: [...scope, "categories"], params, enabled: Boolean(submitted), read: readReportCategories,
  });
  const manufacturers = useMemo(() => {
    const rows = makerQuery.data ?? [];
    const duplicates = new Map();
    for (const { nazev } of rows) {
      const key = String(nazev ?? "").trim().toLowerCase();
      duplicates.set(key, (duplicates.get(key) ?? 0) + 1);
    }
    return rows.filter(({ nazev }) => nazev).map(({ kod, nazev, kategorie, kategorie_nazev }) => {
      const type = manufacturerTypes[kategorie - 1];
      const qualifier = type ? t(`category.${type}`) : kategorie_nazev || kod;
      const label = duplicates.get(nazev.trim().toLowerCase()) > 1 ? `${nazev} · ${qualifier}` : nazev;
      return { value: String(kod), label, name: nazev };
    });
  }, [makerQuery.data, t]);
  const summaries = resultQuery.data ?? [];
  const searching = submitted && resultQuery.isPending;

  // Load all matching fitments on demand and combine the category columns into one CSV.
  const exportResults = async () => {
    setExportError(false);
    setExporting(true);
    try {
      const results = await queryClient.fetchQuery({
        queryKey: ["catalog", "private", ...scope, "export", userInfo.raw.user.id, params],
        retry: retryRead,
        queryFn: ({ signal }) => Promise.all(summaries.map(async ([category]) => {
          const items = await readCatalogCollection(reportPath(category), { params, signal, token: userInfo.access_token });
          return { category, items };
        })),
      });
      const columns = new Map([["productCategory", { key: "productCategory", header: messages + "export_category" }]]);
      const data = results.flatMap(({ category, items }) => {
        const categoryColumns = EXPORT_COLUMNS[category + "_sortiment"].columns;
        categoryColumns.forEach((column) => columns.set(column.key, column));
        const productCategory = t(category);
        return items.map((item) => ({
          productCategory,
          ...Object.fromEntries(categoryColumns.map(({ key }) => [key, item[key]])),
        }));
      });
      ExportToCSV({ data, columns: [...columns.values()], t, fileName: `goldfren_${submitted.name}` });
    } catch (error) {
      if (!isCancelledError(error)) setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminPage>
      <AdminPageHeading title={t(messages + "page_title")} description={t(messages + "page_description")} />
      <Card className="mb-5">
        <header className="flex items-center gap-3 border-b border-gray-200 px-4 py-4 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><Factory aria-hidden="true" className="size-4" /></span>
          <h2 className="font-semibold text-gray-950 sm:text-lg">{t(messages + "search_title")}</h2>
        </header>
        {makerQuery.isError ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => makerQuery.refetch()} />
        ) : (
          <form className="flex flex-col gap-3 px-4 py-4 sm:px-5 md:flex-row md:items-end" onSubmit={(event) => {
            event.preventDefault();
            setExportError(false);
            if (submitted?.value === selected?.value) {
              queryClient.invalidateQueries({ queryKey: ["catalog", "private", ...scope] });
            } else if (selected) setSubmitted(selected);
          }}>
            <div className="w-full max-w-xl">
              <CustomSelect
                label="admin:admin.sortiment_vyrobce.select_text"
                placeholder="admin:admin.sortiment_vyrobce.select_text_placeholder"
                name="vyrobce"
                value={selected}
                optional
                onChange={(event) => setSelected(event.target.value)}
                options={manufacturers}
                disabled={makerQuery.isPending}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!selected || exporting || resultQuery.isFetching}>
                {resultQuery.isFetching ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Search aria-hidden="true" />}
                {t(messages + "search_text")}
              </Button>
              {(selected || submitted) && (
                <Button variant="ghost" disabled={exporting} onClick={() => {
                  setSelected(null);
                  setSubmitted(null);
                  setExportError(false);
                }}>
                  <X aria-hidden="true" />{t(messages + "clear_search")}
                </Button>
              )}
            </div>
          </form>
        )}
      </Card>

      {searching ? <Card><RouteLoading /></Card> : submitted && resultQuery.isError ? (
        <Card><RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => resultQuery.refetch()} /></Card>
      ) : !summaries.length ? (
        <Card className="flex min-h-44 flex-col items-center justify-center gap-2 p-6 text-center">
          {submitted ? <SearchX aria-hidden="true" className="size-7 text-red-700" /> : <PackageSearch aria-hidden="true" className="size-7 text-red-700" />}
          <p className="text-sm font-medium text-gray-700">{t(messages + (submitted ? "no_results" : "start_search"))}</p>
        </Card>
      ) : (
        <ManufacturerResults
          key={submitted.value}
          summaries={summaries}
          manufacturer={manufacturers.find(({ value }) => value === submitted.value) ?? submitted}
          params={params}
          exporting={exporting}
          disabled={resultQuery.isFetching}
          exportError={exportError}
          onExport={exportResults}
        />
      )}
    </AdminPage>
  );
}
