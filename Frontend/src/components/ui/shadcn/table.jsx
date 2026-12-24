import { cn } from "../../../utils/cn";

export function Table({ className, scrollLabel, ...props }) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-600"
      tabIndex={scrollLabel ? 0 : undefined}
      role={scrollLabel ? "region" : undefined}
      aria-label={scrollLabel}
    >
      <table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }) {
  return (
    <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />
  );
}

export function TableBody(props) {
  return <tbody data-slot="table-body" {...props} />;
}

export function TableRow({ className, ...props }) {
  return (
    <tr data-slot="table-row" className={cn("border-b border-gray-200 transition-colors", className)} {...props} />
  );
}

export function TableHead({ className, ...props }) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn("h-12 px-4 text-left align-middle font-semibold whitespace-nowrap text-gray-800", className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }) {
  return (
    <td data-slot="table-cell" className={cn("px-4 py-2 align-middle text-gray-700", className)} {...props} />
  );
}
