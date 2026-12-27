import { useRef, useState } from "react";
import { Download, Eye, RefreshCw, Trash2, X } from "lucide-react";
import { cn } from "../../utils/cn";
import ConfirmDialog from "./Custom_ConfirmDialog";
import { Button } from "./shadcn/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "./shadcn/dialog";

export function CustomImageViewer({
  src, thumbnailSrc, alt = "Preview image", fullSize = false, className = "", showControls = false,
  allowUpload = false, onUpload, allowDelete = false, onDelete,
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef(null);
  const previewInput = useRef(null);
  const previewTrigger = useRef(null);
  if (!src) return null;

  const replaceImage = (event) => {
    const file = event.target.files?.[0];
    if (file) onUpload?.(file);
    event.target.value = "";
  };
  const canReplace = allowUpload && onUpload;
  const canDelete = allowDelete && onDelete;

  return (
    <>
      {canReplace && <input ref={fileInput} type="file" hidden accept="image/*,.svg" onChange={replaceImage} />}
      <div className="group relative">
        <img
          src={thumbnailSrc ?? src}
          onError={thumbnailSrc ? (event) => {
            const image = event.currentTarget;
            if (image.getAttribute("src") === thumbnailSrc && thumbnailSrc !== src) image.src = src;
          } : undefined}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={cn("rounded object-contain", fullSize ? className : "max-h-16 max-w-20 sm:max-h-20 sm:max-w-24")}
        />
        {(fullSize || canReplace || canDelete) && (
          <div className={cn(
            "absolute right-2 bottom-2 flex flex-wrap justify-end gap-1 transition-opacity",
            !showControls && "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100",
          )}>
            {fullSize && (
              <Button ref={previewTrigger} variant="outline" size="icon-sm" type="button" aria-haspopup="dialog"
                aria-label={`View ${alt}`} title="View full size" onClick={() => setPreviewOpen(true)}>
                <Eye aria-hidden="true" />
              </Button>
            )}
            {canReplace && <Button variant="outline" size="icon-sm" onClick={() => fileInput.current?.click()} aria-label="Replace image" title="Replace image"><RefreshCw aria-hidden="true" /></Button>}
            {canDelete && <Button variant="outline" size="icon-sm" onClick={() => setConfirmDelete(true)} aria-label={`Delete ${alt}`} title="Delete image" className="text-red-700"><Trash2 aria-hidden="true" /></Button>}
          </div>
        )}
      </div>

      {fullSize && previewOpen && (
        <Dialog open onOpenChange={setPreviewOpen}>
          <DialogContent layer="z-[65]" className="max-w-5xl" aria-describedby={undefined} onCloseAutoFocus={(event) => {
            event.preventDefault();
            previewTrigger.current?.focus();
          }}>
            <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <DialogTitle className="min-w-0 wrap-anywhere text-lg font-semibold">{alt}</DialogTitle>
              <div className="flex gap-2">
                {canReplace && <>
                  <input ref={previewInput} type="file" hidden accept="image/*,.svg" onChange={replaceImage} />
                  <Button variant="outline" size="icon-sm" onClick={() => previewInput.current?.click()} aria-label="Replace image" title="Replace image"><RefreshCw aria-hidden="true" /></Button>
                </>}
                {canDelete && <Button variant="outline" size="icon-sm" onClick={() => setConfirmDelete(true)} aria-label="Delete image" title="Delete image" className="text-red-700"><Trash2 aria-hidden="true" /></Button>}
                <Button asChild variant="outline" size="icon-sm"><a href={src} download={alt} aria-label="Download image"><Download aria-hidden="true" /></a></Button>
                <DialogClose asChild><Button variant="ghost" size="icon-sm" aria-label="Close image viewer"><X aria-hidden="true" /></Button></DialogClose>
              </div>
            </header>
            <img src={src} alt={alt} className="mx-auto max-h-[72dvh] w-full rounded-lg border border-gray-200 bg-gray-50 object-contain" />
          </DialogContent>
        </Dialog>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Smazat obrázek"
          message="Opravdu chcete odebrat tento obrázek?"
          onConfirm={() => { setConfirmDelete(false); setPreviewOpen(false); onDelete?.(); }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
