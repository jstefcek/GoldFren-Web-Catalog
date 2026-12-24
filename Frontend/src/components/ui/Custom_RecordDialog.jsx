import { useRef } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "./shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./shadcn/dialog";
import { cn } from "../../utils/cn";

export default function RecordDialog({ title, description, icon: Icon, children, onClose, wide = false, saving = false, className, structured = false }) {
  const { t } = useTranslation();
  const opener = useRef(null);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent
        {...(!description && { "aria-describedby": undefined })}
        className={cn(
          wide ? "max-w-7xl" : "max-w-5xl",
          structured && "flex h-[min(48rem,calc(100dvh-1rem))] max-h-none w-[calc(100%-1rem)] flex-col overflow-hidden p-0 sm:h-[min(48rem,calc(100dvh-2rem))] sm:w-[calc(100%-2rem)] sm:p-0",
          className,
        )}
        onPointerDownOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={() => { opener.current = document.activeElement; }}
        onCloseAutoFocus={(event) => {
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }}
      >
        <header className={cn("flex shrink-0 items-start gap-3 border-b border-gray-200", structured ? "bg-white px-4 py-4 sm:px-6" : "mb-4 pb-3")}>
          {Icon && <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><Icon aria-hidden="true" className="size-5" /></span>}
          <div className="min-w-0 flex-1">
            <DialogTitle className="wrap-anywhere text-xl font-semibold tracking-tight text-gray-950 sm:text-2xl">{title}</DialogTitle>
            {description && <DialogDescription className="mt-1 wrap-anywhere text-sm text-gray-600">{description}</DialogDescription>}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label={t("datagrid.vehicle.close_editor")} onClick={onClose} disabled={saving}>
            <X />
          </Button>
        </header>
        {children}
      </DialogContent>
    </Dialog>
  );
}
