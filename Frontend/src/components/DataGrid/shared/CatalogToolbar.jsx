import { CatalogPageSize } from "./CatalogPagination";

export default function CatalogToolbar({ filters, pageSize, onPageSizeChange, children }) {
  return (
    <div data-slot="catalog-toolbar" className="flex flex-wrap items-start gap-3 border-b border-gray-200 bg-gray-50 px-3 py-3 sm:px-4">
      <div className="min-w-0 flex-[1_1_26rem]">{filters}</div>
      {(onPageSizeChange || children) && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {onPageSizeChange && <CatalogPageSize pageSize={pageSize} onChange={onPageSizeChange} />}
          {children}
        </div>
      )}
    </div>
  );
}
