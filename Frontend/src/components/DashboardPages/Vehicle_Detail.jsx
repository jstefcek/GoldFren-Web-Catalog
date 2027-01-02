import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminAddButton, AdminPage, AdminPageHeading } from "./AdminPage";
import { useLocation, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { catalogApi, requestJson, retryRead } from "../../services/apiClient";
import { useAuth } from "../../services/authContext";
import NotFound from "../../pages/NotFoundPage";
import VehicleGrid from "../DataGrid/admin/VehicleGrid";
import AlertDialog from "../ui/Custom_AlertDialog";
import CustomAddDialog from "../ui/Custom_AddDialog";
import CustomEditDialog from "../ui/Custom_EditDialog";

const vehicleTypes = new Set(["automobily", "motocykly", "motokary", "kola", "letadla", "prumysl"]);
const vehicleQueryKey = ["catalog", "private", "vehicles"];

export default function VehicleLayout() {
  const { "*": route } = useParams();
  const [vehicleType, ...extra] = (route ?? "").split("/").filter(Boolean);
  if (!vehicleTypes.has(vehicleType)) return <NotFound admin />;
  if (extra.length) return <NotFound admin recovery={{ path: `/admin/vehicles/${vehicleType}`, label: `admin:admin.vehicle.${vehicleType}` }} />;
  return <VehicleCategory key={vehicleType} vehicleType={vehicleType} />;
}

function VehicleCategory({ vehicleType }) {
  const { t } = useTranslation(["admin", "translation"]);
  const { userInfo, logout } = useAuth();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [alertDialog, setAlertDialog] = useState(null);
  const [revision, setRevision] = useState(0);
  const { pathname, search } = useLocation();
  const accessToken = userInfo?.access_token;

  const onExpired = useCallback(() => {
    logout(t("login_screen.session_expired"), pathname + search);
  }, [logout, pathname, search, t]);

  const openRow = useCallback((row, action) => {
    setDialog({ mode: action ? "assignments" : "edit", row });
  }, []);

  const onSuccess = () => {
    setDialog(null);
    setRevision((value) => value + 1);
    queryClient.invalidateQueries({ queryKey: vehicleQueryKey });
    setAlertDialog({
      title: t("datagrid.vehicle.saved"),
      message: t(dialog.mode === "add" ? "datagrid.vehicle.created" : "datagrid.vehicle.updated"),
      type: "success",
      duration: 5,
    });
  };

  return (
    <AdminPage>
      <AdminPageHeading
        title={t(`admin.vehicle.${vehicleType}`)}
        actions={<AdminAddButton onClick={() => setDialog({ mode: "add" })}>{t(`admin.vehicle.${vehicleType}_add_button`)}</AdminAddButton>}
      />

      <VehicleGrid vehicleType={vehicleType} session={userInfo} onOpen={openRow} onExpired={onExpired} revision={revision} />

      {dialog?.mode === "add" && (
        <CustomAddDialog category="vozidla" access_token={accessToken} onClose={() => setDialog(null)} onSuccess={onSuccess} />
      )}
      {dialog?.mode === "assignments" && (
        <CustomEditDialog
          category="vozidlo_sortiment"
          dialogTitle={t("datagrid.vehicle.assignments")}
          recordLabel={`${dialog.row.vyrobce} ${dialog.row.model} · ${dialog.row.rok_od ?? "…"}–${dialog.row.rok_do} · #${dialog.row.kod}`}
          rowData={dialog.row}
          access_token={accessToken}
          onClose={() => setDialog(null)}
          onSuccess={onSuccess}
        />
      )}
      {dialog?.mode === "edit" && (
        <VehicleEditor
          row={dialog.row}
          session={userInfo}
          onClose={() => setDialog(null)}
          onSuccess={onSuccess}
          onExpired={onExpired}
        />
      )}

      {alertDialog && <AlertDialog {...alertDialog} onClose={() => setAlertDialog(null)} />}
    </AdminPage>
  );
}

function VehicleEditor({ row, session, onClose, onSuccess, onExpired }) {
  const { t } = useTranslation();
  const id = row.kod;
  const query = useQuery({
    queryKey: [...vehicleQueryKey, session.raw.user.id, "detail", id],
    queryFn: ({ signal }) => requestJson(catalogApi(`vozidla/admin/${id}/`), { signal, token: session.access_token }),
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: retryRead,
  });

  // Keep the loaded snapshot stable while editing the full record.
  const [record, setRecord] = useState(null);
  if (!record && query.data && !query.isFetching && !query.isError) setRecord(query.data);

  useEffect(() => {
    if (query.error?.status === 401) onExpired();
  }, [onExpired, query.error]);

  return (
    <CustomEditDialog
      category="vozidla"
      dialogTitle={t("datagrid.vehicle.edit")}
      recordLabel={row.model}
      rowData={record}
      loadingError={query.error}
      onRetry={query.refetch}
      access_token={session.access_token}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
