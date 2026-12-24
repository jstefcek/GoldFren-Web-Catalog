import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useStatsAPI } from "../../hooks/Stats_APIHook";
import { LineDataTransform, BarDataTransform } from "../../hooks/DataTransformers/GraphTransformer";
import { getCountryFlag } from "../../utils/GetCountryFlags";
import { RequestError } from "../../utils/RouteState";
import { AdminPage, AdminPageHeading } from "./AdminPage";
import { AdminReportTable } from "./AdminReportTable";
import { BreakdownChart, ChartCard, TrendChart } from "./DashboardCharts";
import { DashboardMetricCard } from "./DashboardMetricCard";
import { DashboardMetricTooltip } from "./DashboardMetricTrend";
import { NativeSelect } from "../ui/shadcn/native-select";
import { SkeletonMetricCard } from "../ui/Custom_SkeletonUI";

const web = "admin.statistics.web.";
const endpoint = "/api/goldfren/v2/metrics/stats/";
const periods = [1, 7, 14, 30, 90, 180, 365];
const measures = [
  ["active_users", "activeUsers"],
  ["sessions", "sessions"],
  ["page_views", "screenPageViews"],
  ["engagement_rate", "engagementRate", " %"],
  ["avg_engagement_time", "averageSessionDuration", " s"],
];

