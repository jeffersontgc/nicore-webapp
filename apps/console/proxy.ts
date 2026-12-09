import { type NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  authenticate,
  AuthStatus,
  REFRESH_COOKIE,
} from "@nicore/data/server";

/** Prefijos que exigen sesión. Al agregar una sección nueva, agregarla aquí. */
const PROTECTED = [
  "/dashboard",
  "/stores",
  "/plans",
  "/overdue",
  "/billing",
  "/revenue",
  "/catalogs",
  "/users",
  "/audit",
  "/devices",
  "/reports",
];

/**
 * Proxy del console.
 *
 * **No comprueba que el usuario sea de plataforma**, y no puede: el access
 * token no lleva el rol. Aquí solo se verifica que haya sesión viva. Que la
 * cuenta sea de alcance `SYSTEM` lo garantiza `signInConsole` al entrar, y lo
 * impone el backend con `PlatformAdminGuard` en cada consulta.
 *
 * Tampoco mira `rst`: la suspensión es de tiendas, no del personal de Nicore.
 */
export const proxy = async (request: NextRequest) => {
  const { canContinue, status } = await authenticate(request, {
    protectedPaths: PROTECTED,
  });

  if (canContinue) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);

  // Token vencido con refresh vivo: se renueva sin que el usuario se entere.
  // Es el ÚNICO caso que va a /auth/refresh.
  if (
    status === AuthStatus.EXPIRED_TOKEN &&
    request.cookies.has(REFRESH_COOKIE)
  ) {
    const refresh = new URL("/auth/refresh", request.url);
    refresh.searchParams.set(
      "next",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(refresh);
  }

  if (status === AuthStatus.EXPIRED_TOKEN) {
    loginUrl.searchParams.set("reason", "session_expired");
    return NextResponse.redirect(loginUrl);
  }

  // Token presente pero ilegible: firmado con otro secreto, corrupto, o de la
  // otra app. Renovar no arregla nada —el token nuevo fallaría igual— y
  // reintentarlo es justo lo que produce un bucle infinito de renovaciones.
  // Se tira la cookie y se manda a login.
  const response = NextResponse.redirect(loginUrl);
  if (request.cookies.has(ACCESS_COOKIE)) {
    response.cookies.delete(ACCESS_COOKIE);
  }
  return response;
};

export const config = {
  // `/graphql` se reenvía al backend (rewrite): no es una página y no lleva sesión.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|graphql$).*)"],
};
