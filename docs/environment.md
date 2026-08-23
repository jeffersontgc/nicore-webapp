# Variables de entorno

Las `NEXT_PUBLIC_*` se exponen al navegador; el resto son server-only. Plantilla
en `.env.example`; los valores reales van en `.env.local`, que no se versiona.

| Variable | Default en código | Usada en | Descripción |
|---|---|---|---|
| `NEXT_PUBLIC_GRAPHQL_URL` | `http://localhost:3000/graphql` | `@nicore/data` | Endpoint GraphQL del backend |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000` | subidas y websocket (cuando existan) | Base URL de la API REST |
| `JWT_SECRET` | — (sin default; **server-only**) | `@nicore/data/server` | Secreto para verificar la firma del access token en el proxy |
| `NEXT_PUBLIC_ACCESS_COOKIE` | `nicore_token` | `@nicore/data` | Nombre de la cookie del access token. **Distinto en cada app** |
| `NODE_ENV` | (lo provee Next) | `@nicore/data` | Activa las devtools de Apollo en `development` |

**Cada app tiene su propio `.env.local`**: `apps/store/.env.local` y
`apps/console/.env.local`. El `JWT_SECRET` debe ser el mismo en las dos y en el
backend.

## `JWT_SECRET` es compartido con el backend

Tiene que ser **exactamente** el mismo valor que el `JWT_SECRET` de
`pos-be/.env`. Si no coincide, `jose` rechaza todos los tokens y nadie entra
nunca — y el síntoma es confuso, porque el login funciona y aun así el proxy
manda a login otra vez.

**No lleva prefijo `NEXT_PUBLIC_`.** Si se lo pusieras, el secreto con el que se
firman las sesiones acabaría en el paquete de JavaScript que se descarga
cualquiera. Solo lo usa el proxy, que corre en el servidor.

`@nicore/data/server` lanza si falta, en vez de dejar pasar. Falla cerrado a
propósito.

## Puertos

| Proceso | Puerto | De dónde sale |
|---|---:|---|
| Backend `pos-be` | 3000 | `PORT` en `pos-be/.env` |
| Tienda (`apps/store`) | 3001 | `next dev -p 3001` |
| Console (`apps/console`) | 3002 | `next dev -p 3002` |

El backend tiene `FRONTEND_URL=http://localhost:3001` y con eso arma su lista de
orígenes permitidos de CORS. **En desarrollo acepta cualquier origen**, así que
el console en :3002 funciona sin tocar nada.

En producción no: hay que agregar el origen del console a la lista del backend.
Si no, sus peticiones —que van con `credentials: "include"`— fallan todas de
golpe, y el síntoma aparece recién al desplegar.

## Cookies

No son variables de entorno, pero configuran la sesión igual:

| Cookie | Quién la pone | Legible por JS | Para qué |
|---|---|---|---|
| `nicore_store_token` | El front de store | Sí | Bearer en Apollo; la verifica el proxy |
| `nicore_console_token` | El front del console | Sí | Ídem, para el console |
| `ms_refresh_token` | El backend | **No** (httpOnly) | Renovar el access token |

El access token lleva un nombre por app porque **las cookies no se aíslan por
puerto**: con un nombre común, store y console se pisan la sesión. El refresh sí
se comparte, y eso impide estar dentro de las dos a la vez en el mismo
navegador. Detalle en [`auth.md`](./auth.md).

`ms_refresh_token` es `httpOnly`, `sameSite: strict` y `secure` en producción.
Cualquier petición que la necesite tiene que ir con `credentials: "include"`.

Detalle en [`auth.md`](./auth.md).

## Puesta en marcha

```bash
# 1. Backend arriba (desde pos-be/)
docker compose up -d
yarn migrations:run
yarn start:dev            # :3000

# 2. Frontend (desde post-webapp/)
cp apps/store/.env.example apps/store/.env.local
cp apps/console/.env.example apps/console/.env.local
# → pegá en JWT_SECRET, en ambos, el mismo valor que tiene pos-be/.env
yarn install              # desde la raíz: instala todo el workspace
yarn dev:store            # :3001
yarn dev:console          # :3002  (en otra terminal)
```

### Solo si vas a generar el `.exe`

Lo de arriba alcanza para trabajar en el navegador. La ventana nativa pide
además Rust, y en Windows el compilador de C++ que usa su enlazador:

```bash
# Rust (canal estable). El instalador está en https://rustup.rs
rustup default stable
```

Visual Studio Build Tools 2022 con la carga de **Desarrollo para escritorio con
C++**, y el SDK de Windows. WebView2 ya viene en Windows 11.

```bash
yarn dev:store            # en una terminal: Next en el 3001
yarn tauri:dev            # en otra: la ventana nativa contra ese servidor
```

El detalle está en [tauri.md](./tauri.md), incluido por qué el ejecutable **no**
lleva la interfaz dentro y qué hay que poner para publicarlo.

## Notas

**El gestor es yarn**, igual que en `pos-be`. El scaffold dejó versionados los
dos lockfiles; se eliminó `package-lock.json` y quedó `yarn.lock`. Instalar con
npm vuelve a crear el otro y los árboles de dependencias se separan.

Para comprobar que el secreto quedó bien sin montar pantallas: registrá un
usuario contra el backend, tomá el `accessToken` y verificalo con `jose` usando
`JWT_SECRET`. Si valida, el proxy va a funcionar.
