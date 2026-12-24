import { useEffect, useRef } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../../components/ui/shadcn/dropdown-menu";

export function HeaderDropdown({ id, menus, trigger, children, ...contentProps }) {
  const { active, setActive } = menus;
  const mode = active?.id === id ? active.mode : null;
  const delay = useRef();
  const hoverOpened = useRef(false);
  const triggerElement = useRef(null);
  const content = useRef(null);

  useEffect(() => () => window.clearTimeout(delay.current), []);

  const setOpen = (open) => {
    window.clearTimeout(delay.current);
    if (open) {
      hoverOpened.current = false;
      setActive({ id, mode: "active" });
    } else {
      setActive((current) => current?.id === id ? null : current);
    }
  };

  // Give the pointer time to cross the gap between the trigger and the menu.
  const enterTrigger = (event) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(delay.current);
    if (mode) return;
    delay.current = window.setTimeout(() => {
      hoverOpened.current = true;
      setActive({ id, mode: "hover" });
    }, 140);
  };

  const leave = (event) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(delay.current);
    if (mode !== "hover") return;
    delay.current = window.setTimeout(() => {
      setActive((current) => current?.id === id && current.mode === "hover" ? null : current);
    }, 230);
  };

  // Clicking or using the keyboard turns a hover preview into an active menu.
  const activate = (event, focusTarget) => {
    if (mode !== "hover") return;
    event.preventDefault();
    setOpen(true);
    focusTarget?.focus({ preventScroll: true });
  };

  return (
    <DropdownMenu modal={false} open={Boolean(mode)} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        asChild
        ref={triggerElement}
        data-public-menu-trigger=""
        onPointerEnter={enterTrigger}
        onPointerLeave={leave}
        onPointerDown={(event) => {
          window.clearTimeout(delay.current);
          if (event.button === 0 && !event.ctrlKey) activate(event, content.current);
        }}
        onKeyDown={(event) => {
          window.clearTimeout(delay.current);
          if (["Enter", " ", "ArrowDown"].includes(event.key)) {
            activate(event, content.current?.querySelector('[role="menuitem"]:not([data-disabled])'));
          }
        }}
      >
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        {...contentProps}
        ref={content}
        onPointerEnter={() => window.clearTimeout(delay.current)}
        onPointerLeave={leave}
        onInteractOutside={(event) => {
          if (triggerElement.current?.contains(event.detail.originalEvent.target)) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => { if (hoverOpened.current) event.preventDefault(); }}
        onCloseAutoFocus={(event) => {
          const openTrigger = document.querySelector('[data-public-menu-trigger][aria-expanded="true"]');
          if (hoverOpened.current || (openTrigger && openTrigger !== triggerElement.current)) {
            event.preventDefault();
          }
        }}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
