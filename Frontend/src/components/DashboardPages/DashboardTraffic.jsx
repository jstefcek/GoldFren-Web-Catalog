import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useStatsAPI } from "../../hooks/Stats_APIHook";
import { LineDataTransform } from "../../hooks/DataTransformers/GraphTransformer";
import { Button } from "../ui/shadcn/button";
import { ChartCard, TrendChart } from "./DashboardCharts";

const web = "admin.statistics.web.";
const keys = ["activeUsers", "sessions", "screenPageViews"];

export default function DashboardTraffic() {
  const { t } = useTranslation(["admin", "translation"]);
  const report = useStatsAPI("/api/goldfren/v2/metrics/stats/traffic?days=30");
  const data = useMemo(() => LineDataTransform(report.data, "traffic_over_time", keys), [report.data]);
  const labels = { activeUsers: t(web + "active_users"), sessions: t(web + "sessions"), screenPageViews: t(web + "page_views") };
  const title = t(web + "traffic_trend_title");
  return (
    <ChartCard
      title={title}
      description={t(web + "last_30_days")}
      report={report}
      hasData={data.some((series) => series.data.length)}
      actions={<Button variant="outline" size="sm" asChild><Link to="/admin/stats/web-views">{t(web + "page_title")}<ArrowUpRight aria-hidden="true" /></Link></Button>}
    >
      <TrendChart data={data} labels={labels} title={title} tall />
    </ChartCard>
  );
}
