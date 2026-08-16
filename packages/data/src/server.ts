/**
 * Entrada server-only del paquete.
 *
 * `auth-guard` usa `jose` y se ejecuta en el proxy, nunca en el navegador.
 * Se exporta aparte para que no acabe en el bundle del cliente por importar
 * el índice.
 */
export { authenticate } from "./auth-guard";
export { ACCESS_COOKIE, REFRESH_COOKIE } from "./cookies";
export { AuthStatus } from "./types";
export type { AccessTokenPayload, AuthGuardResult } from "./types";
