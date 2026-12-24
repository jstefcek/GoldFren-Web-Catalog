import { useEffect, useMemo, useState } from "react";
import {
  functionalUpdate,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { useGridUrl, usePublicGrid } from "../../../hooks/UsePublicGrid";
import { useAdminGrid } from "../../../hooks/UseAdminCatalogQuery";
import { RequestError, RouteLoading } from "../../../utils/RouteState";
import { columnsConfig } from "../Column_Config";
import { TextTruncate } from "../ui/Custom_TextTruncate";
import { CustomImageViewer } from "../../ui/Custom_ImageViewer";
import { Button } from "../../ui/shadcn/button";
import { CatalogTable } from "./CatalogTable";
import { CatalogColumns } from "./CatalogColumns";
import { CatalogFilters } from "./CatalogFilters";
import { CatalogPagination } from "./CatalogPagination";
import { CatalogSelection } from "./CatalogSelection";

const emptyFilters = [{ id: 0, column: "all", value: "" }];
const emptyRows = [];

const getRowId = (row) => row.row_id ?? [
  row.id ?? row.kod, row.cislo_dilu, row.vozidlo ?? row.oznaceni_vozidla, row.pozice,
].join(":");

const normalize = (value) => String(value ?? "").toLowerCase();

function matchTerms(row, column, terms) {
  const value = normalize(row.getValue(column));
  return terms.some((term) => value.includes(term));
}

function sortValues(first, second, column) {
  const a = normalize(first.getValue(column));
  const b = normalize(second.getValue(column));
  if (a && b && Number.isFinite(Number(a)) && Number.isFinite(Number(b))) return Number(a) - Number(b);
  return a < b ? -1 : a > b ? 1 : 0;
}

function CatalogCell({ category, config, row, value, t }) {
  if ((config.type === "image" || config.type === "vector") && value) {
    return (
      <div className="flex min-w-20 items-center justify-center">
        <CustomImageViewer
          src={value}
          alt={t(config.label)}
          fullSize
          className="size-20 max-w-20 object-contain"
        />
      </div>
    );
  }
  if (config.link) {
    const id = row.id ?? row.kod;
    const detailUrl = category === "kotouce" && row.varianta_kod
      ? `/kotouce/variants/${row.varianta_kod}`
      : `/${category}/${id}`;
    return (
      <Link to={detailUrl} className="whitespace-nowrap rounded-sm font-semibold text-red-700 underline-offset-4 hover:text-red-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600">
        {value ?? `${category}/${id}`}
      </Link>
    );
  }
  if (config.useTruncation) {
    return <TextTruncate text={value} maxRows={config.maxRows || 3} />;
  }
  return value ?? <span className="text-gray-500">—</span>;
}

const isSearchable = (column) => column.searchable !== false && Boolean(column.label);

function canHideColumn(column, index) {
  return !column.link && (index !== 0 || column.type === "image" || column.type === "vector");
}

function catalogColumns(config, category, t, selectable, renderCell) {
  return [
    ...(selectable ? [{ id: "select", enableSorting: false, enableGlobalFilter: false, enableHiding: false }] : []),
    ...config.map((column, index) => ({
      accessorKey: column.key,
      header: t(column.label || column.buttonLabel || "datagrid.actions"),
      enableSorting: Boolean(column.sortable),
      enableHiding: canHideColumn(column, index),
      enableGlobalFilter: isSearchable(column),
      filterFn: matchTerms,
      sortingFn: sortValues,
      cell: ({ row, getValue }) => {
        const value = getValue();
        const rendered = renderCell?.(row.original, column, value);
        return rendered === undefined
          ? <CatalogCell category={category} config={column} row={row.original} value={value} t={t} />
          : rendered;
      },
    })),
  ];
}

export default function CatalogGridRoute(props) {
  const { pathname } = useLocation();
  return <CatalogGrid key={`${pathname}:${props.catalogPath || props.category}:${props.apiCategory || ""}`} {...props} />;
}

function CatalogGrid({
  category, apiCategory, catalogPath, filters, apiData, listAll = false, emptyState,
  admin, columns: configuredColumns, revision, label, defaultPageSize = 10, selectable = true, renderCell, exportCategory,
}) {
  "use no memo"; // TanStack Table v8 exposes a mutable table instance.
  const { t } = useTranslation();
  const url = useGridUrl(Boolean(catalogPath), defaultPageSize);
  const [localFilters, setLocalFilters] = useState(emptyFilters);
  const [localOrdering, setLocalOrdering] = useState("");
  const [localPagination, setLocalPagination] = useState({ pageSize: defaultPageSize, pageIndex: 0 });
  const [selection, setSelection] = useState({ filters: "", rows: new Map() });

  const config = configuredColumns || columnsConfig[apiCategory] || columnsConfig[category] || emptyRows;
  const preferenceKey = `goldfren.catalog.columns.${exportCategory || apiCategory || category}`;
  // Restore visible columns for this type of catalog table.
  const [columnVisibility, setColumnVisibility] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(preferenceKey));
      return Object.fromEntries(config.flatMap((column, index) =>
        stored?.[column.key] === false && canHideColumn(column, index)
          ? [[column.key, false]] : []
      ));
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(columnVisibility));
    } catch {
      // Keep the current table usable when browser storage is unavailable.
    }
  }, [columnVisibility, preferenceKey]);
  const searchableColumns = useMemo(() => config.filter(isSearchable), [config]);
  const rawFilters = catalogPath ? url.filters : localFilters;
  const searchFilters = useMemo(() => rawFilters.map((filter) =>
    filter.column === "all" || searchableColumns.some(({ key }) => key === filter.column)
      ? filter
      : { ...filter, column: "all" }
  ), [rawFilters, searchableColumns]);
  const ordering = catalogPath ? url.ordering : localOrdering;
  const sortColumn = config.find(({ key, sortable }) => sortable && key === ordering.replace(/^-/, ""))?.key;
  const sortDirection = ordering.startsWith("-") ? "desc" : "asc";
  const sorting = useMemo(() => sortColumn ? [{ id: sortColumn, desc: sortDirection === "desc" }] : [], [sortColumn, sortDirection]);
  const pagination = catalogPath ? { pageSize: url.pageSize, pageIndex: url.currentPage - 1 } : localPagination;
  const { pageSize, pageIndex } = pagination;

  // Keep the existing AND between columns and OR between terms in the same column.
  const groups = useMemo(() => {
    const terms = new Map();
    for (const { column, value } of searchFilters) {
      const term = normalize(value).trim();
      if (term) terms.set(column, [...(terms.get(column) || []), term]);
    }
    return terms;
  }, [searchFilters]);
  const columnFilters = useMemo(() => [...groups]
    .filter(([id]) => id !== "all").map(([id, value]) => ({ id, value })), [groups]);
  const filterScope = JSON.stringify([[...groups], revision]);
  const selectionRows = selection.filters === filterScope ? selection.rows : new Map();
  // Forget selections when returning to the table with different URL filters.
  if (selection.filters !== filterScope) setSelection({ filters: filterScope, rows: selectionRows });
  const rowSelection = Object.fromEntries([...selectionRows.keys()].map((id) => [id, true]));

  const publicQuery = usePublicGrid({
    path: catalogPath, category: category.endsWith("_vozidla") ? "vehicles" : category,
    filters, searchFilters, page: pageIndex + 1, pageSize, sortColumn, sortDirection,
  });
  const privateQuery = useAdminGrid({
    listing: admin, searchFilters, page: pageIndex + 1, pageSize, sortColumn, sortDirection,
  });
  const remote = Boolean(catalogPath || admin);
  const query = admin ? privateQuery : publicQuery;
  const data = remote ? query.rows : apiData ?? emptyRows;
  const serverPage = query.pagination;
  const busy = Boolean(remote && (query.isPlaceholderData || (admin && query.isFetching && !query.isLoading)));
  const loading = Boolean(remote && query.isLoading);
  const failed = Boolean(remote && query.isError);
  const columns = useMemo(() => catalogColumns(config, category, t, selectable, renderCell), [config, category, t, selectable, renderCell]);

  const onSortingChange = (updater) => {
    const [next] = functionalUpdate(updater, sorting);
    const value = next ? `${next.desc ? "-" : ""}${next.id}` : "";
    if (catalogPath) url.setOrdering(value);
    else {
      setLocalOrdering(value);
      setLocalPagination((previous) => ({ ...previous, pageIndex: 0 }));
    }
  };

  const onPaginationChange = (updater) => {
    const next = functionalUpdate(updater, pagination);
    if (!catalogPath) setLocalPagination(next);
    else if (next.pageSize !== pageSize) url.setPageSize(next.pageSize);
    else url.setPage(next.pageIndex + 1);
  };

  // Read just the requested API page when the backend can apply the current sort and filters.
  // eslint-disable-next-line react-hooks/incompatible-library -- The table is used directly without React Compiler memoization.
  const table = useReactTable({
    data, columns, getRowId,
    state: { sorting, pagination, rowSelection, columnVisibility, columnFilters, globalFilter: groups.get("all") },
    globalFilterFn: matchTerms,
    getColumnCanGlobalFilter: (column) => column.columnDef.enableGlobalFilter === true,
    onSortingChange,
    onPaginationChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      const next = functionalUpdate(updater, rowSelection);
      const visibleRows = table.getCoreRowModel().rowsById;
      const selected = new Map();
      for (const id of Object.keys(next)) {
        const original = visibleRows[id]?.original ?? selectionRows.get(id);
        if (next[id] && original) selected.set(id, original);
      }
      setSelection({ filters: filterScope, rows: selected });
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualFiltering: Boolean(serverPage),
    manualSorting: Boolean(serverPage),
    manualPagination: listAll || Boolean(serverPage),
    rowCount: serverPage?.count,
    enableMultiSort: false,
    enableSortingRemoval: false,
    sortDescFirst: false,
    autoResetPageIndex: false,
    enableRowSelection: selectable,
  });

  // Recover saved URLs that point past the last page after catalog changes.
  const pageCount = Math.max(1, table.getPageCount());
  const rejectedPage = pageIndex > 0 && Boolean(query.error?.detail?.page);
  const clampedPage = !loading && !failed && !busy && !listAll && pageIndex >= pageCount;
  if ((rejectedPage || clampedPage) && !catalogPath) {
    setLocalPagination((previous) => ({ ...previous, pageIndex: rejectedPage ? 0 : pageCount - 1 }));
  }
  const setUrlPage = url.setPage;
  useEffect(() => {
    if (rejectedPage && catalogPath) setUrlPage(1, true);
    else if (clampedPage && catalogPath) setUrlPage(pageCount, true);
  }, [catalogPath, clampedPage, pageCount, rejectedPage, setUrlPage]);

  const reset = () => {
    setSelection({ filters: filterScope, rows: new Map() });
    if (catalogPath) url.reset();
    else {
      setLocalFilters(emptyFilters);
      setLocalOrdering("");
      setLocalPagination((previous) => ({ ...previous, pageIndex: 0 }));
    }
  };
  const filter = (next) => {
    if (catalogPath) url.setFilters(next);
    else {
      setLocalFilters(next);
      setLocalPagination((previous) => ({ ...previous, pageIndex: 0 }));
    }
  };

  const rows = table.getRowModel().rows;
  const isLoading = loading || rejectedPage || clampedPage;

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-gray-200 bg-gray-50 px-3 py-3.5 sm:px-5 sm:py-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <CatalogFilters columns={searchableColumns} filters={searchFilters} hasActiveFilter={groups.size > 0} onChange={filter} onReset={reset} />
        </div>
        <CatalogColumns
          columns={table.getAllLeafColumns().map((column) => ({
            id: column.id,
            label: column.columnDef.header,
            canHide: column.getCanHide(),
            visible: column.getIsVisible(),
          }))}
          onToggle={(id, visible) => table.getColumn(id).toggleVisibility(visible)}
          onReset={() => table.resetColumnVisibility(true)}
        />
      </div>
      {selectionRows.size > 0 && (
        <CatalogSelection
          data={[...selectionRows.values()]}
          category={category}
          exportCategory={exportCategory}
          columns={config.filter(({ label }) => label)}
          onClear={() => setSelection({ filters: filterScope, rows: new Map() })}
        />
      )}

      <div aria-busy={isLoading || busy || undefined} className="relative">
        {busy && <div role="status" aria-label={t("loading.data")} className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-red-600" />}
        <CatalogTable table={table} label={label || t("datagrid.catalog_results")} busy={busy} isLoading={isLoading} failed={failed} />
        {isLoading ? (
          <RouteLoading />
        ) : failed ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={() => query.refetch()} />
        ) : !rows.length ? (
          emptyState || (
            <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center">
              <SearchX aria-hidden="true" className="mb-1 size-9 text-red-700" />
              <p className="font-semibold text-gray-900">{t("datagrid.no_results_found")}</p>
              {groups.size > 0 && (
                <Button variant="outline" size="sm" onClick={reset}>{t("datagrid.reset")}</Button>
              )}
            </div>
          )
        ) : null}
      </div>
      {!isLoading && !failed && (
        <CatalogPagination
          listAll={listAll}
          total={table.getRowCount()}
          pages={pageCount}
          page={pageIndex + 1}
          pageSize={pageSize}
          displayedPage={serverPage?.page ?? pageIndex + 1}
          onPageChange={(next) => table.setPageIndex(next - 1)}
          onPageSizeChange={table.setPageSize}
        />
      )}
    </div>
  );
}
