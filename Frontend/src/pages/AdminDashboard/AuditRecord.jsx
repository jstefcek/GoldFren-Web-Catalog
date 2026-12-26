import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileSearch, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { AdminPage, AdminPageHeading } from "../../components/DashboardPages/AdminPage";
import AccountStatusDialog from "../../components/DashboardPages/AccountStatusDialog";
import { columnsConfig } from "../../components/DataGrid/Column_Config";
import AlertDialog from "../../components/ui/Custom_AlertDialog";
import CustomEditDialog from "../../components/ui/Custom_EditDialog";
import StatusPanel from "../../components/ui/StatusPanel";
import { Button } from "../../components/ui/shadcn/button";
import { Card } from "../../components/ui/shadcn/card";
import { useAdminCatalogRead } from "../../hooks/UseAdminCatalogQuery";
import { productLinks } from "../../layouts/HeaderConfig/menuItemsConfig";
import { catalogApi } from "../../services/apiClient";
import { useAuth } from "../../services/authContext";
import { accountName, canEditAccount, canToggleAccountStatus } from "../../utils/accountActions";
import { formatActivityDate } from "../../utils/activityDate";
import { editableProduct } from "../../utils/recordDetails";
import { RequestError, RouteLoading } from "../../utils/RouteState";

const audit = "admin.audit.";
const account = "admin.account.";
const products = new Set(productLinks.map(({ label }) => label));
const accountFields = ["username", "first_name", "last_name", "email"];
const recordFields = {
  user: [
    ...accountFields.map((field) => [field, account + field]),
    ["groups", "admin.users.group_label"],
    ["is_valid", "admin.users.status"],
    ["date_joined", "datagrid.user.date_joined"],
    ["last_login", "datagrid.user.last_login"],
  ],
  vozidla: [
    ["vyrobce_label", "datagrid.vehicle.manufacturer"],
    ["rok_od", "datagrid.vehicle.year_from"], ["rok_do", "datagrid.vehicle.year_to"],
    ["objem", "datagrid.volume"], ["poznamka", "datagrid.note"], ["publikovat", "datagrid.vehicle.publish"],
  ],
  vyrobce: [["kategorie_nazev", "datagrid.manufacturer_admin.category"], ["publikovat", "datagrid.vehicle.publish"]],
};

function endpointFor(resource, id) {
  if (resource === "user") return `users/${id}/`;
  if (resource === "vyrobce") return `vozidla/vyrobce/admin/${id}/`;
  if (resource === "vozidla" || products.has(resource)) return `${resource}/admin/${id}/`;
  return null;
}

function recordTitle(resource, record) {
  if (resource === "user") return accountName(record);
  return record.cislo_dilu || record.nazev_modelu || record.nazev;
}

function recordValues(resource, record, t) {
  const product = products.has(resource);
  const fields = product ? [
    ...columnsConfig[resource]
      .filter(({ type, link }) => type !== "image" && type !== "vector" && !link)
      .map(({ key, label }) => [key, label]),
    ["poznamka", "datagrid.note"], ["publikovat", "datagrid.vehicle.publish"],
  ] : recordFields[resource];
  return [...new Map(fields)].flatMap(([field, label]) => {
    const value = record[field];
    if (value == null || value === "") return [];
    if (field === "is_valid") return [[label, t(account + (value ? "active" : "inactive"))]];
    if (field === "publikovat") return [[label, t(value ? "datagrid.vehicle.published" : "datagrid.vehicle.unpublished")]];
    if (field === "date_joined" || field === "last_login") return [[label, formatActivityDate(value)]];
    if (field === "groups") {
      const groups = value.map((name) => t(`admin.users.group.${name}`, { defaultValue: name }));
      return [[label, groups.join(", ") || t("admin.users.no_group")]];
    }
    return [[label, String(value)]];
  });
}

