import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/shadcn/button";
import { NativeSelect } from "../../ui/shadcn/native-select";

const pageSizes = [10, 25, 50, 100];

function pageNumbers(current, total) {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  if (current <= 2) return [1, 2, 3, "end", total];
  if (current >= total - 1) return [1, "start", total - 2, total - 1, total];
  return [
    1,
    ...(current > 3 ? ["start"] : []),
    current - 1, current, current + 1,
    ...(current < total - 2 ? ["end"] : []),
    total,
  ];
}

export function CatalogPageSize({ pageSize, onChange }) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="flex items-center gap-2 text-sm text-gray-700">
      <label htmlFor={id}>{t("datagrid.page_size")}</label>
      <NativeSelect id={id} className="h-10 sm:text-sm" value={pageSize} onChange={(event) => onChange(Number(event.target.value))}>
        {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
      </NativeSelect>
    </div>
  );
}

export function CatalogPagination({
  listAll, total, pages, page, pageSize, displayedPage, displayedPageSize = pageSize, disabled = false, onPageChange,
}) {
  const { t } = useTranslation();
  const format = (count) => t("datagrid.count", { count });
  const start = Math.min((displayedPage - 1) * displayedPageSize + 1, total);
  const end = Math.min(displayedPage * displayedPageSize, total);

  return (
    <div className="flex flex-col gap-3 bg-gray-50 px-3 py-3.5 text-sm sm:px-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
      <span className="text-gray-700" aria-live="polite">
        {total === 0 ? t("datagrid.nothing_to_display") : listAll ? (
          <>{t("datagrid.all_entries")} <strong className="text-gray-900">{format(total)}</strong></>
        ) : (
          <>
            {t("datagrid.showing")} <strong className="text-gray-900">{format(start)}–{format(end)}</strong>
            {" "}{t("datagrid.of")} <strong className="text-gray-900">{format(total)}</strong> {t("datagrid.entries")}
          </>
        )}
      </span>

      {!listAll && pages > 1 && (
        <nav aria-label={t("datagrid.pagination")} className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label={t("datagrid.previous_page")} disabled={disabled || page === 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft />
          </Button>
          <span className="min-w-16 px-1 text-center text-gray-700 sm:hidden" aria-current="page">{page} / {pages}</span>
          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers(page, pages).map((number) => typeof number === "number" ? (
              <Button
                key={number}
                variant={number === page ? "default" : "outline"}
                size="sm"
                disabled={disabled}
                className="min-w-9 px-2"
                aria-label={t("datagrid.page_number", { page: number })}
                aria-current={number === page ? "page" : undefined}
                onClick={() => onPageChange(number)}
              >
                {number}
              </Button>
            ) : <span key={number} aria-hidden="true" className="px-1 text-gray-600">…</span>)}
          </div>
          <Button variant="outline" size="icon-sm" aria-label={t("datagrid.next_page")} disabled={disabled || page === pages} onClick={() => onPageChange(page + 1)}>
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
