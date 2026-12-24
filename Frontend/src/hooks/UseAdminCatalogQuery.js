import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../services/authContext";
import { catalogApi, requestJson, retryRead } from "../services/apiClient";
import { readCatalogCollection, readCatalogPage } from "./UseCatalogQuery";

export function useAdminCatalogRead(path, {
  scope = [], params, enabled = true, read = requestJson, placeholderData, staleTime = 30_000,
} = {}) {
  const { userInfo, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const token = userInfo?.access_token;
  const query = useQuery({
    queryKey: ["catalog", "private", ...scope, userInfo?.raw.user.id, i18n.resolvedLanguage, path, params],
    queryFn: ({ signal }) => read(path, { params, signal, token }),
    enabled: Boolean(path && token && enabled),
    placeholderData,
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
  const terms = searchFilters.flatMap(({ column, value }) =>
    value.trim() ? [[fieldMap?.[column] ?? column, value.trim().slice(0, 255)]] : []
  );
  const encoded = terms.length ? JSON.stringify(terms) : "";
  const [applied, setApplied] = useState(encoded);
  const waiting = Boolean(path && applied !== encoded);

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setApplied(encoded), 350);
    return () => clearTimeout(timer);
  }, [encoded, waiting]);

  const ordering = sortColumn ? `${sortDirection === "desc" ? "-" : ""}${fieldMap?.[sortColumn] ?? sortColumn}` : undefined;
  const pageFilters = { ...params, grid_filters: applied, ordering, page_size: pageSize };
  const query = useAdminCatalogRead(path, {
    scope,
    params: { ...pageFilters, page },
    enabled: !waiting,
    read: readCatalogPage,
    placeholderData: (previous, previousQuery) => {
      const previousParams = previousQuery?.queryKey.at(-1);
      return previousQuery?.queryKey.at(-2) === path && previousParams?.page !== page
        && Object.entries(pageFilters).every(([key, value]) => previousParams?.[key] === value)
        ? previous : undefined;
    },
  });
  const rows = useMemo(() => query.data ? mapRows?.(query.data.data) ?? query.data.data : emptyRows, [mapRows, query.data]);

  return { ...query, rows, pagination: query.data, isLoading: waiting || query.isPending };
}
