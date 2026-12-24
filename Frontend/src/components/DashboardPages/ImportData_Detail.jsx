import { Import } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPendingPage } from "./AdminPage";

export default function ImportData_Detail_Layout() {
  const { t } = useTranslation("admin");
  return <AdminPendingPage title={t("admin.import.page_title")} description={t("admin.import.pending")} icon={Import} />;
}
