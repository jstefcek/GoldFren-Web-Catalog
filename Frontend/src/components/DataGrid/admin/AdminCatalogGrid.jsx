import { useCallback, useState } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../services/authContext";
import { useAdminCatalogRead } from "../../../hooks/UseAdminCatalogQuery";
import { addMediaUrls, catalogRows } from "../../../hooks/UseCatalogQuery";
import { catalogApi } from "../../../services/apiClient";
import { formatDateLong } from "../../../utils/utils";
import AlertDialog from "../../ui/Custom_AlertDialog";
import CustomEditDialog from "../../ui/Custom_EditDialog";
import { Button } from "../../ui/shadcn/button";
import { columnsConfig } from "../Column_Config";
import CatalogGrid from "../shared/CatalogGrid";

const fieldMaps = {
  adaptery: { roztec_brzdice: "roztec_brzdic" },
  desticky: { material_text: "material" },
  kotouce: { typ: "typ_nazev", vnejsi_prumer: "od", roztecny_prumer: "hd", vnitrni_prumer: "id", tloustka: "thk" },
};
const productColumns = Object.fromEntries(Object.keys(columnsConfig)
  .filter((category) => ["adaptery", "brzdice", "desticky", "kotouce", "hadicky", "pumpy", "prislusenstvi"].includes(category))
  .map((category) => [category, [...columnsConfig[category], {
    key: "publikovat", label: "datagrid.vehicle.publish", type: "boolean", sortable: true, filterable: true,
  }]]));
const rowMappers = Object.fromEntries(Object.keys(productColumns).map((category) => [category, (rows) => catalogRows(rows, category)]));
const materialParts = ["plech_a", "plech_b", "izolator_a", "izolator_b", "segment_a", "segment_b"];

function editableProduct(row, category) {
  const product = addMediaUrls(row, category);
  if (category === "adaptery") product.roztec_brzdice = row.roztec_brzdic;
  if (category === "kotouce") {
    Object.assign(product, {
      vnejsi_prumer: row.od, roztecny_prumer: row.hd, vnitrni_prumer: row.id, tloustka: row.thk,
    });
  }
  if (category === "desticky") {
    product.material_text = row.material;
    for (const part of materialParts) {
      for (const field of ["material", "tloustka", "matrice"]) {
        product[`material_${part}_${field}`] = row[`${part}_${field}`];
      }
    }
  }
  return product;
}

function ProductEditor({ category, id, ...editor }) {
  const [record, setRecord] = useState(null);
  const query = useAdminCatalogRead(catalogApi(`${category}/admin/${id}/`), {
    scope: ["admin-list", category, "detail"], staleTime: 0,
  });
  // Keep the loaded values stable while the record is being edited.
  if (!record && query.data && !query.isFetching && !query.isError) setRecord(editableProduct(query.data, category));
  return <CustomEditDialog category={category} rowData={record} loadingError={query.error} onRetry={query.refetch} {...editor} />;
}

export default function AdminCatalogGrid({ category, group, label, dialogTitle, selectable = true, canEditRows = true }) {
  const { userInfo } = useAuth();
  const { t } = useTranslation();
  const [record, setRecord] = useState(null);
  const [notice, setNotice] = useState(null);
  const [revision, setRevision] = useState(0);
  const product = Boolean(productColumns[category]);
  const endpoint = category === "users" ? "users/" : category === "vyrobce" ? "vozidla/vyrobce/admin/" : `${category}/admin/`;

  const renderCell = useCallback((row, column, value) => {
    if (column.link) {
      if (!canEditRows) return value;
      return (
        <Button variant="ghost" size="sm" className="-ml-2.5 font-semibold text-red-700" onClick={() => setRecord(row)}>
          {value ?? row.id ?? row.kod}
        </Button>
      );
    }
    if (column.key === "publikovat" && typeof value === "boolean") {
      const Icon = value ? ShieldCheck : ShieldOff;
      return (
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${value ? "text-green-800" : "text-gray-600"}`}>
          <Icon aria-hidden="true" className="size-4" />
          {t(value ? "datagrid.vehicle.published" : "datagrid.vehicle.unpublished")}
        </span>
      );
    }
    if (typeof value === "boolean") return t(value ? "datagrid.yes" : "datagrid.no");
    if (typeof value === "string" && column.type === "date") return formatDateLong(value);
    return undefined;
  }, [canEditRows, t]);

  const editor = {
    dialogTitle,
    recordLabel: record?.cislo_dilu ?? record?.nazev ?? record?.username,
    access_token: userInfo.access_token,
    onClose: () => setRecord(null),
    onSuccess: () => {
      setRecord(null);
      setRevision((value) => value + 1);
      setNotice({ type: "success", title: t("datagrid.vehicle.saved"), message: t("datagrid.record_updated") });
    },
  };

  return (
    <>
      <CatalogGrid
        category={category}
        columns={productColumns[category]}
        label={label}
        admin={{
          path: catalogApi(endpoint),
          params: group ? { group } : undefined,
          scope: ["admin-list", category],
          fieldMap: fieldMaps[category],
          mapRows: rowMappers[category],
        }}
        revision={revision}
        selectable={selectable}
        defaultPageSize={25}
        renderCell={renderCell}
        exportCategory={`${category}_admin`}
      />
      {record && (product ? <ProductEditor category={category} id={record.kod} {...editor} /> : (
        <CustomEditDialog rowData={record} category={category} {...editor} />
      ))}
      {notice && <AlertDialog {...notice} duration={5} onClose={() => setNotice(null)} />}
    </>
  );
}
