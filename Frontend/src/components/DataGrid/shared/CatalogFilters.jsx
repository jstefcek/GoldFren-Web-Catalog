import { startTransition, useEffect, useEffectEvent, useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import { Input } from "../../ui/shadcn/input";
import { NativeSelect } from "../../ui/shadcn/native-select";

const maxFiltersPerColumn = 5;
const filterDelay = 100;

function sameFilters(first, second) {
  return first.length === second.length && first.every(({ column, value }, index) =>
    column === second[index].column && value === second[index].value
  );
}

export function CatalogFilters({ columns, filters: appliedFilters, onChange, onReset, local = false }) {
  const { t } = useTranslation();
  const options = useMemo(() => columns.map(({ key, label }) => (
    <option key={key} value={key}>{t(label)}</option>
  )), [columns, t]);
  const [draft, setDraft] = useState(null);
  if (draft && draft.base !== appliedFilters) {
    // A URL update from this toolbar can arrive after the next keystroke.
    setDraft(draft.waiting && draft.committed && sameFilters(draft.committed, appliedFilters)
      ? { ...draft, base: appliedFilters, committed: null }
      : null);
  }
  const pending = draft?.waiting ? draft.filters : null;
  const filters = draft?.filters ?? appliedFilters;
  const hasActiveFilter = filters.some(({ value }) => value.trim());
  const canAdd = filters.length < columns.length * maxFiltersPerColumn && filters.at(-1)?.value.trim();
  const commit = (next) => {
    setDraft({ base: appliedFilters, filters: next, waiting: false, committed: next });
    // Let typing interrupt local filtering without waiting for the network debounce.
    if (local) startTransition(() => onChange(next));
    else onChange(next);
  };
  const commitDraft = useEffectEvent((next) => {
    if (pending === next) commit(next);
  });

  // Keep the text input responsive without navigating or updating the table on every keystroke.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => commitDraft(pending), filterDelay);
    return () => clearTimeout(timer);
  }, [pending]);

  const updateFilter = (id, fields, wait = false) => {
    const next = filters.map((filter) => filter.id === id ? { ...filter, ...fields } : filter);
    if (wait && !local) setDraft({ base: appliedFilters, filters: next, waiting: true, committed: draft?.committed });
    else commit(next);
  };
  const usedColumns = new Map();
  for (const { column } of filters) usedColumns.set(column, (usedColumns.get(column) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-2.5">
      {filters.map((filter, index) => (
        <div key={filter.id} className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap">
          <NativeSelect
            aria-label={t("datagrid.filter_column")}
            wrapperClassName="w-full sm:w-50 sm:shrink-0"
            value={filter.column}
            onChange={(event) => updateFilter(filter.id, { column: event.target.value })}
          >
            <option value="all">{t("datagrid.all_columns")}</option>
            {options.filter(({ key }) => (usedColumns.get(key) ?? 0) < maxFiltersPerColumn || filter.column === key)}
          </NativeSelect>
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
            <Input
              aria-label={index === 0 ? t("datagrid.search_data") : t("datagrid.search_term", { index: index + 1 })}
              placeholder={t("datagrid.search_placeholder")}
              value={filter.value}
              maxLength={255}
              className="pl-9"
              onChange={(event) => {
                const value = event.target.value;
                const wait = value.trim() && event.nativeEvent.inputType !== "insertFromPaste";
                updateFilter(filter.id, { value }, wait);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing && pending) {
                  event.preventDefault();
                  commit(pending);
                }
              }}
            />
          </div>
          {filters.length > 1 && (
            <Button
              variant="outline"
              size="icon"
              aria-label={t("datagrid.remove_filter", { index: index + 1 })}
              onClick={() => commit(filters.filter(({ id }) => id !== filter.id))}
            >
              <X />
            </Button>
          )}
        </div>
      ))}
      {(canAdd || hasActiveFilter) && (
        <div className="flex flex-wrap gap-2">
          {canAdd && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => commit([...filters, { id: Math.max(...filters.map(({ id }) => id)) + 1, column: "all", value: "" }])}
            >
              <Plus />
              {t("datagrid.add_filter")}
            </Button>
          )}
          {hasActiveFilter && (
            <Button variant="ghost" size="sm" className="text-red-700" onClick={() => { setDraft(null); onReset(); }}>
              <X />
              {t("datagrid.reset")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
