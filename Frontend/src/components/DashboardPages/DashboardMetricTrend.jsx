import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";

const supportsPopover = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
const comparisonPanelClasses = "rounded-lg bg-gray-950 p-3 whitespace-normal text-white shadow-lg";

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

  const details = t("admin.metric_trend.details");

  return (
    <MetricComparison label={[details, comparisonLabel, label, badge].filter(Boolean).join(" · ")} details={details} tone={tone} icon={Icon} badge={badge}>
      {comparisonLabel && <p className="mb-1 text-xs font-semibold">{comparisonLabel}</p>}
      <dl className="grid gap-1 text-xs leading-relaxed tabular-nums">
        <div className="flex items-start justify-between gap-4">
          <dt>{formatRange(currentPeriod) ?? t("admin.metric_trend.current")}</dt>
          <dd className="font-semibold whitespace-nowrap">{value.format(current) + unit}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt>{formatRange(previousPeriod) ?? t("admin.metric_trend.previous")}</dt>
          <dd className="font-semibold whitespace-nowrap">{value.format(previous) + unit}</dd>
        </div>
        <div className="mt-1 flex items-start justify-between gap-4 border-t border-white/25 pt-1.5">
          <dt>{t("admin.metric_trend.change")}</dt>
          <dd className="font-semibold whitespace-nowrap">{relative ? `${absolute} (${relative})` : absolute}</dd>
        </div>
      </dl>
      {zeroBaseline && <p className="mt-1 text-xs text-gray-200">{t("admin.metric_trend.zero_baseline")}</p>}
    </MetricComparison>
  );
}

function positionComparison(trigger, popover) {
  const { left, top, bottom } = trigger.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const { offsetWidth, offsetHeight } = popover;
  const padding = 8;
  const below = bottom + offsetHeight <= clientHeight - padding || bottom <= clientHeight - top;
  const preferredTop = below ? bottom : top - offsetHeight;
  popover.style.left = `${Math.max(padding, Math.min(left, clientWidth - offsetWidth - padding))}px`;
  popover.style.top = `${Math.max(padding, Math.min(preferredTop, clientHeight - offsetHeight - padding))}px`;
}

function MetricComparison({ label, details, tone, icon: Icon, badge, children }) {
  const id = useId();
  const trigger = useRef(null);
  const panel = useRef(null);
  const preview = useRef(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const update = () => positionComparison(trigger.current, panel.current);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [expanded]);

  const show = (asPreview) => {
    if (panel.current.matches(":popover-open")) return;
    preview.current = asPreview;
    panel.current.showPopover({ source: trigger.current });
    positionComparison(trigger.current, panel.current);
  };

  const badgeClasses = `inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ${tone}`;
  const badgeContent = <><Icon aria-hidden="true" className="size-3.5" />{badge}</>;

  if (!supportsPopover) {
    return (
      <details>
        <summary aria-label={label} className={badgeClasses}>{badgeContent}</summary>
        <div className={`mt-1 max-w-xs ${comparisonPanelClasses}`}>{children}</div>
      </details>
    );
  }

  return (
    <div
      className="inline-flex shrink-0"
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && preview.current && !event.currentTarget.contains(document.activeElement)) {
          panel.current.hidePopover();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) panel.current.hidePopover();
      }}
    >
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={id}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") show(true);
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible") && !event.currentTarget.parentElement.contains(event.relatedTarget)) {
            show(true);
          }
        }}
        onClick={(event) => {
          event.preventDefault();
          // Activating a preview keeps it open after the pointer leaves.
          if (!panel.current.matches(":popover-open")) show(false);
          else if (preview.current) preview.current = false;
          else panel.current.hidePopover();
        }}
        className={badgeClasses}
      >
        {badgeContent}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="group"
        aria-label={details}
        tabIndex={0}
        onToggle={(event) => {
          const open = event.currentTarget.matches(":popover-open");
          if (!open) preview.current = false;
          setExpanded(open);
        }}
        className={`fixed inset-auto m-0 max-h-[calc(100dvh-1rem)] w-max max-w-[min(20rem,calc(100vw-1rem))] overflow-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ${comparisonPanelClasses}`}
      >
        {children}
      </div>
    </div>
  );
}