export default function AuditRecord() {
  const { resource, id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { userInfo } = useAuth();
  const queryClient = useQueryClient();
  const { t } = useTranslation(["admin", "translation"]);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(null);
  const accountRecord = resource === "user";
  const product = products.has(resource);
  const permitted = !accountRecord || userInfo.canViewUsers;
  const validId = /^[1-9][0-9]{0,9}$/.test(id ?? "") && Number(id) <= 2147483647;
  const endpoint = permitted && validId ? endpointFor(resource, id) : null;
  const category = accountRecord ? "users" : resource;
  const scope = category === "vozidla" ? ["vehicles"] : ["admin-list", category];
  const query = useAdminCatalogRead(endpoint && catalogApi(endpoint), { scope: [...scope, "detail"], staleTime: 0 });
  const row = query.data;
  const record = row && (product ? editableProduct(row, category) : row);
  const title = record && recordTitle(resource, record) || t(audit + "record.title");
  const back = state?.auditReturn ? (
    <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={() => navigate(-1)}>
      <ArrowLeft aria-hidden="true" />{t(audit + "record.back")}
    </Button>
  ) : (
    <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
      <Link to={userInfo.canViewAudit ? "/admin/audit" : "/admin/account"}><ArrowLeft aria-hidden="true" />{t(audit + "record.back")}</Link>
    </Button>
  );
  const close = () => setDialog(null);
  const edited = () => {
    close();
    queryClient.invalidateQueries({ queryKey: ["catalog", "private", ...scope] });
    queryClient.invalidateQueries({ queryKey: ["catalog", "private", "audit"] });
    query.refetch();
    setNotice(t("datagrid.record_updated"));
  };
  const editorTitle = accountRecord ? "admin.record_editor.edit_user" : product ? "admin.record_editor.edit_product"
    : resource === "vyrobce" ? "admin.record_editor.edit_manufacturer" : "datagrid.vehicle.edit";

  return (
    <AdminPage>
      {back}
      <AdminPageHeading title={title} description={endpoint ? `${t(audit + `resource.${resource}`)} · #${id}` : undefined}
        actions={record && (
          <>
            {(!accountRecord || canEditAccount(userInfo, record)) && <Button variant="outline" onClick={() => setDialog("edit")}><Pencil aria-hidden="true" />{t("admin.users.edit")}</Button>}
            {resource === "vozidla" && <Button variant="outline" onClick={() => setDialog("assignments")}>{t("datagrid.vehicle.manage_products")}</Button>}
            {accountRecord && canToggleAccountStatus(userInfo, record) && (
              <Button variant="outline" onClick={() => setDialog("status")}>{t(record.is_valid ? "admin.users.deactivate" : "admin.users.reactivate")}</Button>
            )}
          </>
        )} />
      <Card className="overflow-hidden">
        {!endpoint || query.error?.status === 404 ? <StatusPanel icon={FileSearch} description={t(audit + "record.unavailable")} centered /> :
          query.isError ? <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={query.refetch} /> :
            query.isPending ? <RouteLoading /> :
              <dl className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-2 sm:p-6">
                {recordValues(resource, record, t).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm font-medium text-gray-600">{t(label)}</dt>
                    <dd className="mt-1 wrap-anywhere whitespace-pre-wrap text-gray-950">{value}</dd>
                  </div>
                ))}
              </dl>}
      </Card>
      {record && (dialog === "edit" || dialog === "assignments") && (
        <CustomEditDialog category={dialog === "assignments" ? "vozidlo_sortiment" : category}
          rowData={record} recordLabel={title} dialogTitle={t(dialog === "assignments" ? "datagrid.vehicle.assignments" : editorTitle)}
          readOnlyFields={accountRecord ? ["is_staff", "is_valid"] : undefined}
          access_token={userInfo.access_token} onClose={close} onSuccess={edited} />
      )}
      {record && dialog === "status" && (
        <AccountStatusDialog account={record} onClose={close} onSuccess={(message) => { close(); setNotice(message); }} />
      )}
      {notice && <AlertDialog title={t("datagrid.vehicle.saved")} message={notice} duration={5} onClose={() => setNotice(null)} />}
    </AdminPage>
  );
}
