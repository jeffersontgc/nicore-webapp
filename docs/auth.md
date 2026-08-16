# Autenticación

Adaptado al backend `pos-be`. Antes de copiar patrones de marketworks-fe, leer
la sección **"Lo que aquí no se puede hacer"** — es la diferencia de fondo.

## Tokens

| Token | Vida | Dónde vive | Contenido |
|---|---|---|---|
| **Access token** | 15 min | Cookie propia de cada app, legible por el cliente | `{ sub, email, tid, rst? }` |
| **Refresh token** | 7 días | Cookie **httpOnly** `ms_refresh_token`, la pone el backend | `{ sub, sid, tid }` |

La cookie del access dura 7 días a propósito, aunque el token venza en 15
minutos: mientras el refresh siga vivo la sesión se puede renovar, y si la
cookie muriera con el token, el proxy perdería la pista del usuario cada cuarto
de hora.

El refresh es httpOnly: JavaScript no lo puede leer. Toda petición que necesite
renovar debe ir con `credentials: "include"` o la cookie no viaja.

### Cada app tiene su propia cookie

| App | Cookie del access token |
|---|---|
| store | `nicore_store_token` |
| console | `nicore_console_token` |

Se declara en `NEXT_PUBLIC_ACCESS_COOKIE` del `.env.local` de cada app.

**Por qué no una sola.** Los navegadores **no aíslan cookies por puerto**:
`localhost:3001` y `localhost:3002` son el mismo origen a efectos de cookies.
Con un nombre compartido, la sesión de la tienda y la del console se pisan, y
los síntomas son confusos: entrás al console con un token de tienda, el proxy te
deja pasar —no puede ver el rol— y después falla cada consulta; o un token viejo
de una ensucia la otra.

En producción, con dominios distintos, el problema no existiría. Se separan
igual porque el desarrollo es donde se trabaja todos los días.

**Lo que sigue compartido: el refresh.** `ms_refresh_token` lo pone el backend,
así que su nombre no se elige desde aquí. Consecuencia conocida: **no se puede
estar dentro de las dos apps a la vez desde el mismo navegador** —entrar en una
invalida el refresh de la otra, porque el backend lo rota en cada renovación—.
No rompe nada, porque el acceso lo decide el access token, que sí está separado.
Si algún día molesta, la salida es servir las apps en hosts distintos
(`console.localhost`), que las cookies sí se aíslan por host.

### El payload, y lo que no trae

```ts
interface AccessTokenPayload {
  sub: string;    // uuid del usuario
  email: string;
  tid: string;    // uuid de la membresía (users_tenants) de esta sesión
  rst?: boolean;  // sesión restringida: la tienda está suspendida
  iat?: number;
  exp?: number;
}
```

**No hay `role`.** Es una decisión del backend, no un olvido: el payload de un
JWT que el cliente puede leer no es sitio para permisos. El rol se resuelve
consultando `users_tenants` en cada petición (`JwtStrategy.validate`), de modo
que revocar a alguien surte efecto de inmediato en vez de esperar a que expire
su token.

Verificado contra el backend en marcha: los claims que llegan son
`sub, email, tid, iat, exp`.

## Lo que aquí no se puede hacer

En marketworks-fe el middleware lee `payload.role` y protege `/client/**` y
`/professional/**` por rol. **Aquí eso es imposible**, porque el rol no está en
el token.

Consecuencias, y qué se hace en su lugar:

| Quiero… | Cómo se resuelve |
|---|---|
| Bloquear una ruta sin sesión | El proxy: verifica firma y expiración |
| Bloquear una tienda suspendida | El proxy: mira `rst` en el payload |
| Ocultarle a un vendedor la pantalla del dueño | En la app, con `myTenants` (`isOwner`, `role.code`) |
| **Impedir** que un vendedor lea datos del dueño | **El backend.** `StoreOwnerGuard` y `TenantGuard` |

La última fila es la importante. El guard del borde es **comodidad, no
seguridad**: evita pintar una pantalla que después va a fallar. Quien autoriza
de verdad es el backend, en cada consulta. Si algún día alguien propone meter
el rol en el token para simplificar el proxy, el precio es que un token robado
o manipulado en su contenido pase a decidir permisos.

## El proxy

El `proxy.ts` de cada app + `authenticate()` de `@nicore/data/server`. En Next
16 el convenio `middleware` se renombró a `proxy`; mismo momento de ejecución,
nombre nuevo.

`authenticate()` responde una sola pregunta: *¿hay sesión viva y no suspendida?*

