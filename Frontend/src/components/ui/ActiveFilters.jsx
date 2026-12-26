import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "./shadcn/button";

export default function ActiveFilters({ items, onRemove }) {
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <ul aria-label={t("datagrid.active_filters")} className="flex flex-wrap gap-2 border-b border-gray-200 bg-white px-4 py-3 sm:px-5">
      {items.map(({ key, label, value }) => (
        <li key={key} className="min-w-0 max-w-full">
          <Button
            variant="outline"
            size="sm"
            className="max-w-full rounded-full border-red-100 bg-red-50 px-3 text-red-900 hover:bg-red-100"
            aria-label={`${t("datagrid.remove_filter")} · ${label} · ${value}`}
            onClick={() => onRemove(key)}
          >
            <span className="truncate">{label} · {value}</span><X aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
