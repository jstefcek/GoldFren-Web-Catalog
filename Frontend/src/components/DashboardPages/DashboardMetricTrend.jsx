import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Tooltip } from "react-tooltip";

const tooltipId = "dashboard-metric-comparison";

export function DashboardMetricTrend({ current, previous, currentPeriod, previousPeriod, unit = "", changeUnit = unit, percentOnly = false, comparisonLabel }) {
  const { t, i18n } = useTranslation("admin");
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;

  const difference = current - previous;
  const direction = difference > 0 ? "up" : difference < 0 ? "down" : "flat";
  const Icon = direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  const tone = direction === "up" ? "bg-green-50 text-green-800" : direction === "down" ? "bg-red-50 text-red-800" : "bg-gray-100 text-gray-700";
  const label = t(`admin.metric_trend.${direction}`);
  const locale = i18n.resolvedLanguage;
  const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const signed = new Intl.NumberFormat(locale, { signDisplay: "exceptZero", maximumFractionDigits: 2 });
  const percent = new Intl.NumberFormat(locale, { style: "percent", signDisplay: percentOnly ? "exceptZero" : "always", maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const formatRange = (period) => period && date.formatRange(new Date(period[0]), new Date(period[1]));
  const relative = previous > 0 && (difference !== 0 || percentOnly) ? percent.format(difference / previous) : "";
  const absolute = signed.format(difference) + changeUnit;
  const zeroBaseline = previous === 0 && (difference !== 0 || percentOnly);
  const badge = relative || (percentOnly ? "—" : zeroBaseline ? absolute : "");

  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={[comparisonLabel, label, badge].filter(Boolean).join(" ")}
      data-tooltip-id={tooltipId}
      data-comparison-label={comparisonLabel}
      data-current-period={formatRange(currentPeriod)}
      data-previous-period={formatRange(previousPeriod)}
      data-current-value={value.format(current) + unit}
      data-previous-value={value.format(previous) + unit}
      data-change={relative ? `${absolute} (${relative})` : absolute}
      data-zero-baseline={zeroBaseline || undefined}
      className={`inline-flex shrink-0 cursor-help items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ${tone}`}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {badge}
    </span>
  );
}

export function DashboardMetricTooltip() {
  const { t } = useTranslation("admin");

  return (
    <Tooltip
      id={tooltipId}
      portalRoot={document.body}
      positionStrategy="fixed"
      opacity={1}
      openEvents={{ mouseenter: true, focus: "visible", click: true }}
      globalCloseEvents={{ escape: true, clickOutsideAnchor: true }}
      clickable
      className="z-60 max-w-[min(20rem,calc(100vw-2rem))] shadow-lg"
      render={({ activeAnchor }) => {
        if (!activeAnchor) return null;
        const { comparisonLabel, currentPeriod, previousPeriod, currentValue, previousValue, change, zeroBaseline } = activeAnchor.dataset;

        return (
          <>
            {comparisonLabel && <p className="mb-1 text-xs font-semibold">{comparisonLabel}</p>}
            <dl className="grid gap-1 text-xs leading-relaxed tabular-nums">
              <div className="flex items-start justify-between gap-4">
                <dt>{currentPeriod ?? t("admin.metric_trend.current")}</dt>
                <dd className="font-semibold whitespace-nowrap">{currentValue}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt>{previousPeriod ?? t("admin.metric_trend.previous")}</dt>
                <dd className="font-semibold whitespace-nowrap">{previousValue}</dd>
              </div>
              <div className="mt-1 flex items-start justify-between gap-4 border-t border-white/25 pt-1.5">
                <dt>{t("admin.metric_trend.change")}</dt>
                <dd className="font-semibold whitespace-nowrap">{change}</dd>
              </div>
            </dl>
            {zeroBaseline && <p className="mt-1 text-xs text-gray-200">{t("admin.metric_trend.zero_baseline")}</p>}
          </>
        );
      }}
    />
  );
}
