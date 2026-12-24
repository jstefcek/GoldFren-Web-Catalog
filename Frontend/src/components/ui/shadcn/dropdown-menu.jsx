import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { cn } from "../../../utils/cn";

const itemClass = "relative flex cursor-pointer items-center rounded-md px-2 py-1.5 text-sm outline-none select-none focus:bg-red-50 focus:text-red-900 data-disabled:pointer-events-none data-disabled:opacity-50";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ className, sideOffset = 6, ...props }) {
  return (
    <Menu.Portal>
      <Menu.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn("z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-auto rounded-lg border border-gray-200 bg-white p-1 text-gray-800 shadow-lg", className)}
        {...props}
      />
    </Menu.Portal>
  );
}

export function DropdownMenuCheckboxItem({ children, ...props }) {
  return (
    <Menu.CheckboxItem data-slot="dropdown-menu-checkbox-item" className={cn(itemClass, "pl-7")} {...props}>
      <span className="absolute left-2 flex items-center text-red-700">
        <Menu.ItemIndicator><Check className="size-4" /></Menu.ItemIndicator>
      </span>
      {children}
    </Menu.CheckboxItem>
  );
}

export function DropdownMenuItem({ className, ...props }) {
  return <Menu.Item data-slot="dropdown-menu-item" className={cn(itemClass, className)} {...props} />;
}
