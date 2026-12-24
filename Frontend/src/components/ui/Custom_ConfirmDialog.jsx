import { Button } from "./shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./shadcn/dialog";

export default function ConfirmDialog({
  title, message, onConfirm, onCancel, disabled = false, confirmLabel = "Potvrdit", cancelLabel = "Zrušit",
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !disabled) onCancel(); }}>
      <DialogContent layer="z-[70]" onPointerDownOutside={(event) => event.preventDefault()}>
        <DialogTitle className="text-lg font-semibold text-gray-950">{title}</DialogTitle>
        <DialogDescription className="mt-2 text-sm text-gray-600">{message}</DialogDescription>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={disabled} onClick={onCancel}>{cancelLabel}</Button>
          <Button disabled={disabled} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
