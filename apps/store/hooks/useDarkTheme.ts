import React from "react";

import { isDarkTheme } from "@/lib/pos-visual";

const subscribe = (notify: () => void): (() => void) => {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", notify);
  return () => mq.removeEventListener("change", notify);
};

/**
 * Si la pantalla se está pintando en oscuro.
 *
 * El tema es un dato de fuera de React —lo dicta el sistema operativo y puede
 * cambiar con la aplicación abierta—, así que se lee con `useSyncExternalStore`
 * en vez de con un efecto que escriba estado: así no hay un primer pintado en
 * claro que salte a oscuro un instante después.
 *
 * En el servidor devuelve `false`: no hay `matchMedia` y el HTML se genera
 * igual para todos.
 */
const useDarkTheme = (): boolean =>
  React.useSyncExternalStore(subscribe, isDarkTheme, () => false);

export default useDarkTheme;
