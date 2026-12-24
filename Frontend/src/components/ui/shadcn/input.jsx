import { cn } from "../../../utils/cn";

export function Input({ className, type, ...props }) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        "h-10 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 outline-none transition-shadow placeholder:text-gray-500 focus-visible:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/25 disabled:opacity-50 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}
