"use client";

import React from "react";

const MENU_ATTRIBUTE = "data-menu";
const COLLAPSED_VALUE = "collapsed";
const STORAGE_KEY = "nicore_menu";

/**
 * El estado vive en `<html data-menu>` y no en React: el script de
 * `app/layout.tsx` lo pone antes de pintar y el CSS decide el ancho desde ahí,
 * así que un menú plegado no parpadea al hidratar. Este módulo solo lo lee,
 * lo escribe y avisa de los cambios.
 */
const subscribeToMenuAttribute = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [MENU_ATTRIBUTE],
  });
  return () => observer.disconnect();
};

const readIsCollapsed = (): boolean =>
  document.documentElement.getAttribute(MENU_ATTRIBUTE) === COLLAPSED_VALUE;

const readIsCollapsedOnServer = (): boolean => false;

const writeIsCollapsed = (isCollapsed: boolean): void => {
  if (isCollapsed) {
    document.documentElement.setAttribute(MENU_ATTRIBUTE, COLLAPSED_VALUE);
  } else {
    document.documentElement.removeAttribute(MENU_ATTRIBUTE);
  }

  try {
    if (isCollapsed) window.localStorage.setItem(STORAGE_KEY, COLLAPSED_VALUE);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Almacenamiento bloqueado: el plegado dura la sesión, que es aceptable.
  }
};

/** Ctrl/⌘+B no debe robarle la tecla a quien está escribiendo. */
const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable='true']") !== null
  );
};

/**
 * Plegado de la barra lateral: estado recordado y atajo `Ctrl/⌘ + B`.
 *
 * `isShortcutEnabled` es falso en las pantallas sin barra (el POS), donde el
 * atajo no significa nada.
 */
export const useSidebarCollapse = (isShortcutEnabled: boolean) => {
  const isCollapsed = React.useSyncExternalStore(
    subscribeToMenuAttribute,
    readIsCollapsed,
    readIsCollapsedOnServer,
  );

  const toggle = React.useCallback((): void => {
    writeIsCollapsed(!readIsCollapsed());
  }, []);

  React.useEffect((): (() => void) | undefined => {
    if (!isShortcutEnabled) return undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      const isShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "b";

      if (!isShortcut || isTypingTarget(event.target)) return;

      event.preventDefault();
      toggle();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isShortcutEnabled, toggle]);

  return { isCollapsed, toggle };
};
