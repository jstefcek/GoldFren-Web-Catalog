import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { requestJson, retryRead } from "../services/apiClient";
import { dataTransformers } from "./DataTransformers/DataTransformer";

const serverUrl = import.meta.env.VITE_API_URL || window.location.origin;

export function encodeGridFilters(filters, fieldMap) {
  const pairs = new Set();
  for (const { column, value } of filters) {
    const term = value.trim().slice(0, 255);
    if (term) pairs.add(JSON.stringify([fieldMap?.[column] ?? column, term]));
  }
  // Filter groups are order independent. Share cached pages for equivalent requests.
  return pairs.size ? `[${Array.from(pairs).sort().join(",")}]` : undefined;
}

export function keepCatalogPage(queryScope) {
  return (previous, previousQuery) => {
    const key = previousQuery?.queryKey;
    return key?.length === queryScope.length + 1
      && queryScope.every((value, index) => value === key[index])
      ? previous : undefined;
  };
}

export function useCatalogRead(path, {
  params, enabled = true, select, staleTime = 60_000, allowEmpty, read = requestJson, keepPage = false,
} = {}) {
  const { i18n } = useTranslation();
  const queryScope = ["catalog", "public", i18n.resolvedLanguage, path];
  return useQuery({
    queryKey: [...queryScope, params],
    queryFn: async ({ signal }) => {
      try {
        return await read(path, { params, signal });
      } catch (error) {
        if (error.status === 404 && allowEmpty !== undefined) return allowEmpty;
        throw error;
      }
    },
    enabled: Boolean(path && enabled),
    select,
    placeholderData: keepPage ? keepCatalogPage(queryScope) : undefined,
    staleTime,
    retry: retryRead,
  });
}

// Preserve the full v2 page envelope for grids that use server pagination.
export async function readCatalogPage(path, { params, signal, token }) {
  const page = await requestJson(path, { params, signal, token });
  if (!Array.isArray(page.data) || !Number.isInteger(page.count)) {
    throw new Error("Invalid catalog page");
  }
  return page;
}

// Load additional pages for controls that work on a complete, filtered collection.
export async function readCatalogCollection(path, { params, signal, token }) {
  const first = await readCatalogPage(path, { params: { ...params, page_size: 100, page: 1 }, signal, token });
  const rows = [...first.data];
  for (let page = 2; page <= first.total_pages; page++) {
    const next = await readCatalogPage(path, { params: { ...params, page_size: 100, page }, signal, token });
    rows.push(...next.data);
  }
  return rows;
}

export function useProductDetail(path, category) {
  return useCatalogRead(path, {
    staleTime: 120_000,
    select: dataTransformers[category],
  });
}

export function addMediaUrls(row, category) {
  return {
    ...row,
    obrazek: row.obrazek ? `${serverUrl}/GoldFren_Media/${category}/image/${row.obrazek}` : null,
    vektor: row.vektor ? `${serverUrl}/GoldFren_Media/${category}/vector/${row.vektor}` : null,
  };
}

// Map the list field names to the existing public table and export columns.
export function catalogRows(rows, category) {
  return rows.map((row) => {
    if (row.vozidlo !== undefined) {
      return {
        ...row,
        kategorie: row.kategorie_nazev,
        subkategorie: row.subkategorie_nazev,
        pozice: row.pozice_nazev,
      };
    }

    const item = addMediaUrls(row, category);
    item.id = row.kod;
    if (category === "desticky") item.material_text = row.material;
    if (category === "adaptery") item.roztec_brzdice = row.roztec_brzdic;
    if (category === "kotouce") {
      Object.assign(item, {
        typ: row.typ_nazev,
        vnejsi_prumer: row.od,
        roztecny_prumer: row.hd,
        vnitrni_prumer: row.id,
        tloustka: row.thk,
      });
    }
    return item;
  });
}