```
¿La ruta es protegida?          no ──► pasa
        │ sí
¿Hay cookie access_token?       no ──► INVALID_TOKEN
        │ sí
¿jose valida la firma?          no ──► INVALID_TOKEN / EXPIRED_TOKEN
        │ sí
¿payload.rst === true?          sí ──► SUSPENDED
        │ no
       pasa
```

Y `proxy.ts` decide el destino:

| Estado | Con `ms_refresh_token` | Sin él |
|---|---|---|
| `EXPIRED_TOKEN` | `/auth/refresh?next=…` (renovación silenciosa) | login con `?reason=session_expired` |
| `INVALID_TOKEN` | **login, borrando la cookie** | ídem |
| `SUSPENDED` | `/suspendida` | `/suspendida` |

El login es `/auth/login` en store y `/login` en console.

### Por qué un token ilegible no se renueva

Un `INVALID_TOKEN` es un token presente pero que no verifica: firmado con otro
secreto, corrupto, o sobrante de la otra app. Mandarlo a renovar **produce un
bucle infinito**: la renovación funciona, emite un token nuevo, el proxy lo
rechaza por el mismo motivo de fondo, y vuelve a mandar a renovar. Se ve como
decenas de mutaciones `RefreshToken` con 200 y la pantalla clavada en
"Renovando tu sesión…".

Por eso solo `EXPIRED_TOKEN` va a renovar. Un token ilegible tira la cookie y
manda a login, que es la única salida que realmente arregla el estado.

La pantalla `/auth/refresh` lleva además su propio tope: si vuelve a pisarse en
menos de 8 segundos, cierra la sesión en vez de renovar otra vez. Es una red por
si aparece otro camino al mismo bucle.

Verificado, los cinco casos:

```
token válido                   -> 200
token vencido + refresh vivo   -> /auth/refresh?next=/dashboard
token vencido sin refresh      -> /login?reason=session_expired
token corrupto                 -> /login  + borra la cookie
cookie de la otra app          -> /login
```

Las rutas protegidas se declaran por prefijo en el `proxy.ts` **de cada app** y
se pasan a `authenticate()`:

```ts
// apps/console/proxy.ts
const PROTECTED = ["/dashboard", "/tiendas", "/planes", "/mora", "/cobranza",
                   "/recaudacion", "/catalogos", "/usuarios", "/auditoria",
                   "/reportes"];
```

El console pasa `protectedPaths` pero **no** `suspensionPath`: la suspensión es
de tiendas, no del personal de Nicore, así que ahí ni se mira `rst`.

Y tampoco comprueba que el usuario sea de plataforma — no puede, porque el rol
no está en el token. Eso lo garantiza `signInConsole` al entrar, y lo impone
`PlatformAdminGuard` en cada consulta.

**Si falta `JWT_SECRET`, el guard lanza.** Falla cerrado a propósito: dejar
pasar por un fallo de configuración es peor que un 500 visible.

### El secreto es compartido

`JWT_SECRET` en `.env.local` debe ser **exactamente** el mismo que el del
backend. Si no coincide, `jose` rechaza todos los tokens y nadie entra nunca.

Comprobado: con el secreto correcto la firma valida; con otro secreto, o con el
token alterado en un carácter, se rechaza.

## Suspensión por falta de pago

El backend suspende tiendas que no pagaron. Lo que pasa al iniciar sesión:

| Quién | Qué recibe |
|---|---|
| Empleado (`is_owner = false`) | Rechazo en el login. No se emite token |
| Dueño (`is_owner = true`) | Token **con `rst: true`** |

Con `rst: true` el backend solo responde `mySuspension` (motivo, saldo,
vencimiento); todo lo demás lo corta `GqlAuthGuard`. El front hace lo propio en
el borde: el proxy manda cualquier ruta protegida a `/suspendida`.

Esa pantalla debe mostrar el motivo, el monto adeudado y el período — y dejar
descargar el histórico, que es la razón por la que el dueño conserva acceso
parcial: parte de esa información tiene obligación legal de guardarla.

## Renovación del token

`refreshAccessToken()` en `packages/data/src/auth-token.ts`:

```ts
await fetch(GRAPHQL_URL, {
  method: "POST",
  credentials: "include",       // sin esto la cookie del refresh no viaja
  body: JSON.stringify({
    query: "mutation RefreshToken { refreshToken { accessToken expiresIn } }",
  }),
});
```

**Usa `fetch` directo, no Apollo.** Si pasara por el cliente, el error link
volvería a dispararse ante un fallo y entraría en bucle.

