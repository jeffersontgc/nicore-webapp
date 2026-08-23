import Cookies from "js-cookie";

import { ACCESS_COOKIE } from "./cookies";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

/**
 * Guarda el access token.
 *
 * La cookie dura lo mismo que el refresh del backend (7 días) a propósito: el
 * access vence en 15 minutos, pero mientras el refresh siga vivo la sesión se
 * puede renovar. Si la cookie muriera con el access, el middleware perdería la
 * pista del usuario cada cuarto de hora.
 */
export const setAccessToken = (token: string): void => {
  Cookies.set(ACCESS_COOKIE, token, {
    expires: 7,
    path: "/",
    sameSite: "strict",
  });
};

export const getAccessToken = (): string | undefined => {
  return typeof document === "undefined" ? undefined : Cookies.get(ACCESS_COOKIE);
};

/**
 * Renueva el access token con el refresh (cookie httpOnly `ms_refresh_token`,
 * que pone el backend y este código no puede leer).
 *
 * Usa `fetch` directo y no Apollo: si pasara por el cliente, el error link
 * volvería a dispararse ante un fallo y entraría en bucle.
 *
 * `credentials: "include"` es obligatorio — sin eso la cookie del refresh no
 * viaja y la renovación falla siempre.
 */
export const refreshAccessToken = async (): Promise<boolean> => {
  try {
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        query: "mutation RefreshToken { refreshToken { accessToken expiresIn } }",
      }),
    });

    /*
     * Un servidor caído no es una sesión vencida.
     *
     * Sin esta comprobación, un 502 hacía explotar `res.json()`, el `catch` de
     * abajo lo tomaba por «no se pudo renovar» y sacaba al usuario a la
     * pantalla de entrar. Perder la sesión porque el proxy tosió es de las
     * cosas que más rabia dan.
     */
    if (!res.ok) return false;

    const json = (await res.json()) as {
      data?: { refreshToken?: { accessToken?: string } };
    };

    const token = json.data?.refreshToken?.accessToken;
    if (!token) return false;

    setAccessToken(token);
    return true;
  } catch {
    return false;
  }
};

/**
 * Termina la sesión en el cliente y saca al usuario de la app.
 *
 * Navega con `window.location` y no con el router a propósito: hace falta una
 * recarga completa para tirar la caché de Apollo y el estado de React. Con
 * `router.push()` el árbol sobrevive, y la pantalla siguiente puede pintar
 * datos de la sesión que se acaba de cerrar.
 *
 * El destino se pasa porque las dos apps tienen su login en sitios distintos:
 * `/auth/login` en store, `/login` en console.
 */
export const endSession = (loginPath: string = "/auth/login"): void => {
  Cookies.remove(ACCESS_COOKIE, { path: "/" });

  if (typeof window === "undefined") return;

  // `loginPath` puede traer query (`?reason=…`), así que se compara solo la
  // ruta: si no, estando ya en el login la comparación nunca coincide y se
  // recarga la página en bucle.
  const target: string = loginPath.split("?")[0];
  if (window.location.pathname === target) return;

  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa deliberada, ver arriba
  window.location.href = loginPath;
};
