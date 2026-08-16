import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

import { ACCESS_COOKIE } from "./cookies";
import {
  type AccessTokenPayload,
  type AuthGuardResult,
  AuthStatus,
} from "./types";

interface AuthenticateOptions {
  /** Prefijos de ruta que exigen sesión. Todo lo demás pasa. */
  protectedPaths: string[];
  /**
   * Ruta a la que puede llegar una sesión suspendida. Si se omite, la
   * suspensión no se comprueba — es lo correcto en el console, donde el
   * usuario es de plataforma y no le aplica.
   */
  suspensionPath?: string;
}

/**
 * Verifica el access token y decide si la ruta se puede servir.
 *
 * **Qué puede y qué no puede hacer.** El access token no lleva el rol —el
 * backend lo excluye a propósito— así que aquí no se distingue un dueño de un
 * vendedor, ni un usuario de plataforma de uno de tienda. Lo que sí lleva es
 * `rst`, la marca de sesión restringida por suspensión, y eso sí se comprueba.
 *
 * En consecuencia responde una sola pregunta: *¿hay sesión viva y no
 * suspendida?* El resto lo resuelve la app consultando `myTenants`, y quien lo
 * impone de verdad es el backend en cada consulta. Esto no es una carencia: el
 * guard del borde no es una frontera de seguridad, es una comodidad para no
 * pintar pantallas que después fallan.
 */
export const authenticate = async (
  request: NextRequest,
  { protectedPaths, suspensionPath }: AuthenticateOptions,
): Promise<AuthGuardResult> => {
  const { pathname } = request.nextUrl;

  const needsSession = protectedPaths.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!needsSession) return { canContinue: true };

  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) {
    return { canContinue: false, status: AuthStatus.INVALID_TOKEN };
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    // Sin secreto no se puede verificar nada. Se falla cerrado a propósito:
    // dejar pasar por un fallo de configuración es peor que un 500 visible.
    throw new Error("Falta JWT_SECRET. El proxy no puede verificar la sesión.");
  }

  try {
    const { payload } = await jwtVerify<AccessTokenPayload>(
      token,
      new TextEncoder().encode(secret),
    );

    if (suspensionPath && payload.rst === true && pathname !== suspensionPath) {
      return { canContinue: false, status: AuthStatus.SUSPENDED };
    }

    return { canContinue: true };
  } catch (error) {
    // `jose` lanza JWTExpired con code ERR_JWT_EXPIRED cuando solo venció.
    const code = (error as { code?: string })?.code;
    if (code === "ERR_JWT_EXPIRED") {
      return { canContinue: false, status: AuthStatus.EXPIRED_TOKEN };
    }
    return { canContinue: false, status: AuthStatus.INVALID_TOKEN };
  }
};
