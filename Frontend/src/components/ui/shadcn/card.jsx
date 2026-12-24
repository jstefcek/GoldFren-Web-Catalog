import { cn } from "../../../utils/cn";

export function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn("min-w-0 rounded-xl border border-gray-200 bg-white text-gray-900 shadow-sm", className)}
      {...props}
    />
  );
}
