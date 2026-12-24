import { Car } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AdminPendingPage } from "./AdminPage";

export default function VehicleStats_Detail_Layout() {
  const { t } = useTranslation("admin");
  return <AdminPendingPage title={t("admin.statistics.vehicle.page_title")} description={t("admin.statistics.vehicle.pending")} icon={Car} />;
}
