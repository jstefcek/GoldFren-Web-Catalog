import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { catalogRows, readCatalogPage, useCatalogRead } from "./UseCatalogQuery";
import { useGridFilterDebounce } from "./UseGridFilterDebounce";

const pageSizes = [10, 25, 50, 100];
const emptyFilters = [{ id: 0, column: "all", value: "" }];

// Keep saved brake-pad search URLs working after correcting the EBC column key.
const normalizeGridField = (field) => field.replace(/^(-?)konkurence_ebs$/, "$1konkurence_ebc");

// Keep the existing filter groups shareable without mixing them with the search form filters.
function parseFilters(value) {
  try {
    const filters = JSON.parse(value);
    if (!Array.isArray(filters) || filters.length === 0) return emptyFilters;
    return filters.flatMap((filter, id) =>
      Array.isArray(filter) && filter.length === 2 && filter.every((field) => typeof field === "string")
        ? [{ id, column: normalizeGridField(filter[0]), value: filter[1] }]
        : []
    );
  } catch {
    return emptyFilters;
  }
}

export function useGridUrl(enabled, defaultPageSize = 10) {
  const [params, setParams] = useSearchParams();
  const encoded = enabled ? params.get("filters") : null;
  const filters = useMemo(() => {
    const parsed = parseFilters(encoded);
    return parsed.length ? parsed : emptyFilters;
  }, [encoded]);
  const ordering = enabled ? normalizeGridField(params.get("sort") || "") : "";
  const requestedSize = Number(params.get("size"));
  const requestedPage = Number(params.get("page"));

  const update = useCallback((values, replace = false) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace, preventScrollReset: true });
  }, [setParams]);
  const setPage = useCallback((page, replace) => update({ page: page === 1 ? null : page }, replace), [update]);

  return {
    filters,
    ordering,
    pageSize: enabled && pageSizes.includes(requestedSize) ? requestedSize : defaultPageSize,
    currentPage: enabled && Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 2 ** 31 - 1
      ? requestedPage : 1,
    setFilters: (next) => update({ filters: JSON.stringify(next.map(({ column, value }) => [column, value])), page: null }, true),
    setPage,
    setPageSize: (size) => update({ size: size === defaultPageSize ? null : size, page: null }),
    setOrdering: (sort) => update({ sort, page: null }),
    reset: () => update({ filters: null, sort: null, page: null }),
  };
}

const gridFields = {
  adaptery: { roztec_brzdice: "roztec_brzdic" },
  desticky: { material_text: "material" },
  kotouce: { typ: "typ_nazev", vnejsi_prumer: "od", roztecny_prumer: "hd", vnitrni_prumer: "id", tloustka: "thk" },
  vehicles: { kategorie: "kategorie_nazev", subkategorie: "subkategorie_nazev", pozice: "pozice_nazev" },
};

export function usePublicGrid({ path, category, filters, searchFilters, page, pageSize, sortColumn, sortDirection }) {
  const field = (column) => gridFields[category]?.[column] ?? column;
  const terms = searchFilters.flatMap(({ column, value }) =>
    value.trim() ? [[field(column), value.trim().slice(0, 255)]] : []
  );
  const { applied, waiting } = useGridFilterDebounce(terms.length ? JSON.stringify(terms) : "", Boolean(path));
  const ordering = sortColumn ? `${sortDirection === "desc" ? "-" : ""}${field(sortColumn)}`
    : category === "vehicles" ? "vyrobce" : undefined;
  const query = useCatalogRead(path, {
    params: { ...filters, grid_filters: applied || undefined, page_size: pageSize, ordering, page },
    enabled: !waiting,
    keepPage: true,
    read: readCatalogPage,
  });
  const rows = useMemo(() => query.data ? catalogRows(query.data.data, category) : [], [category, query.data]);

  return {
    ...query,
    rows,
    pagination: query.data,
    isLoading: Boolean(path && !query.data && (waiting || query.isPending)),
    isUpdating: waiting || query.isPlaceholderData,
    isError: !waiting && query.isError,
  };
}
