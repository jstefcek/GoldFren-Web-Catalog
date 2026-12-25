import { cn } from "../../utils/cn";

export default function StatusPanel({
  icon: Icon, title, titleAs: Title = "p", description, actions, role, centered, success, className,
}) {
  return (
    <div
      role={role}
      data-slot="status-panel"
      className={cn(
        "flex min-w-0 gap-3",
        centered ? "flex-col items-center justify-center p-4 text-center sm:p-5" : "flex-wrap items-center p-3 sm:px-4",
        className,
      )}
    >
      <span className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg border",
        success ? "border-green-100 bg-green-50 text-green-700" : "border-red-100 bg-red-50 text-brand",
      )}>
        <Icon aria-hidden="true" className="size-4.5" />
      </span>
      <div className={cn("min-w-0 wrap-anywhere", centered ? "max-w-md" : "flex-1")}>
        {title && <Title className="text-sm font-semibold text-gray-950">{title}</Title>}
        {description && <p className={cn("text-sm", title ? "mt-1 text-gray-600" : "font-medium text-gray-800")}>{description}</p>}
      </div>
      {actions}
    </div>
  );
}
