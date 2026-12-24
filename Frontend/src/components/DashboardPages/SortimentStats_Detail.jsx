import { PackageSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPendingPage } from "./AdminPage";

export default function SortimentStats_Detail_Layout() {
  const { t } = useTranslation("admin");
  return <AdminPendingPage title={t("admin.statistics.sortiment.page_title")} description={t("admin.statistics.sortiment.pending")} icon={PackageSearch} />;
}
