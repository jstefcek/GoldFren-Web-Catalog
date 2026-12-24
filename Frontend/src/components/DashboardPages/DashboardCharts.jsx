import { useState } from "react";
import { ResponsiveLine } from "@nivo/line";
import { ChartNoAxesCombined, ChartPie, ListOrdered } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RequestError } from "../../utils/RouteState";
import { Button } from "../ui/shadcn/button";
import { Card } from "../ui/shadcn/card";

const palette = ["#b91c1c", "#0f766e", "#4338ca", "#a16207", "#9d174d", "#0369a1", "#475569"];
const theme = {
  text: { fontSize: 11, fill: "#475569" },
  axis: { domain: { line: { stroke: "#e2e8f0" } }, ticks: { line: { stroke: "#cbd5e1" } } },
  grid: { line: { stroke: "#e2e8f0", strokeDasharray: "4 4" } },
  crosshair: { line: { stroke: "#64748b", strokeWidth: 1, strokeDasharray: "4 3" } },
};

export function ChartCard({ title, description, report, hasData, type = "trend", actions, children }) {
  const { t } = useTranslation();
  const Icon = type === "distribution" ? ChartPie : type === "ranking" ? ListOrdered : ChartNoAxesCombined;
  return (
    <Card className="min-w-0 overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><Icon aria-hidden="true" className="size-4" /></span>
          <div className="min-w-0">
            <h2 className="font-semibold text-gray-950 sm:text-lg">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-gray-600">{description}</p>}
          </div>
        </div>
        {actions}
      </header>
      {report.loading ? (
        <div role="status" aria-label={t("loading.data")} className="m-4 h-55 rounded-lg border border-gray-100 bg-gray-50 motion-safe:animate-pulse sm:m-5" />
      ) : report.error ? (
        <RequestError message={t("error.loading_failed")} retryLabel={t("error.retry")} onRetry={report.refetch} />
      ) : hasData ? children : <p className="px-5 py-8 text-sm text-gray-600">{t("datagrid.nothing_to_display")}</p>}
    </Card>
  );
}

export function TrendChart({ data, labels, title, suffix = "", tall = false, percent = false }) {
  const { i18n } = useTranslation();
  const [hidden, setHidden] = useState([]);
  const number = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat(i18n.resolvedLanguage, { notation: "compact", maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { month: "short", day: "numeric" });
  const active = data.filter((series) => !hidden.includes(series.id));
  const series = active.length ? active : data;
  const color = (id) => palette[data.findIndex((item) => item.id === id) % palette.length];
  const value = (amount) => `${number.format(amount)}${suffix}`;
  const points = Math.max(...series.map((item) => item.data.length), 0);
  const maximum = percent ? 100 : Math.max(1, ...series.flatMap((item) => item.data.map(({ y }) => y)));

  return (
    <div className="px-3 pt-3 pb-2 sm:px-5">
      <div className="flex flex-wrap gap-2 pb-1">
        {data.length === 1 ? (
          <span className="inline-flex h-8 items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-800">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-red-700" />
            {labels[data[0].id]}
          </span>
        ) : data.map(({ id }) => (
          <Button
            key={id}
            variant="outline"
            size="sm"
            aria-pressed={series.some((item) => item.id === id)}
            disabled={series.length === 1 && series[0].id === id}
            className="h-8 whitespace-normal text-xs aria-pressed:bg-gray-50 aria-pressed:text-gray-950 aria-[pressed=false]:border-dashed aria-[pressed=false]:text-gray-500"
            onClick={() => setHidden((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id])}
          >
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ backgroundColor: color(id) }} />
            {labels[id]}
          </Button>
        ))}
      </div>
      <div className={tall ? "h-68 sm:h-82" : "h-62 sm:h-66"}>
        <ResponsiveLine
          data={series}
          role="img"
          ariaLabel={title}
          theme={theme}
          margin={{ top: 16, right: 24, bottom: 35, left: 52 }}
          colors={({ id }) => color(id)}
          xScale={{ type: "time", format: "native", precision: "day", useUTC: false }}
          xFormat={(day) => date.format(day)}
          yScale={{ type: "linear", min: 0, max: maximum, stacked: false, nice: true }}
          axisBottom={{ tickValues: Math.min(5, points), format: (day) => date.format(day), tickPadding: 8 }}
          axisLeft={{ tickValues: 4, format: (amount) => `${compact.format(amount)}${suffix}`, tickPadding: 7 }}
          enableGridX={false}
          lineWidth={2.5}
          enableArea={series.length === 1}
          areaOpacity={0.075}
          enablePoints={points <= 31}
          pointSize={6}
          pointColor="#ffffff"
          pointBorderWidth={2}
          pointBorderColor={{ from: "seriesColor" }}
          enableSlices="x"
          animate={false}
          sliceTooltip={({ slice }) => (
            <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 shadow-lg">
              <p className="font-semibold">{slice.points[0]?.data.xFormatted}</p>
              {slice.points.map(({ id, seriesId, data: point, seriesColor }) => (
                <div key={id} className="mt-1 flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ backgroundColor: seriesColor }} />{labels[seriesId]}</span>
                  <strong className="tabular-nums">{value(point.y)}</strong>
                </div>
              ))}
            </div>
          )}
        />
      </div>
    </div>
  );
}

export function BreakdownChart({ data, distribution = false }) {
  const { i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 1 });
  const rows = [...data].sort((a, b) => b.value - a.value);
  const total = distribution ? rows.reduce((sum, { value }) => sum + value, 0) : 100;
  const share = (value) => total ? Math.max(0, Math.min(100, 100 * value / total)) : 0;

  return (
    <div className="space-y-4 p-4 sm:p-5">
      {distribution && (
        <div aria-hidden="true" className="flex h-3 gap-px overflow-hidden rounded-full bg-gray-100">
          {rows.map(({ label, value }, index) => <span key={`${label}:${index}`} style={{ width: `${share(value)}%`, backgroundColor: palette[index % palette.length] }} />)}
        </div>
      )}
      <ul className="space-y-3">
        {rows.map(({ label, value }, index) => (
          <li key={`${label}:${index}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 break-all text-gray-700">
                {distribution && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />}
                {label}
              </span>
              <div className="flex shrink-0 gap-2 tabular-nums">
                {distribution && <span className="text-gray-600">{number.format(value)}</span>}
                <span className="font-semibold text-gray-950">{number.format(share(value))}%</span>
              </div>
            </div>
            {!distribution && (
              <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-red-700" style={{ width: `${share(value)}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
