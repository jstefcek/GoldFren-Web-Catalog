import { useState } from "react";
import {
  createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_text, tableFeatures, useTable,
} from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { Card } from "../ui/shadcn/card";
import { CatalogTable } from "../DataGrid/shared/CatalogTable";
import { RequestError, RouteLoading } from "../../utils/RouteState";

const emptyRows = [];
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
});

export function AdminReportTable({ title, description, data, columns, loading = false, error, onRetry, children }) {
  const { t } = useTranslation();
  const [sorting, setSorting] = useState([]);
  const table = useTable({
    features,
    data: data ?? emptyRows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    enableMultiSort: false,
  });

  return (
    <Card className="flex flex-col overflow-hidden">
      <header className="px-4 py-4 sm:px-5">
        <h2 className="text-lg font-semibold text-gray-950">{title}</h2>
        {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
      </header>
      <div className="border-t border-gray-200">
        {loading ? <RouteLoading /> : error ? (
          <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={onRetry} />
        ) : data?.length ? (
          <CatalogTable table={table} label={title} />
        ) : <p className="p-5 text-sm text-gray-600">{t("datagrid.nothing_to_display")}</p>}
      </div>
      {children && <div className="mt-auto">{children}</div>}
    </Card>
  );
}
