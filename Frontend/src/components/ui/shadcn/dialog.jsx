import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "../../../utils/cn";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

export function DialogContent({ className, layer = "z-[60]", ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn("fixed inset-0 bg-black/45", layer)} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-xl border border-gray-200 bg-white p-5 text-gray-900 shadow-xl outline-none sm:p-6",
          layer,
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}
