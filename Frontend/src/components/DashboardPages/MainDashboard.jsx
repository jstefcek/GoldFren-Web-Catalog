import { lazy, Suspense, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { useAuth } from "../../services/authContext";
import { useTranslation } from "react-i18next";
import { useStatsAPI } from "../../hooks/Stats_APIHook";
import { getCountryFlag } from "../../utils/GetCountryFlags";
import { AdminPage, AdminPageHeading } from "./AdminPage";
import { AdminReportTable } from "./AdminReportTable";
import { DashboardMetricCard } from "./DashboardMetricCard";
import { DashboardMetricTooltip, DashboardMetricTrend } from "./DashboardMetricTrend";
import { RequestError, RouteLoading } from "../../utils/RouteState";
import { SkeletonMetricCard } from "../ui/Custom_SkeletonUI";

const DashboardTraffic = lazy(() => import("./DashboardTraffic"));
const monthlyComparisons = [
  ["this_month", "last_month"],
  ["last_month", "earlier_month"],
];

function CompanyLogo({ name }) {
  const [failed, setFailed] = useState(false);
  const domain = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const initials = name.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "?";
  if (failed || !domain) {
    return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-gray-100 text-xs font-semibold text-gray-600">{initials}</span>;
  }
  return <img src={`https://cdn.simpleicons.org/${domain}`} alt="" loading="lazy" crossOrigin="anonymous" onError={() => setFailed(true)} className="size-8 shrink-0 object-contain" />;
}

function DataFreshness({ timestamp, format, caption }) {
  if (!timestamp) return null;
  return (
    <p className="flex items-center justify-end gap-2 border-t border-gray-200 px-4 py-3 text-xs text-gray-600">
      <Info aria-hidden="true" className="size-4" />
      {caption} <time dateTime={timestamp}>{format.format(new Date(timestamp))}</time>
    </p>
  );
}

function RankingCount({ current, previous, periods, language }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums">
      {new Intl.NumberFormat(language).format(current)}
      <DashboardMetricTrend current={current} previous={previous} currentPeriod={periods?.current} previousPeriod={periods?.previous} />
    </span>
  );
}

export default function DashboardMain_Layout() {
  const { t, i18n } = useTranslation(["admin", "translation"]);
  const { userInfo } = useAuth();
  const metrics = useStatsAPI("/api/goldfren/v2/metrics/homepage");
  const manufacturers = useStatsAPI("/api/goldfren/v2/metrics/homepage/manufacturers");
  const language = i18n.resolvedLanguage;
  const countryPeriods = metrics.data?.country_periods;
  const manufacturerPeriods = manufacturers.data?.periods;
  const countryRows = useMemo(() => [...(metrics.data?.countries ?? [])]
    .sort((a, b) => b.activeUsers - a.activeUsers || a.country.localeCompare(b.country)).slice(0, 10), [metrics.data]);
  const manufacturerRows = useMemo(() => Object.entries(manufacturers.data?.manufacturers ?? {}).map(
    ([name, count]) => ({ name, count, previousCount: manufacturers.data.previous_manufacturers?.[name] })
  ).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 10), [manufacturers.data]);
  const countryColumns = useMemo(() => [
    {
      accessorKey: "country",
      header: t("admin.reports.country"),
      cell: ({ getValue }) => <span className="flex items-center gap-2"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center text-xl">{getCountryFlag(getValue())}</span>{getValue()}</span>,
    },
    {
      accessorKey: "activeUsers",
      header: t("admin.reports.users"),
      cell: ({ row }) => (
        <RankingCount current={row.original.activeUsers} previous={row.original.previousActiveUsers} periods={countryPeriods} language={language} />
      ),
    },
  ], [t, countryPeriods, language]);
  const manufacturerColumns = useMemo(() => [
    {
      accessorKey: "name",
      header: t("admin.reports.manufacturer"),
      cell: ({ getValue }) => <span className="flex items-center gap-2"><CompanyLogo name={getValue()} />{getValue()}</span>,
    },
    {
      accessorKey: "count",
      header: t("admin.reports.count"),
      cell: ({ row }) => (
        <RankingCount current={row.original.count} previous={row.original.previousCount} periods={manufacturerPeriods} language={language} />
      ),
    },
  ], [t, manufacturerPeriods, language]);
  const number = new Intl.NumberFormat(language);
  const month = new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const timestamp = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const data = metrics.data ?? {};
  const today = data.periods?.today?.[0];
  const refreshed = t("admin.home_metrics_update_text");

  function monthLabel(key) {
    const start = data.periods?.[key]?.[0];
    if (!start) return null;
    const label = month.format(new Date(start));
    return label.charAt(0).toLocaleUpperCase(language) + label.slice(1);
  }

  function metric(key, baseline) {
    return {
      title: t(`admin.home_metrics_page_views_${key}`),
      value: data[key] == null ? "—" : number.format(data[key]),
      current: data[key],
      previous: data[baseline],
      currentPeriod: data.periods?.[key],
      previousPeriod: data.periods?.[baseline],
    };
  }

  return (
    <AdminPage>
      <AdminPageHeading title={t("admin.home_title")} description={t("admin.home_title_paragraph")} />
      <div className="mb-5">
        {metrics.error ? (
          <RequestError message={t("admin.error_loading_data")} retryLabel={t("admin.retry_loading")} onRetry={metrics.refetch} />
        ) : (
          <div className="grid gap-3 min-[375px]:grid-cols-2 xl:grid-cols-3" aria-busy={metrics.loading || undefined}>
            <div className="col-span-full xl:col-span-1">
              {metrics.loading ? <SkeletonMetricCard /> : (
                <DashboardMetricCard
                  {...metric("today", "yesterday")}
                  comparisonLabel={t("admin.home_metrics_vs_yesterday")}
                  period={today && <time dateTime={today}>{today.split("-").reverse().join(".")}</time>}
                />
              )}
            </div>
            {monthlyComparisons.map(([key, baseline]) => metrics.loading ? <SkeletonMetricCard key={key} /> : (
              <DashboardMetricCard
                key={key}
                {...metric(key, baseline)}
                period={monthLabel(key)}
              />
            ))}
          </div>
        )}
      </div>

      {userInfo?.isAdmin && (
        <div className="mb-5"><Suspense fallback={<RouteLoading />}><DashboardTraffic /></Suspense></div>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <AdminReportTable
          title={t("admin.home_metrics_visitors_country")}
          data={countryRows}
          columns={countryColumns}
          loading={metrics.loading}
          error={metrics.error}
          onRetry={metrics.refetch}
        >
          <DataFreshness timestamp={metrics.data?.generated_at} format={timestamp} caption={refreshed} />
        </AdminReportTable>

        <AdminReportTable
          title={t("admin.home_metrics_manufacturers_title")}
          data={manufacturerRows}
          columns={manufacturerColumns}
          loading={manufacturers.loading}
          error={manufacturers.error}
          onRetry={manufacturers.refetch}
        >
          <DataFreshness timestamp={manufacturers.data?.generated_at} format={timestamp} caption={refreshed} />
        </AdminReportTable>
      </div>
      <DashboardMetricTooltip />
    </AdminPage>
  );
}
