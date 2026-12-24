import { AdminAddButton, AdminPage, AdminPageHeading } from "./AdminPage";
import { useState } from "react";
import AdminCatalogGrid from "../DataGrid/admin/AdminCatalogGrid";
import { useAuth } from "../../services/authContext";
import AlertDialog from "../ui/Custom_AlertDialog";
import { useTranslation } from "react-i18next";
import CustomAddDialog from "../ui/Custom_AddDialog";


export default function Users_Detail_Layout() {
  const { userInfo } = useAuth();
  const [showDialog, setShowDialog] = useState(false);
  const [alertData, setAlertData] = useState(null);
  const { t } = useTranslation(["admin", "translation"]);

  return (
    <AdminPage>
      <AdminPageHeading title={t("admin.users.page_title")} actions={userInfo?.canAddUsers && <AdminAddButton onClick={() => setShowDialog(true)}>{t("admin.users.add_user_button_text")}</AdminAddButton>} />
      <div className="min-w-0">

        {/* Display internal accounts */}
        <h2 className="text-xl font-bold text-gray-900 mt-8">
          {t("admin.users.intern_users_text")}
        </h2>
        <div className="mt-2">
          <AdminCatalogGrid
            category="users"
            label={t("admin.users.intern_users_text")}
            group="Internal"
            selectable={false}
            canEditRows={userInfo?.canChangeUsers}
            dialogTitle={t("admin.record_editor.edit_user")}
          />
        </div>

        {/* Display external accounts */}
        <h2 className="text-xl font-bold text-gray-900 mt-8">
          {t("admin.users.extern_users_text")}
        </h2>
        <div className="mt-2 mb-8">
          <AdminCatalogGrid
            category="users"
            label={t("admin.users.extern_users_text")}
            group="External"
            selectable={false}
            canEditRows={userInfo?.canChangeUsers}
            dialogTitle={t("admin.record_editor.edit_user")}
          />
        </div>
      </div>

      {/* Add dialog */}
      {showDialog && (
        <CustomAddDialog
          onClose={() => setShowDialog(false)}
          category="users"
          access_token={userInfo?.access_token}
          onSuccess={() => {
            setShowDialog(false);
            setAlertData({ title: t("datagrid.vehicle.saved"), message: t("admin.record_editor.created"), type: "success", duration: 5 });
          }}
        />
      )}

      {/* Alert Dialog */}
      {alertData && (
        <AlertDialog
          title={alertData.title}
          message={alertData.message}
          type={alertData.type}
          duration={alertData.duration}
          onClose={() => setAlertData(null)}
        />
      )}
    </AdminPage>
  );
}
