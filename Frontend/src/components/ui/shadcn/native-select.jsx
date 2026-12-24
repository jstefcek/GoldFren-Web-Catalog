import { ChevronDown } from "lucide-react";
import { cn } from "../../../utils/cn";

export function NativeSelect({ className, wrapperClassName, ...props }) {
  return (
    <div data-slot="native-select-wrapper" className={cn("relative w-fit has-[select:disabled]:opacity-50", wrapperClassName)}>
      <select
        data-slot="native-select"
        className={cn(
          "h-10 w-full min-w-0 appearance-none rounded-lg border border-gray-300 bg-white px-3 pr-9 text-base text-gray-900 outline-none transition-shadow focus-visible:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/25 disabled:cursor-not-allowed sm:text-sm",
          className,
        )}
        {...props}
      />
      <ChevronDown
        data-slot="native-select-icon"
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-gray-500"
      />
    </div>
  );
}
