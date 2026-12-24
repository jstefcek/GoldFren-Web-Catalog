import { Plus, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import { Input } from "../../ui/shadcn/input";
import { NativeSelect } from "../../ui/shadcn/native-select";

const maxFiltersPerColumn = 5;

export function CatalogFilters({ columns, filters, onChange, onReset, hasActiveFilter }) {
  const { t } = useTranslation();
  const canAdd = filters.length < columns.length * maxFiltersPerColumn && filters.at(-1)?.value.trim();

  const updateFilter = (id, fields) => {
    onChange(filters.map((filter) => filter.id === id ? { ...filter, ...fields } : filter));
  };

  return (
    <div className="flex flex-col gap-2.5">
      {filters.map((filter, index) => {
        const usedColumns = filters.reduce((counts, item) => {
          if (item.id !== filter.id) counts.set(item.column, (counts.get(item.column) ?? 0) + 1);
          return counts;
        }, new Map());

        return (
          <div key={filter.id} className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
            <NativeSelect
              aria-label={t("datagrid.filter_column")}
              wrapperClassName="w-full sm:w-50 sm:shrink-0"
              value={filter.column}
              onChange={(event) => updateFilter(filter.id, { column: event.target.value })}
            >
              <option value="all">{t("datagrid.all_columns")}</option>
              {columns
                .filter(({ key }) => (usedColumns.get(key) ?? 0) < maxFiltersPerColumn || filter.column === key)
                .map(({ key, label }) => <option key={key} value={key}>{t(label)}</option>)}
            </NativeSelect>
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
              <Input
                aria-label={index === 0 ? t("datagrid.search_data") : t("datagrid.search_term", { index: index + 1 })}
                placeholder={t("datagrid.search_placeholder")}
                value={filter.value}
                maxLength={255}
                className="pl-9"
                onChange={(event) => updateFilter(filter.id, { value: event.target.value })}
              />
            </div>
            {filters.length > 1 && (
              <Button
                variant="outline"
                size="icon"
                aria-label={t("datagrid.remove_filter", { index: index + 1 })}
                onClick={() => onChange(filters.filter(({ id }) => id !== filter.id))}
              >
                <X />
              </Button>
            )}
          </div>
        );
      })}
      {(canAdd || hasActiveFilter) && (
        <div className="flex flex-wrap gap-2">
          {canAdd && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onChange([...filters, { id: Math.max(...filters.map(({ id }) => id)) + 1, column: "all", value: "" }])}
            >
              <Plus />
              {t("datagrid.add_filter")}
            </Button>
          )}
          {hasActiveFilter && (
            <Button variant="ghost" size="sm" className="text-red-700" onClick={onReset}>
              <X />
              {t("datagrid.reset")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
