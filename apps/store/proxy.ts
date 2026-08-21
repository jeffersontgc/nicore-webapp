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
  "/pos",
  "/caja",
  "/devoluciones",
  "/catalogo",
  "/inventario",
  "/clientes",
  "/fiado",
  "/compras",
  "/proveedores",
  "/reportes",
  "/config",
  // Módulos que la barra ya ofrece. Añadir aquí cualquiera nuevo: fuera de esta
  // lista, la ruta se sirve sin sesión.
  "/entregas",
  "/gastos",
  "/tipo-de-cambio",
  "/contabilidad",
  "/empleados",
  "/comisiones",
  "/auditoria",
  "/mi-plan",
];

/**
 * En Next 16 el convenio `middleware` se renombró a `proxy`: mismo momento de
 * ejecución (antes de renderizar la ruta), nombre nuevo.
 */
export const proxy = async (request: NextRequest) => {
  const { canContinue, status } = await authenticate(request, {
    protectedPaths: PROTECTED,
    suspensionPath: "/suspendida",
  });

  if (canContinue) return NextResponse.next();

  // Tienda suspendida: a la pantalla que explica el motivo y el saldo.
  if (status === AuthStatus.SUSPENDED) {
    return NextResponse.redirect(new URL("/suspendida", request.url));
  }

  const loginUrl = new URL("/auth/login", request.url);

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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