El backend **rota el refresh con detección de reutilización**: cada renovación
emite un token nuevo y reemplaza el hash guardado. Si llega un refresh que no
coincide con el hash actual, asume robo y revoca la sesión entera. Práctica:
**no dispares dos renovaciones en paralelo** — la segunda llega con el token
viejo y mata la sesión. Si más adelante hay refresco proactivo por temporizador,
tiene que compartir una única promesa en vuelo.

## El error link

Ante `UNAUTHENTICATED`, `packages/data/src/apollo-wrapper.tsx`:

1. Si la operación es `RefreshToken`, no hace nada — la renovación no se
   reintenta a sí misma.
2. Si ya se reintentó (`authRetried` en el contexto), `endSession()`.
3. Si no, renueva y reintenta la operación **una vez** con el token nuevo.

## Dos puertas de entrada

El inicio de sesión está partido en dos mutaciones, una por aplicación:

| Mutación | App | Quién entra | Alcance exigido |
|---|---|---|---|
| `signIn` | store (:3001) | Dueño y vendedor | `STORE` |
| `signInConsole` | console (:3002) | Personal de Nicore | `SYSTEM` |

Si alguien se equivoca de puerta, el backend lo dice al iniciar sesión —"Esta
cuenta no es de personal de plataforma"— en vez de dejarlo entrar a un panel
que después carga en blanco.

Las credenciales inválidas devuelven siempre `Credenciales inválidas`, tanto si
el correo existe como si no.

### El inicio de sesión no pasa por Apollo

`signIn` y `signInConsole` viven en `packages/data/src/sign-in.ts` y usan
`fetch` directo. Tres razones: todavía no hay token que adjuntar, no hay nada
que cachear, y el error link sobra —un 401 aquí es una contraseña equivocada, no
una sesión vencida, y dispararía un intento de renovación sin sentido—. Además
evita cargar el cliente entero en el bundle de la pantalla de login.

```ts
import { signInConsole } from "@nicore/data";

await signInConsole({ email, password });   // guarda el access token en cookie
window.location.assign("/dashboard");       // navegación dura, ver abajo
```

**La navegación posterior es dura, no `router.push`.** El proxy corre en el
servidor y lee la cookie de la petición; con una navegación de cliente puede
servir la ruta antes de que la cookie recién escrita entre en juego.

Los mensajes de error del backend ya están escritos para el usuario, así que se
muestran tal cual en vez de traducir códigos.

## Operaciones del backend

```graphql
mutation { register(input: {...}) { accessToken expiresIn user { uuid email } } }
mutation { signIn(input: { email, password }) { accessToken expiresIn user { uuid } } }
mutation { signInConsole(input: { email, password }) { accessToken expiresIn user { uuid } } }
mutation { refreshToken { accessToken expiresIn } }   # lee la cookie
mutation { logout { status message } }
mutation { logoutAll { status message } }
mutation { changePassword(input: { currentPassword, newPassword }) { status } }
query    { me { uuid firstname lastname email } }
query    { myTenants { uuid isOwner role { code name scope } } }
query    { mySessions { uuid deviceName ipAddress lastUsedAt } }
query    { mySuspension { reason amountDue dueDate } }   # solo en sesión restringida
```

Existe además un espejo REST en `/auth` (`register`, `sign-in`,
`sign-in-console`, `refresh`, `logout`, `logout-all`, `change-password`,
`sessions`) con límite de 30 peticiones cada 15 minutos en producción.

## Roles

Tres, sembrados por migración en el backend:

| Código | Alcance | Quién es |
|---|---|---|
| `SYSTEM` | `SYSTEM` | Personal de Nicore: administra tiendas, planes y cobranza |
| `OWNER` | `STORE` | Dueño del negocio |
| `SELLER` | `STORE` | Vendedor: opera el punto de venta |

Quien se registra por su cuenta recibe `OWNER` con `is_owner = true`. Los
vendedores los da de alta el dueño con `createSeller`, que además crea su ficha
de empleado — sin ella no podría figurar en una venta ni cobrar comisión.

El `SYSTEM` entra por el console con `signInConsole`, y sus consultas van
protegidas con `PlatformAdminGuard`. **No se mezcla** con la app de tienda.

La cuenta `SYSTEM` no se crea por `register` —que siempre da `OWNER`—: se
siembra en el backend con `yarn seed:system`. Ver `pos-be/docs/auth.md`.

## Logout

`logout` limpia la cookie httpOnly en el backend. El cliente borra
`access_token` y resetea el estado. Si el backend falla, se cierra igual en el
cliente: dejar al usuario dentro porque la red se cayó es peor.
