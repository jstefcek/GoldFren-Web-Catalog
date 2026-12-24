import { Card } from "../ui/shadcn/card";
import { DashboardMetricTrend } from "./DashboardMetricTrend";

export function DashboardMetricCard({ title, value, period, ...comparison }) {
  return (
    <Card className="px-4 py-4 sm:px-5">
      <h2 className="text-sm font-medium text-gray-600">{title}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-3xl font-bold tracking-tight tabular-nums text-gray-950">{value}</p>
        <DashboardMetricTrend {...comparison} />
      </div>
      {period && <p className="mt-1 text-xs text-gray-600">{period}</p>}
    </Card>
  );
}
