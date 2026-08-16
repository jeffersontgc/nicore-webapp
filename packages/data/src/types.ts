/** Resultado de evaluar el acceso a una ruta en el proxy. */
export enum AuthStatus {
  /** El token venció; puede haber refresh para renovarlo. */
  EXPIRED_TOKEN = "EXPIRED_TOKEN",
  /** No hay token, o la firma no valida. */
  INVALID_TOKEN = "INVALID_TOKEN",
  /** Sesión restringida por suspensión de la tienda. */
  SUSPENDED = "SUSPENDED",
}

export interface AuthGuardResult {
  canContinue: boolean;
  status?: AuthStatus;
}

/**
 * Lo que el backend firma dentro del access token.
 *
 * Ojo con lo que **no** está: no hay `role`. El backend lo excluye a propósito
 * —un JWT que el cliente puede leer no es sitio para permisos— y resuelve el
 * rol contra la base de datos en cada petición.
 */
export interface AccessTokenPayload {
  /** uuid del usuario */
  sub: string;
  email: string;
  /** uuid de la membresía (`users_tenants`) con la que opera la sesión */
  tid: string;
  /** true si la tienda está suspendida y la sesión va en modo restringido */
  rst?: boolean;
  iat?: number;
  exp?: number;
}

/** Credenciales de inicio de sesión. Coincide con `LoginInput` del backend. */
export interface SignInInput {
  email: string;
  password: string;
  /** Solo hace falta si el usuario pertenece a varias cuentas. */
  tenantUuid?: string;
  /** Nombre del dispositivo, para identificar la sesión. */
  deviceName?: string;
}

/** Usuario que devuelve el backend al abrir sesión. */
export interface AuthUser {
  uuid: string;
  firstname?: string | null;
  lastname?: string | null;
  email: string;
}

/** Respuesta de `signIn` y `signInConsole`. El refresh viaja en cookie. */
export interface AuthResult {
  accessToken: string;
  expiresIn: number;
  user: AuthUser;
}
