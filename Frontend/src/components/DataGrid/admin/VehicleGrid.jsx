import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { functionalUpdate, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Boxes, FileText, SearchX, ShieldCheck, ShieldOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGridUrl } from "../../../hooks/UsePublicGrid";
import { readCatalogPage } from "../../../hooks/UseCatalogQuery";
import { apiUrl, catalogApi, retryRead } from "../../../services/apiClient";
import { RequestError, RouteLoading } from "../../../utils/RouteState";
import { columnsConfig } from "../Column_Config";
import { Button } from "../../ui/shadcn/button";
import { CatalogFilters } from "../shared/CatalogFilters";
import { CatalogPagination } from "../shared/CatalogPagination";
import { CatalogSelection } from "../shared/CatalogSelection";
import { CatalogTable } from "../shared/CatalogTable";

const path = catalogApi("vozidla/admin/");
const config = columnsConfig.vozidla;
const filterable = config.filter(({ filterable }) => filterable);
const emptyRows = [];
const emptySelection = new Map();

function VehicleCell({ row, column, t, onOpen }) {
  const value = row[column.key];
  if (column.link) {
    return (
      <Button variant="ghost" size="sm" className="-ml-2.5 font-semibold text-red-700" onClick={() => onOpen(row)}>
        {value}
      </Button>
    );
  }
  if (column.type === "sortiment_setup") {
    return (
      <Button variant="outline" size="sm" onClick={() => onOpen(row, column)}>
        <Boxes aria-hidden="true" />
        {t("datagrid.vehicle.manage_products")}
      </Button>
    );
  }
  if (column.type === "boolean") {
    const Icon = value ? ShieldCheck : ShieldOff;
    return (
      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${value ? "text-green-800" : "text-gray-600"}`}>
        <Icon aria-hidden="true" className="size-4" />
        {t(value ? "datagrid.vehicle.published" : "datagrid.vehicle.unpublished")}
      </span>
    );
  }
  return value ?? <span className="text-gray-500">—</span>;
}

export default function VehicleGrid({ vehicleType, session, onOpen, onExpired, revision }) {
  "use no memo"; // TanStack Table v8 exposes a mutable table instance.
  const { t, i18n } = useTranslation();
  const url = useGridUrl(true, 25);
  const { setPage } = url;
  const [selection, setSelection] = useState({ scope: "", rows: emptySelection });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const filters = useMemo(() => url.filters.map((filter) =>
    filter.column === "all" || filterable.some(({ key }) => key === filter.column)
      ? filter : { ...filter, column: "all" }
  ), [url.filters]);
  const filterTerms = filters.flatMap(({ column, value }) =>
    value.trim() ? [[column, value.trim().slice(0, 255)]] : []
  );
  const filterKey = filterTerms.length ? JSON.stringify(filterTerms) : "";
  const [applied, setApplied] = useState(filterKey);
  const filterChanged = filterKey !== applied;
  const scope = JSON.stringify([filterKey, revision]);
  const selected = selection.scope === scope ? selection.rows : emptySelection;
  if (selection.scope !== scope) setSelection({ scope, rows: emptySelection });
  const rowSelection = Object.fromEntries([...selected.keys()].map((id) => [id, true]));

  // Apply URL filters before asking the API for the next page.
  useEffect(() => {
    const timeout = setTimeout(() => setApplied(filterKey), 350);
    return () => clearTimeout(timeout);
  }, [filterKey]);

  const sortColumn = filterable.find(({ key }) => key === url.ordering.replace(/^-/, ""))?.key;
  const sorting = sortColumn ? [{ id: sortColumn, desc: url.ordering.startsWith("-") }] : [];
  const ordering = sortColumn ? url.ordering : "vyrobce";
  const { pageSize, currentPage } = url;
  const pagination = { pageIndex: currentPage - 1, pageSize };
  const pageFilters = { kategorie_kod: vehicleType, grid_filters: applied, ordering, page_size: pageSize };
  const params = { ...pageFilters, page: currentPage };
  const query = useQuery({
    queryKey: ["catalog", "private", "vehicles", session.raw.user.id, i18n.resolvedLanguage, params],
    queryFn: ({ signal }) => readCatalogPage(path, { params, signal, token: session.access_token }),
    enabled: !filterChanged,
    staleTime: 30_000,
    retry: retryRead,
    placeholderData: (previous, previousQuery) => {
      const previousParams = previousQuery?.queryKey[5];
      return previousParams?.page !== currentPage
        && Object.entries(pageFilters).every(([key, value]) => previousParams?.[key] === value)
        ? previous : undefined;
    },
  });
  const rejectedPage = currentPage > 1 && Boolean(query.error?.detail?.page);
  useEffect(() => {
    if (rejectedPage && !filterChanged) setPage(1, true);
    if (query.error?.status === 401) onExpired();
  }, [filterChanged, onExpired, query.error, rejectedPage, setPage]);

  const columns = useMemo(() => [
    { id: "select", enableSorting: false },
    ...config.map((column) => ({
      accessorKey: column.key,
      header: column.label ? t(column.label) : t("datagrid.vehicle.assignments"),
      enableSorting: column.sortable,
      cell: ({ row }) => <VehicleCell row={row.original} column={column} t={t} onOpen={onOpen} />,
    })),
  ], [onOpen, t]);

  // Keep selection records available while browsing other server pages.
  // eslint-disable-next-line react-hooks/incompatible-library -- The table is used directly without React Compiler memoization.
  const table = useReactTable({
    data: query.data?.data ?? emptyRows,
    columns,
    getRowId: (row) => row.row_id,
    state: { pagination, sorting, rowSelection },
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    rowCount: query.data?.count ?? 0,
    onSortingChange: (updater) => {
      const [next] = functionalUpdate(updater, sorting);
      url.setOrdering(next ? `${next.desc ? "-" : ""}${next.id}` : "");
    },
    onRowSelectionChange: (updater) => {
      const next = functionalUpdate(updater, rowSelection);
      const current = table.getCoreRowModel().rowsById;
      const rows = new Map();
      for (const id of Object.keys(next)) {
        const original = current[id]?.original ?? selected.get(id);
        if (next[id] && original) rows.set(id, original);
      }
      setSelection({ scope, rows });
    },
    getCoreRowModel: getCoreRowModel(),
    enableMultiSort: false,
    enableSortingRemoval: false,
    sortDescFirst: false,
  });

  // Export all matching rows from the same authorized query as the grid.
  const exportFiltered = async () => {
    setExporting(true);
    setExportError(false);
    try {
      const response = await fetch(apiUrl(path + "export/", { ...pageFilters, scope: "all" }), {
        headers: { Authorization: `Bearer ${session.access_token}` },
        credentials: "omit",
      });
      if (response.status === 401) {
        onExpired();
        return;
      }
      if (!response.ok) throw new Error("Export failed");
      const download = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = download;
      link.download = `goldfren_vehicles_${vehicleType}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(download), 1000);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const loading = filterChanged || query.isPending || rejectedPage;
  const empty = !query.data?.data.length;
  const busy = query.isPlaceholderData || query.isFetching;
  const reset = () => {
    setSelection({ scope, rows: emptySelection });
    url.reset();
  };
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-200 bg-gray-50 px-3 py-3.5 sm:px-5 sm:py-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <CatalogFilters columns={filterable} filters={filters} hasActiveFilter={Boolean(filterKey)} onChange={url.setFilters} onReset={reset} />
        </div>
        <div>
          <Button variant="outline" disabled={loading || busy || query.isError || empty || exporting} onClick={exportFiltered}>
            <FileText aria-hidden="true" />
            {t("datagrid.vehicle.export_filtered")}
          </Button>
          {exportError && <p role="alert" className="mt-2 text-sm text-red-800">{t("datagrid.export_failed")}</p>}
        </div>
      </div>
      {selected.size > 0 && (
        <CatalogSelection
          data={[...selected.values()]}
          category="vozidla"
          exportCategory="vozidla"
          columns={filterable}
          onClear={() => setSelection({ scope, rows: emptySelection })}
        />
      )}
      <div aria-busy={loading || busy || undefined} className="relative">
        {busy && !loading && <div role="status" aria-label={t("loading.data")} className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-red-600" />}
        <CatalogTable table={table} label={t("datagrid.vehicle.results")} busy={busy} isLoading={loading} failed={query.isError} />
        {loading ? <RouteLoading /> : query.isError ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => query.refetch()} />
        ) : empty ? (
          <div className="flex min-h-52 flex-col items-center justify-center gap-3 p-6 text-center">
            <SearchX aria-hidden="true" className="size-9 text-red-700" />
            <p className="font-semibold text-gray-900">{t("datagrid.no_results_found")}</p>
            {filterKey && <Button variant="outline" onClick={reset}>{t("datagrid.reset")}</Button>}
          </div>
        ) : null}
      </div>
      {!loading && !query.isError && (
        <CatalogPagination
          total={table.getRowCount()}
          pages={Math.max(1, table.getPageCount())}
          page={currentPage}
          pageSize={pageSize}
          displayedPage={query.data.page}
          onPageChange={url.setPage}
          onPageSizeChange={url.setPageSize}
        />
      )}
    </div>
  );
}
