import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { catalogRows, readCatalogCollection, readCatalogPage, useCatalogRead } from "./UseCatalogQuery";

const pageSizes = [10, 25, 50, 100];
const emptyFilters = [{ id: 0, column: "all", value: "" }];

// Keep the existing filter groups shareable without mixing them with the search form filters.
function parseFilters(value) {
  try {
    const filters = JSON.parse(value);
    if (!Array.isArray(filters) || filters.length === 0) return emptyFilters;
    return filters.flatMap((filter, id) =>
      Array.isArray(filter) && filter.length === 2 && filter.every((field) => typeof field === "string")
        ? [{ id, column: filter[0], value: filter[1] }]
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
  const ordering = enabled ? params.get("sort") || "" : "";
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

function getServerSort(category, column) {
  if (category === "vehicles") return column === "vyrobce" ? "vyrobce" : null;
  if (column === "cislo_dilu") return column;
  const sortFields = {
    adaptery: { prumer: "prumer", roztec_brzdice: "roztec_brzdic" },
    brzdice: { pocet_pistku: "pocet_pistku" },
    kotouce: { vnejsi_prumer: "od", tloustka: "thk" },
    pumpy: { prumer: "prumer" },
  };
  return sortFields[category]?.[column];
}

export function usePublicGrid({ path, category, filters, searchFilters, page, pageSize, sortColumn, sortDirection }) {
  const activeFilters = JSON.stringify(searchFilters
    .filter(({ value }) => value.trim())
    .map(({ column, value }) => [column, value.trim()]));
  const [debouncedFilters, setDebouncedFilters] = useState(activeFilters);

  useEffect(() => {
    if (!path || activeFilters === debouncedFilters) return;
    const timeout = setTimeout(() => setDebouncedFilters(activeFilters), 350);
    return () => clearTimeout(timeout);
  }, [path, activeFilters, debouncedFilters]);

  const serverSort = getServerSort(category, sortColumn);
  // Preserve multi-column matching and sorts that the v2 listing does not expose yet.
  const singleFilter = JSON.parse(debouncedFilters);
  const partNumber = category !== "vehicles" && singleFilter.length === 1 && singleFilter[0][0] === "cislo_dilu"
    ? singleFilter[0][1] : undefined;
  const collection = (singleFilter.length > 0 && !partNumber) || Boolean(sortColumn && !serverSort);
  const isDebouncing = path && activeFilters !== debouncedFilters;
  const ordering = serverSort ? `${sortDirection === "desc" ? "-" : ""}${serverSort}`
    : category === "vehicles" ? "vyrobce" : undefined;
  const pageFilters = { ...filters, cislo_dilu: partNumber, page_size: pageSize, ordering };
  const query = useCatalogRead(path, {
    params: collection ? { ...filters, collection: true } : { ...pageFilters, page },
    // Reuse the previous page only within the same result set.
    placeholderData: (previous, previousQuery) => {
      if (!previous?.data || collection || previousQuery?.queryKey[3] !== path) return undefined;
      const { page: previousPage, ...previousFilters } = previousQuery.queryKey[4];
      const keys = new Set([...Object.keys(previousFilters), ...Object.keys(pageFilters)]);
      return previousPage !== page && [...keys].every((key) => previousFilters[key] === pageFilters[key])
        ? previous : undefined;
    },
    enabled: !isDebouncing,
    read: (endpoint, { params, signal }) => {
      const { collection, ...requestParams } = params;
      return collection
        ? readCatalogCollection(endpoint, { params: requestParams, signal })
        : readCatalogPage(endpoint, { params: requestParams, signal });
    },
  });
  const rows = useMemo(() => {
    const data = collection ? query.data : query.data?.data;
    return data ? catalogRows(data, category) : [];
  }, [category, collection, query.data]);

  return {
    ...query,
    rows,
    pagination: collection ? null : query.data,
    isLoading: Boolean(path && (isDebouncing || query.isPending)),
  };
}
