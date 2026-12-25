import { Card } from "../ui/shadcn/card";
import { DashboardMetricTrend } from "./DashboardMetricTrend";

export function DashboardMetricCard({ title, value, period, comparisonLabel, ...comparison }) {
  return (
    <Card className="h-full px-4 py-4 sm:px-5">
      <h2 className="text-sm font-medium text-gray-600">{title}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="min-w-0 wrap-anywhere text-3xl font-bold tracking-tight tabular-nums text-gray-950">{value}</p>
        <DashboardMetricTrend {...comparison} comparisonLabel={comparisonLabel} percentOnly={Boolean(comparisonLabel)} />
      </div>
      {period && <p className="mt-1 text-xs text-gray-600">{period}</p>}
    </Card>
  );
}
