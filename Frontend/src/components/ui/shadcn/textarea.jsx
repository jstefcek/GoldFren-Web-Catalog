import { cn } from "../../../utils/cn";

export function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-24 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 outline-none placeholder:text-gray-500 focus-visible:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/25 disabled:bg-gray-100 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}
