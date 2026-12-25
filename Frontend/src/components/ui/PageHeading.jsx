import { cn } from "../../utils/cn";
import { Card } from "./shadcn/card";

export default function PageHeading({
  as: Heading = "h1", id, title, description, eyebrow, leading, actions,
  variant = "default", className, ref,
}) {
  const compact = variant === "compact";
  const plain = variant === "plain";
  const content = (
    <>
      <div className={cn("flex min-w-0 items-center gap-3", actions ? "flex-[1_1_12rem]" : "flex-1", !compact && "sm:gap-4")}>
        {leading && (
          <span className={cn("grid shrink-0 place-items-center rounded-lg border border-gray-200 bg-gray-50", compact ? "size-9" : "size-12 sm:size-14")}>
            {leading}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="text-sm text-gray-600">{eyebrow}</p>}
          <Heading
            id={id}
            className={cn(
              "wrap-anywhere leading-tight font-bold tracking-tight text-gray-950",
              compact ? "text-lg sm:text-xl" : Heading === "h1" ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl",
            )}
          >
            {title}
          </Heading>
          {description && <p className="mt-1 wrap-anywhere text-sm leading-5 text-gray-600">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </>
  );

  return (
    <header data-slot="page-heading" data-variant={variant} ref={ref} className={className}>
      {plain ? <div className="flex flex-wrap items-center gap-3">{content}</div> : (
        <Card className={cn(
          "flex flex-wrap items-center gap-3 border-l-brand",
          compact ? "border-l-3 px-3 py-2.5 sm:px-4" : "border-l-4 p-4 sm:p-5",
        )}>
          {content}
        </Card>
      )}
    </header>
  );
}
