import { useEffect, useState } from "react";
import { readViewState, writeViewState } from "../utils/viewState";

export function useRememberedState(key, initialValue) {
  const [value, setValue] = useState(() => key ? readViewState(key, initialValue) : initialValue);
  useEffect(() => {
    if (key) writeViewState(key, value);
  }, [key, value]);
  return [value, setValue];
}
