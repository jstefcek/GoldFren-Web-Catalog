import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../services/authContext";
import { catalogApi, requestJson, retryRead } from "../services/apiClient";
import { encodeGridFilters, keepCatalogPage, readCatalogCollection, readCatalogPage } from "./UseCatalogQuery";

export function useAdminCatalogRead(path, {
  scope = [], params, enabled = true, read = requestJson, keepPage = false, staleTime = 30_000,
} = {}) {
  const { userInfo, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const token = userInfo?.access_token;
  const queryScope = ["catalog", "private", ...scope, userInfo?.raw.user.id, i18n.resolvedLanguage, path];
  const query = useQuery({
    queryKey: [...queryScope, params],
    queryFn: ({ signal }) => read(path, { params, signal, token }),
    enabled: Boolean(path && token && enabled),
    placeholderData: keepPage ? keepCatalogPage(queryScope) : undefined,
    staleTime,
    retry: retryRead,
  });

  useEffect(() => {
    if (path && token && query.error?.status === 401) logout(t("login_screen.session_expired"), pathname + search + hash);
  }, [hash, logout, path, pathname, query.error, search, t, token]);

  return query;
}

export function useVehicleManufacturers(category, current) {
  const { data } = useAdminCatalogRead(category ? catalogApi("vozidla/vyrobce/") : null, {
    scope: ["manufacturer-report", "options"],
    params: { kategorie: category },
    read: readCatalogCollection,
  });

  return useMemo(() => {
    const options = (data ?? []).map(({ kod, nazev }) => ({ id: kod, value: String(kod), label: nazev }));
    // Keep an existing unpublished manufacturer available in its original category.
    if (category && current?.vyrobce_label && Number(current.kategorie) === Number(category)
      && !options.some(({ value }) => value === String(current.vyrobce))) {
      options.unshift({ id: current.vyrobce, value: String(current.vyrobce), label: current.vyrobce_label });
    }
    return options;
  }, [category, current, data]);
}

const emptyRows = [];

export function useAdminGrid({ listing, searchFilters, page, pageSize, sortColumn, sortDirection }) {
  const { path, params, scope = [], fieldMap, mapRows } = listing ?? {};
  const gridFilters = useMemo(() => path ? encodeGridFilters(searchFilters, fieldMap) : undefined, [path, searchFilters, fieldMap]);

  const ordering = sortColumn ? `${sortDirection === "desc" ? "-" : ""}${fieldMap?.[sortColumn] ?? sortColumn}` : undefined;
  const query = useAdminCatalogRead(path, {
    scope,
    params: { ...params, grid_filters: gridFilters, ordering, page_size: pageSize, page },
    keepPage: true,
    read: readCatalogPage,
  });
  const { data: pagination, isPending, isPlaceholderData, isFetching, isError, error, refetch } = query;
  const data = pagination?.data;
  const rows = useMemo(() => data ? mapRows?.(data) ?? data : emptyRows, [mapRows, data]);

  return {
    rows,
    pagination,
    isLoading: isPending,
    isUpdating: isPlaceholderData || (isFetching && !isPending),
    isError,
    error,
    refetch,
  };
}
