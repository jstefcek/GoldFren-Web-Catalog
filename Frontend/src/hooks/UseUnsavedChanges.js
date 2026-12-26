import { createContext, useContext, useId, useLayoutEffect } from "react";

export const UnsavedChangesContext = createContext(null);

export function useUnsavedChanges(dirty) {
  const id = useId();
  const { add, remove, confirm } = useContext(UnsavedChangesContext);
  useLayoutEffect(() => {
    if (!dirty) return;
    add(id);
    return () => remove(id);
  }, [add, dirty, id, remove]);

  return {
    close: (action) => confirm(action, id),
    release: () => remove(id),
  };
}
