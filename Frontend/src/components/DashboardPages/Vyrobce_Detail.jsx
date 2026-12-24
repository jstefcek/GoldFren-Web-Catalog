import { AdminAddButton, AdminPage, AdminPageHeading } from "./AdminPage";
import { useState } from "react";
import AlertDialog from "../ui/Custom_AlertDialog";
import AdminCatalogGrid from "../DataGrid/admin/AdminCatalogGrid";
import { useAuth } from "../../services/authContext";
import { useTranslation } from "react-i18next";
import CustomAddDialog from "../ui/Custom_AddDialog";


export default function Vyrobce_Detail_Layout() {
  const { userInfo } = useAuth();
  const [showDialog, setShowDialog] = useState(false);
  const [alertData, setAlertData] = useState(null);
  const { t } = useTranslation(["admin", "translation"]);

  return (
    <AdminPage>
      <AdminPageHeading title={t("admin.vehicle_manufacturer.page_title")} actions={<AdminAddButton onClick={() => setShowDialog(true)}>{t("admin.vehicle_manufacturer.add_vehicle_button_text")}</AdminAddButton>} />
      <div className="min-w-0">

        <div className="mt-2 mb-12">
          <AdminCatalogGrid
            category="vyrobce"
            label={t("admin.vehicle_manufacturer.page_title")}
            selectable={false}
            dialogTitle={t("admin.record_editor.edit_manufacturer")}
          />
        </div>
      </div>

      {/* Add dialog */}
      {showDialog && (
        <CustomAddDialog
          onClose={() => setShowDialog(false)}
          category="vyrobce"
          access_token={userInfo?.access_token}
          onSuccess={() => {
            setShowDialog(false);
            setAlertData({
              title: "Úspěch",
              message: "Výrobce byl úspěšně vytvořen.",
              type: "success",
              duration: 7,
              onClose: () => setAlertData(null),
            });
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
          onClose={alertData.onClose}
        />
      )}
    </AdminPage>
  );
}
