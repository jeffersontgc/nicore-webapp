import { useSyncExternalStore } from "react";

/**
 * El puente con los aparatos del mostrador.
 *
 * ─── Por qué existe ─────────────────────────────────────────────────────────
 *
 * **Un navegador no puede emparejar una impresora de tickets.** No es una
 * limitación que se pueda esquivar con más código:
 *
 * - Web Bluetooth solo habla **BLE (GATT)**. Casi toda térmica —y todas las de
 *   mostrador— usan **Bluetooth clásico con perfil de puerto serie**, que el
 *   navegador no ve.
 * - WebUSB no puede reclamar un aparato que el sistema ya tiene tomado con su
 *   propio controlador, que es lo normal en Windows con una impresora
 *   instalada.
 * - Web Serial existe, pero solo en Chrome de escritorio y detrás de un permiso
 *   por sesión: no sirve para un mostrador que se abre por la mañana y no se
 *   toca hasta la noche.
 *
 * Lo que sí funciona hoy en el navegador es el **lector de códigos**, porque no
 * hay nada que emparejar: se comporta como un teclado y escribe en el campo que
 * tenga el foco.
 *
 * ─── Cómo se resuelve ───────────────────────────────────────────────────────
 *
 * Este archivo declara **el contrato** y no lo implementa. Cuando la aplicación
 * corra dentro de Tauri, el proceso nativo publicará `window.__nicoreDevices`
 * con estas cuatro funciones y todo lo de arriba pasa a funcionar sin tocar
 * ninguna pantalla. Mientras tanto, `bridge()` devuelve `null` y la interfaz
 * dice con todas las letras que hace falta la aplicación de escritorio, en vez
 * de fingir que busca y no encontrar nada.
 *
 * Lo que **no** depende del puente y funciona desde ya: registrar un aparato a
 * mano, elegirlo del catálogo, marcar el predeterminado y reportar uno que no
 * funciona. Es la parte que sobrevive al cambio de envoltorio.
 */

/** Lo que el sistema encontró: un candidato a emparejar. */
export interface DiscoveredDevice {
  /** Cómo se anuncia. Es la pista principal para reconocerlo. */
  name: string;
  /** MAC, `VID:PID`, ruta del puerto o IP. */
  identifier: string;
  transport: "bluetooth" | "usb" | "serial" | "network";
  /** Si el sistema ya lo tiene emparejado a nivel de sistema operativo. */
  paired?: boolean;
  /**
   * Señas sueltas para reconocerlo en el catálogo.
   *
   * Lo que se le pasa a `identifyDevice`, que las compara contra los
   * `match_patterns` de cada modelo. El puente pone acá lo que el sistema sabe
   * y no cabe en el nombre: el `vid:pid` con que se presenta por USB
   * —`04b8:0e28`—, el nombre del fabricante, el del producto.
   *
   * Va aparte del nombre a propósito: mezclarlo daría «Impresora (04b8:0e28)»
   * en la lista, que es ruido para quien está eligiendo su impresora.
   */
  hints?: string[];
}

export interface ProbeResult {
  ok: boolean;
  /** Qué falló, en el idioma del sistema. Se guarda tal cual en el reporte. */
  error?: string;
}

/**
 * Lo que el proceso nativo tiene que publicar.
 *
 * Cuatro funciones, y ninguna de más: descubrir, emparejar, probar e imprimir.
 * Todo lo demás —qué modelo es, cuál es la predeterminada, qué se reportó— vive
 * en el servidor y no necesita al puente.
 */
export interface DeviceBridge {
  /** Qué hay alrededor. `transport` acota la búsqueda. */
  discover(
    transport?: DiscoveredDevice["transport"],
  ): Promise<DiscoveredDevice[]>;
  /** Empareja a nivel de sistema. El PIN lo pide el sistema, no nosotros. */
  pair(identifier: string): Promise<ProbeResult>;
  /** Manda algo mínimo y dice si respondió. */
  probe(identifier: string, kind: string): Promise<ProbeResult>;
  /** Imprime una prueba: una línea, la fecha y un corte. */
  printTest(identifier: string, paperWidthMm: number): Promise<ProbeResult>;
}

declare global {
  interface Window {
    __nicoreDevices?: DeviceBridge;
  }
}

/** El puente, o `null` si esto es un navegador a secas. */
export const bridge = (): DeviceBridge | null => {
  if (typeof window === "undefined") return null;
  return window.__nicoreDevices ?? null;
};

/** Si se puede descubrir y emparejar de verdad desde acá. */
export const canPair = (): boolean => bridge() !== null;

/**
 * Lo mismo, pero seguro de usar en el render.
 *
 * `canPair()` mira `window`, que en el servidor no existe: llamarlo durante el
 * render hace que el servidor pinte «no hay puente» y el cliente «sí lo hay»,
 * y React se encuentra dos árboles distintos al hidratar.
 *
 * `useSyncExternalStore` es la herramienta exacta para esto —leer algo que vive
 * fuera de React, con una respuesta distinta en el servidor— y evita el arreglo
 * casero de `useState` más `useEffect`, que además chocaría con la regla del
 * proyecto de no llamar a `setState` dentro de un efecto.
 *
 * La suscripción no hace nada porque **el puente no aparece a mitad de sesión**:
 * el proceso nativo lo publica antes de cargar la página. Si algún día se
 * inyectara más tarde, este es el sitio donde se avisaría.
 */
export const useHasBridge = (): boolean =>
  useSyncExternalStore(
    () => () => undefined,
    () => canPair(),
    () => false,
  );

/**
 * Lo que se sabe del equipo donde corre esto.
 *
 * Se adjunta a los reportes. Sin esto, trabajar el soporte de un aparato
 * empieza por llamar a la tienda a preguntar qué sistema tienen.
 */
export const diagnostics = (): Record<string, unknown> => {
  if (typeof window === "undefined") return {};
  return {
    userAgent: window.navigator.userAgent,
    platform: (window.navigator as Navigator & { platform?: string }).platform,
    language: window.navigator.language,
    hasBridge: canPair(),
  };
};