export default function StatisticsPage_Layout() {
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const [days, setDays] = useState(30);
  const summary = useStatsAPI(`${endpoint}summary?days=${days}`);
  const traffic = useStatsAPI(`${endpoint}traffic?days=${days}`);
  const engagement = useStatsAPI(`${endpoint}engagement?days=${days}`);
  const sessions = useStatsAPI(`${endpoint}sessions?days=${days}`);
  const pages = useStatsAPI(`${endpoint}pages?limit=11&days=${days}`);
  const devices = useStatsAPI(`${endpoint}device?days=${days}`);
  const languages = useStatsAPI(`${endpoint}languages?days=${days}`);

  // Prepare chart series without keeping a second copy of the reports.
  const trafficLine = useMemo(() => LineDataTransform(traffic.data, "traffic_over_time", ["activeUsers", "sessions", "screenPageViews"]), [traffic.data]);
  const engagementLine = useMemo(() => LineDataTransform(engagement.data, "engagment_quality", ["engagementRate"]), [engagement.data]);
  const durationLine = useMemo(() => LineDataTransform(engagement.data, "engagment_quality", ["averageSessionDuration"]), [engagement.data]);
  const sessionDistribution = useMemo(() => BarDataTransform(sessions.data, "sessions", "sessions"), [sessions.data]);
  const deviceDistribution = useMemo(() => BarDataTransform(devices.data, "device_engagement", "sessions"), [devices.data]);
  const sessionBars = useMemo(() => BarDataTransform(sessions.data, "sessions", "engagementRate"), [sessions.data]);
  const deviceBars = useMemo(() => BarDataTransform(devices.data, "device_engagement", "engagementRate"), [devices.data]);

  const languageColumns = useMemo(() => [
    {
      accessorKey: "name",
      header: t("admin.reports.language"),
      cell: ({ getValue }) => <span className="flex items-center gap-2"><span aria-hidden="true" className="text-xl">{getCountryFlag(getValue())}</span>{getValue()}</span>,
    },
    { accessorKey: "screenPageViews", header: t("admin.reports.views") },
    { accessorKey: "activeUsers", header: t("admin.reports.users") },
  ], [t]);
  const pageColumns = useMemo(() => [
    { accessorKey: "name", header: t("admin.reports.page") },
    { accessorKey: "screenPageViews", header: t("admin.reports.views") },
    { accessorKey: "activeUsers", header: t("admin.reports.users") },
    { accessorKey: "averageSessionDuration", header: t("admin.reports.duration") },
  ], [t]);

  const chartLabels = Object.fromEntries(measures.map(([label, field]) => [field, t(web + label)]));
  const chart = (name, report, hasData, type) => ({
    title: t(web + name + "_title"), description: t(web + name + "_paragraph"), report, hasData, type,
  });
  // Render report date labels using the calendar day in the analytics property.
  const generated = summary.data?.generated_at?.slice(0, 10);
  const today = generated ? new Date(`${generated}T00:00:00`) : new Date();
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "short" });
  const number = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });

  return (
    <AdminPage>
      <AdminPageHeading
        title={t(web + "page_title")}
        description={t(web + "title_paragraph")}
        actions={(
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            {t(web + "period_label")}
            <NativeSelect value={days} onChange={(event) => setDays(Number(event.target.value))}>
              {periods.map((period) => {
                const from = new Date(today);
                from.setDate(today.getDate() - period + 1);
                const range = period === 1 ? date.format(today) : `${date.format(from)} – ${date.format(today)}`;
                return <option key={period} value={period}>{t(web + (period === 1 ? "today" : `last_${period}_days`))} ({range})</option>;
              })}
            </NativeSelect>
          </label>
        )}
      />

      <div className="space-y-5">
        {summary.error ? <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={summary.refetch} /> : (
          <div className="grid gap-3 min-[375px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
            {measures.map(([label, field, unit]) => summary.loading ? <SkeletonMetricCard key={field} /> : (
              <DashboardMetricCard
                key={field}
                title={t(web + label)}
                value={summary.data?.[field] == null ? "—" : number.format(summary.data[field]) + (unit || "")}
                current={summary.data?.[field]}
                previous={summary.data?.previous?.[field]}
                currentPeriod={summary.data?.periods?.current}
                previousPeriod={summary.data?.periods?.previous}
                unit={unit}
                changeUnit={field === "engagementRate" ? t("admin.metric_trend.percentage_points") : unit}
                period={summary.data?.previous?.[field] != null ? t(web + "comparison_period") : null}
              />
            ))}
          </div>
        )}

        <ChartCard {...chart("traffic_trend", traffic, trafficLine.some((series) => series.data.length))}>
          <TrendChart data={trafficLine} labels={chartLabels} title={t(web + "traffic_trend_title")} tall />
        </ChartCard>

        <div className="grid items-start gap-5 xl:grid-cols-2">
          <AdminReportTable title={t(web + "top_visitors_by_country_title")} description={t(web + "top_visitors_by_country_paragraph")} data={languages.data?.languages} columns={languageColumns} loading={languages.loading} error={languages.error} onRetry={languages.refetch} />
          <AdminReportTable title={t(web + "top_viewed_pages_title")} description={t(web + "top_viewed_pages_paragraph")} data={pages.data?.pages} columns={pageColumns} loading={pages.loading} error={pages.error} onRetry={pages.refetch} />
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <ChartCard {...chart("engagement_trend", engagement, engagementLine[0].data.length)}>
            <TrendChart data={engagementLine} labels={chartLabels} title={t(web + "engagement_trend_title")} suffix="%" percent />
          </ChartCard>
          <ChartCard {...chart("engagement_time_spend", engagement, durationLine[0].data.length)}>
            <TrendChart data={durationLine} labels={chartLabels} title={t(web + "engagement_time_spend_title")} suffix=" s" />
          </ChartCard>
          <ChartCard {...chart("traffic_channel_distribution", sessions, sessionDistribution.some(({ value }) => value > 0), "distribution")}>
            <BreakdownChart data={sessionDistribution} distribution />
          </ChartCard>
          <ChartCard {...chart("traffic_channel_quality", sessions, sessionBars.length, "ranking")}>
            <BreakdownChart data={sessionBars} />
          </ChartCard>
          <ChartCard {...chart("device_engagment_distribution", devices, deviceDistribution.some(({ value }) => value > 0), "distribution")}>
            <BreakdownChart data={deviceDistribution} distribution />
          </ChartCard>
          <ChartCard {...chart("device_engagment_quality", devices, deviceBars.length, "ranking")}>
            <BreakdownChart data={deviceBars} />
          </ChartCard>
        </div>
      </div>
      <DashboardMetricTooltip />
    </AdminPage>
  );
}
