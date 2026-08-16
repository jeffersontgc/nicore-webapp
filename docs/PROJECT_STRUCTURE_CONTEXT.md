# Contexto estructural del proyecto (mapa de onboarding)

Guía de "un vistazo" para entender cómo encaja todo en el frontend de **Nicore**
(`post-webapp`). Para detalle por tema, ver los otros documentos de `docs/`.

## Qué es

Webapp del **punto de venta Nicore**: un POS con inventario para negocios que
venden mercadería en Nicaragua — ferretería, farmacia, ropa, calzado,
restaurante y distribuidora. El dueño administra su catálogo, su inventario y
sus sucursales; el cajero vende, fía y cuadra la caja al cerrar el turno.

Next.js 16 (App Router) + Apollo Client 4 + GraphQL contra el backend NestJS
(`pos-be`).

> **Estado: arranque.** Está montada la capa de datos (Apollo), la sesión de
> borde (`proxy.ts`), los tokens de marca y la documentación. En el console
> funcionan el login y el panel; el resto de las pantallas —y el store entero—
> son esqueletos con su contenedor y su encabezado.

## Puertos

| Proceso | Puerto |
|---|---:|
| Backend `pos-be` | 3000 |
| Webapp de tienda (`apps/store`) | 3001 |
| Console (`apps/console`) | 3002 |

El backend espera `FRONTEND_URL=http://localhost:3001` para su CORS. **El console
en :3002 hay que agregarlo a los orígenes permitidos del backend antes de
desplegar**: en desarrollo se acepta cualquier origen, así que el problema no
aparece hasta producción, y ahí falla todo de golpe porque las peticiones van
con `credentials: "include"`.

## Árbol de carpetas

```
post-webapp/                     ← raíz del monorepo (yarn workspaces + turbo)
├── apps/
│   ├── store/                   ← dueños y vendedores · :3001
│   │   ├── app/
│   │   │   ├── layout.tsx       ← root: fuentes Geist, <html>
│   │   │   ├── globals.css      ← tokens @theme (ver docs/brand.md)
│   │   │   ├── (auth)/          ← panel de marca + formulario
│   │   │   │   └── auth/{login,forgot-password,reset-password}/
│   │   │   ├── auth/refresh/    ← renovación silenciosa (sin Apollo)
│   │   │   ├── suspendida/      ← tienda suspendida por falta de pago
│   │   │   └── (store)/         ← app autenticada (ApolloWrapper)
│   │   │       ├── dashboard/  pos/  caja/{cierre,historial}/
│   │   │       ├── catalogo/{[uuid],nuevo}/
│   │   │       ├── inventario/{movimientos,ajustes,traslados}/
│   │   │       ├── clientes/[uuid]/  fiado/  compras/  proveedores/
│   │   │       ├── reportes/
│   │   │       └── config/{sucursales,usuarios,cajas}/
│   │   └── proxy.ts
│   │
│   └── console/                 ← superadministrador · :3002
│       ├── app/
│       │   ├── layout.tsx       ← root: fuentes Geist, <html>
│       │   ├── globals.css      ← tokens @theme (ver docs/brand.md)
│       │   ├── login/           ← fuera del grupo: no monta Apollo
│       │   ├── auth/refresh/
│       │   └── (console)/       ← shell: sidebar + header + contenido
│       │       ├── layout.tsx
│       │       ├── dashboard/
│       │       ├── tiendas/{nueva,[uuid]/{suscripcion,modulos,limites,estado-de-cuenta}}/
│       │       ├── planes/[uuid]/
│       │       ├── mora/  cobranza/[uuid]/  recaudacion/
│       │       └── catalogos/{modulos,tipos-de-negocio}/  usuarios/  auditoria/  reportes/
│       ├── components/
│       │   ├── ui/              ← card, section, stat-card, money, loader, notas
│       │   ├── layout/          ← console-shell, sidebar, header, logo, nav
│       │   ├── dashboard/       ← los cuatro bloques del panel
│       │   └── auth/login-form.tsx
│       ├── utils/querys.ts      ← operaciones GraphQL del console
│       ├── lib/logout.ts
│       ├── types/{layout,dashboard}.ts
│       └── proxy.ts
│
├── packages/
│   ├── data/                    ← @nicore/data — Apollo, sesión, guard del proxy
│   │   └── src/{apollo-wrapper,auth-token,auth-guard,sign-in,cookies,types,index,server}.ts
│   ├── ui/                      ← @nicore/ui — componentes compartidos (vacío aún)
│   └── typescript-config/       ← @nicore/typescript-config — base.json, nextjs.json
│
├── docs/                        ← esta documentación
├── turbo.json
└── package.json                 ← workspaces
```

## Cómo encaja todo (flujo mental)

1. **Root layout** de cada app carga Geist y `globals.css`. **No monta
   Apollo**: así el login no arrastra el cliente al navegador.
2. **`ApolloWrapper`** se monta en los layouts de grupo —`(store)` y `(auth)` en
   store, `(console)` en console—, no en la raíz.
3. **`proxy.ts`** corre antes de renderizar: verifica el access token y decide
   si la ruta se sirve, se renueva la sesión o se manda a login.
4. **La sesión** vive en una cookie `access_token` legible por el cliente; el
   refresh vive en `ms_refresh_token`, httpOnly, que el backend pone y este
   código no puede leer.
5. **Los datos** salen de hooks de Apollo. **El backend filtra y autoriza
   todo**: el front arma variables, nunca decide qué puede ver el usuario.
6. **El multi-tenant** viaja como argumento `storeUuid` en las consultas, no
   como cabecera. Ver [`data.md`](./data.md).

## Lo que este proyecto hace distinto a marketworks-fe

Esta base se adaptó del frontend de MarketWorks. Tres diferencias que importan
al leer aquel código como referencia:

| | marketworks-fe | post-webapp |
|---|---|---|
| Estructura | `apps/{marketworks,console,support}` | `apps/{store,console}` |
| Apollo | v3 + `@apollo/experimental-nextjs-app-support` | **v4** + `@apollo/client-integration-nextjs` |
| Guard de borde | `middleware.ts`, **enruta por rol** leyendo `role` del JWT | `proxy.ts`, **no puede**: nuestro token no lleva rol |

La tercera es la de fondo y está explicada en [`auth.md`](./auth.md).

## Dónde mirar según la tarea

| Necesito… | Voy a… |
|---|---|
| **Escribir cualquier código** | [`standards.md`](./standards.md) — convenciones obligatorias |
| Entender el stack y el wiring | [`architecture.md`](./architecture.md) |
| Colores, tipografía, componentes | [`brand.md`](./brand.md) |
| Sesión / login / guards | [`auth.md`](./auth.md) |
| Consultar o mutar datos | [`data.md`](./data.md) |
| Agregar o entender una ruta | [`routing.md`](./routing.md) |
| Saber qué componente existe | [`components.md`](./components.md) |
| Tocar una pantalla de carga | [`skeletons.md`](./skeletons.md) |
| Variables de entorno | [`environment.md`](./environment.md) |
| Reglas de negocio | La documentación del backend, en `pos-be/docs/` |
