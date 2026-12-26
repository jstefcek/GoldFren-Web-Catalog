import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import { readViewState, writeViewState } from "../utils/viewState";

export function useViewScroll(contentRef, { viewportRef, scope }) {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef(null);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const scroller = viewportRef?.current ?? window;
    if (!content) return;
    const route = pathname + search;
    const key = `${scope}.scroll.${route}`;
    const pathChanged = previous.current !== pathname;
    previous.current = pathname;
    const isWindow = scroller === window;
    const read = () => isWindow ? window.scrollY : scroller.scrollTop;
    const limit = () => isWindow
      ? document.documentElement.scrollHeight - window.innerHeight
      : scroller.scrollHeight - scroller.clientHeight;
    const move = (top) => scroller.scrollTo({ top, left: 0, behavior: "instant" });
    const restore = navigationType === "POP" || (pathChanged && Boolean(viewportRef));
    const saved = readViewState(key, 0);
    let target = hash ? null : restore && Number.isFinite(saved) ? saved : pathChanged ? 0 : null;
    let last = read();
    let frame = 0;

    function tryRestore() {
      if (target === null || limit() < target - 1) return;
      const top = target;
      target = null;
      move(top);
      last = read();
      writeViewState(key, last);
      observer.disconnect();
    }

    function onScroll() {
      if (target !== null) return;
      last = read();
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          writeViewState(key, last);
        });
      }
    }

    function beginInteraction() {
      if (target === null) return;
      target = null;
      observer.disconnect();
      onScroll();
    }

    function snapshot() {
      if (target !== null) return;
      last = read();
      writeViewState(key, last);
    }

    const observer = new ResizeObserver(tryRestore);
    if (target !== null) {
      observer.observe(content);
      tryRestore();
    } else {
      onScroll();
    }
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("wheel", beginInteraction, { passive: true });
    scroller.addEventListener("touchstart", beginInteraction, { passive: true });
    scroller.addEventListener("keydown", beginInteraction);
    document.addEventListener("click", snapshot, true);
    window.addEventListener("pagehide", snapshot);

    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("wheel", beginInteraction);
      scroller.removeEventListener("touchstart", beginInteraction);
      scroller.removeEventListener("keydown", beginInteraction);
      document.removeEventListener("click", snapshot, true);
      window.removeEventListener("pagehide", snapshot);
      if (frame) {
        cancelAnimationFrame(frame);
        writeViewState(key, last);
      }
    };
  }, [contentRef, hash, navigationType, pathname, scope, search, viewportRef]);
}
