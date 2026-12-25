import { useEffect, useState } from "react";

const delayMs = 150;

export function useGridFilterDebounce(encoded, enabled = true) {
  const [applied, setApplied] = useState(encoded);

  useEffect(() => {
    if (!enabled || encoded === applied) return;
    const timer = setTimeout(() => setApplied(encoded), encoded ? delayMs : 0);
    return () => clearTimeout(timer);
  }, [applied, enabled, encoded]);

  return {
    applied: encoded ? applied : "",
    waiting: Boolean(enabled && encoded && applied !== encoded),
  };
}
