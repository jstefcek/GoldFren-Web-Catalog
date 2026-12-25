import { AdminAddButton, AdminPage, AdminPageHeading } from "./AdminPage";
import { useState } from "react";
import { useParams } from "react-router-dom";
import AdminCatalogGrid from "../DataGrid/admin/AdminCatalogGrid";
import { useAuth } from "../../services/authContext";
import AlertDialog from "../ui/Custom_AlertDialog";
import { useTranslation } from "react-i18next";
import CustomAddDialog from "../ui/Custom_AddDialog";
import NotFound from "../../pages/NotFoundPage";

const sortimentTypes = new Set(["adaptery", "brzdice", "desticky", "kotouce", "hadicky", "pumpy", "prislusenstvi"]);

export default function SortimentLayout() {
  const { "*": route } = useParams();
  const [sortimentType, ...extra] = (route ?? "").split("/").filter(Boolean);
  if (!sortimentTypes.has(sortimentType)) return <NotFound admin />;
  if (extra.length) return <NotFound admin recovery={{ path: `/admin/sortiment/${sortimentType}`, label: `admin:admin.sortiment.${sortimentType}` }} />;
  return <SortimentCategory key={sortimentType} sortimentType={sortimentType} />;
}

function SortimentCategory({ sortimentType }) {
  const { userInfo } = useAuth();
  const [showDialog, setShowDialog] = useState(false);
  const [alertDialog, setAlertDialog] = useState(null);
  const { t } = useTranslation(["admin", "translation"]);

  return (
    <AdminPage>
      <AdminPageHeading
        title={t(`admin.sortiment.${sortimentType}`)}
        actions={<AdminAddButton onClick={() => setShowDialog(true)}>{t(`admin.sortiment.${sortimentType}_add_button`)}</AdminAddButton>}
      />
      <AdminCatalogGrid
        category={sortimentType}
        label={t(`admin.sortiment.${sortimentType}`)}
        dialogTitle={t("admin.record_editor.edit_product")}
      />

      {/* Add dialog */}
      {showDialog && (
        <CustomAddDialog
          onClose={() => setShowDialog(false)}
          category={sortimentType}
          access_token={userInfo?.access_token}
          onSuccess={() => {
            setShowDialog(false);
            setAlertDialog({
              title: "Úspěch",
              message: "Sortiment byl úspěšně vytvořen.",
              type: "success",
              duration: 7,
            });
          }}
        />
      )}

      {/* Alert Dialog for errors or confirmations */}
      {alertDialog && (
        <AlertDialog
          title={alertDialog.title}
          message={alertDialog.message}
          type={alertDialog.type}
          duration={alertDialog.duration}
          onClose={() => setAlertDialog(null)}
        />
      )}
    </AdminPage>
  );
}
