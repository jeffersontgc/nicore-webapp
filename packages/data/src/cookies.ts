/**
 * Nombre de la cookie del access token.
 *
 * **Cada app necesita el suyo.** Los navegadores no aíslan cookies por puerto:
 * `localhost:3001` y `localhost:3002` son el mismo origen a efectos de cookies,
 * así que con un nombre compartido la sesión de la tienda y la del console se
 * pisan entre sí. Los síntomas son feos y confusos: entrás al console con un
 * token de tienda, el proxy te deja pasar —no puede ver el rol— y después falla
 * cada consulta; o un token viejo de una ensucia la otra.
 *
 * En producción, con dominios distintos, el problema no existiría. Se separa
 * igual porque el desarrollo es donde se trabaja todos los días.
 */
export const ACCESS_COOKIE: string =
  process.env.NEXT_PUBLIC_ACCESS_COOKIE ?? "nicore_token";

/**
 * Cookie httpOnly del refresh token. La pone el backend, así que su nombre no
 * se puede elegir desde aquí.
 *
 * Consecuencia conocida: **también se comparte entre las dos apps en
 * desarrollo.** Iniciar sesión en el console invalida el refresh de la tienda y
 * al revés, porque el backend rota el token en cada renovación. No se puede
 * estar dentro de las dos a la vez desde el mismo navegador.
 *
 * No rompe nada —el acceso lo decide el access token, que sí está separado— y
 * en producción, con dominios distintos, desaparece. Si algún día molesta, la
 * salida es servir las apps en hosts distintos (`console.localhost`), que las
 * cookies sí se aíslan por host.
 */
export const REFRESH_COOKIE = "ms_refresh_token";
