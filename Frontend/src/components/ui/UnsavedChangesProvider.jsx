import { useCallback, useMemo, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { useTranslation } from "react-i18next";
import { UnsavedChangesContext } from "../../hooks/UseUnsavedChanges";
import { Button } from "./shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./shadcn/dialog";

function warnBeforeUnload(event) {
  event.preventDefault();
  event.returnValue = "";
}

export default function UnsavedChangesProvider({ children }) {
  const { t } = useTranslation();
  const dirty = useRef(new Set());
  const opener = useRef(null);
  const [pendingClose, setPendingClose] = useState(null);

  const add = useCallback((id) => {
    if (!dirty.current.size) window.addEventListener("beforeunload", warnBeforeUnload);
    dirty.current.add(id);
  }, []);
  const remove = useCallback((id) => {
    dirty.current.delete(id);
    if (!dirty.current.size) window.removeEventListener("beforeunload", warnBeforeUnload);
  }, []);
  const clear = useCallback(() => {
    dirty.current.clear();
    window.removeEventListener("beforeunload", warnBeforeUnload);
    setPendingClose(null);
  }, []);
  const confirm = useCallback((action, id) => {
    const needsConfirmation = id === undefined ? dirty.current.size > 0 : dirty.current.has(id);
    if (needsConfirmation) setPendingClose(() => action);
    else action();
  }, []);
  const context = useMemo(() => ({ add, remove, clear, confirm }), [add, remove, clear, confirm]);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty.current.size > 0 && (
      currentLocation.pathname !== nextLocation.pathname
      || currentLocation.search !== nextLocation.search
      || currentLocation.hash !== nextLocation.hash
    )
  );
  const navigating = blocker.state === "blocked";
  const stay = () => {
    if (navigating) blocker.reset();
    setPendingClose(null);
  };
  const discard = () => {
    setPendingClose(null);
    if (navigating) blocker.proceed();
    else pendingClose?.();
  };

  return (
    <UnsavedChangesContext.Provider value={context}>
      {children}
      {(navigating || pendingClose) && (
        <Dialog open onOpenChange={(open) => { if (!open) stay(); }}>
          <DialogContent
            layer="z-[70]"
            role="alertdialog"
            onOpenAutoFocus={() => { opener.current = document.activeElement; }}
            onCloseAutoFocus={(event) => {
              if (opener.current?.isConnected) {
                event.preventDefault();
                opener.current.focus();
              }
            }}
          >
            <DialogTitle className="text-lg font-semibold">{t("unsaved.title")}</DialogTitle>
            <DialogDescription className="mt-2 text-sm text-gray-600">{t("unsaved.description")}</DialogDescription>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={stay}>{t("unsaved.stay")}</Button>
              <Button onClick={discard}>{t("unsaved.discard")}</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </UnsavedChangesContext.Provider>
  );
}
