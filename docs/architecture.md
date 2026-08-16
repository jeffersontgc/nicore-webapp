# Arquitectura del frontend

## Stack

| Área | Tecnología |
|---|---|
| Monorepo | **Turborepo** + **Yarn workspaces** (`yarn@1.22.22`) |
| Framework | **Next.js 16.3** (App Router) + React 19.2 |
| Lenguaje | TypeScript 5 |
| Estilos | **Tailwind CSS v4** (`@theme` en `globals.css`, sin `tailwind.config`) + `@tailwindcss/postcss` |
| Datos | **Apollo Client 4** + `@apollo/client-integration-nextjs` |
| Tipografía | **Geist** y **Geist Mono** vía `next/font/google` |
| Iconos | `lucide-react` |
| Skeletons | **Boneyard** (`boneyard-js`) — medidos del maquetado real, ver [`skeletons.md`](./skeletons.md) |
| Sesión (cliente) | `js-cookie` (access token) |
| Sesión (borde) | `jose` (verifica el JWT en `proxy.ts`) |
| Reactividad de Apollo | `rxjs` (dependencia par de Apollo 4) |

> ⚠️ Esta versión de Next tiene cambios de ruptura respecto a lo que quizá
> conozcas — ver `AGENTS.md`. Ante dudas de API, la fuente es
> `node_modules/next/dist/docs/`, no la memoria.

### Dos cambios de versión que ya nos mordieron

**Apollo 4, no 3.** `@apollo/experimental-nextjs-app-support` —el que usa
marketworks-fe— declara soporte hasta Next 15. El paquete para Next 16 es
`@apollo/client-integration-nextjs`. Con el salto cambia la API:

| Apollo 3 | Apollo 4 |
|---|---|
| `setContext(op, prev)` | `new SetContextLink(prev, op)` — argumentos invertidos |
| `onError({ graphQLErrors })` | `new ErrorLink({ error })` + `CombinedGraphQLErrors.is(error)` |
| `fromPromise(...).flatMap(...)` | `from(...).pipe(mergeMap(...))` de **rxjs** |

**`proxy.ts`, no `middleware.ts`.** Next 16 renombró el convenio: el archivo se
llama `proxy.ts` y exporta `proxy`. Mismo momento de ejecución. Si lo escribís
como `middleware.ts` el build compila igual, pero avisa que está obsoleto.

## Monorepo

```
post-webapp/
├── apps/
│   ├── store/      ← dueños y vendedores · :3001
│   └── console/    ← superadministrador · :3002
└── packages/
    ├── data/               ← @nicore/data: Apollo, sesión, guard del proxy
    ├── ui/                 ← @nicore/ui: componentes compartidos (vacío todavía)
    └── typescript-config/  ← @nicore/typescript-config
```

`packages/ui` está vacío a propósito: un componente se promueve ahí cuando la
segunda app lo necesita, no antes. Extraer sobre un solo consumidor congela una
API que nadie ha puesto a prueba. Ver [`components.md`](./components.md).

Son dos apps y no una con grupos de rutas porque **el backend ya las trata
como mundos separados**: el superadministrador entra por rutas de plataforma
protegidas con `PlatformAdminGuard`, no por una excepción dentro del
aislamiento multi-tenant. Separarlas en el front mantiene esa frontera: el
bundle del console nunca se descarga en la terminal de una tienda.

Los paquetes se publican **como TypeScript sin compilar**: cada app los
transpila con `transpilePackages` en su `next.config.ts`. No hay paso de build
intermedio ni artefactos que se desincronicen.

Scripts de la raíz: `yarn dev:store`, `yarn dev:console`, `yarn build`,
`yarn typecheck`, `yarn lint`.

## Capa de datos: Apollo Client

`packages/data/src/apollo-wrapper.tsx` crea el cliente con
`ApolloNextAppProvider`:

- **En cliente:** el `authLink` adjunta el `access_token` (cookie) como Bearer.
  El `errorLink` intercepta `UNAUTHENTICATED`, intenta renovar el token y
  reintenta la operación **una sola vez**; si vuelve a fallar, cierra la sesión.
- **En servidor (SSR):** `SSRMultipartLink` para streaming, **sin error link** —
  en SSR no hay cookie de navegador que renovar ni sesión que cerrar.
- Endpoint: `NEXT_PUBLIC_GRAPHQL_URL` (por defecto `http://localhost:3000/graphql`).
- `credentials: "include"` en el `HttpLink`: sin eso la cookie httpOnly del
  refresh no viaja y la renovación falla siempre.

**Dónde se monta.** `ApolloWrapper` va en los layouts de grupo —`(store)` y
`(auth)` en store, `(console)` en console—, **no** en el root layout. Así el
login no arrastra Apollo al navegador.

Recibe un `loginPath` porque las dos apps tienen el login en sitios distintos:
`/auth/login` en store, `/login` en console. Es a donde manda `endSession()`
cuando la renovación falla.

## Sesión

Dos piezas, y conviene no confundirlas:

- **`proxy.ts` de cada app + `@nicore/data/server`** — el borde. Verifica la
  firma del JWT con `jose` y decide si la ruta se sirve. Es **comodidad, no
  seguridad**: evita pintar pantallas que después van a fallar. `authenticate()`
  recibe los prefijos protegidos, así que la lista vive en cada app.
- **El backend** — la autoridad. Cada consulta pasa por `GqlAuthGuard` y
  `TenantGuard`, que recargan al usuario y su membresía de la base de datos.

Detalle en [`auth.md`](./auth.md).

## Multi-tenant

Un usuario puede tener varias tiendas. La tienda **no viaja en una cabecera**:
va como argumento `storeUuid` en cada consulta que lo necesita, y el
`TenantGuard` del backend verifica que esa tienda sea de su membresía antes de
que la consulta llegue al servicio.

Consecuencia para el front: **no hay nada que configurar en Apollo** para el
multi-tenant. La tienda activa se guarda en el contexto de sesión y se pasa como
variable. Ver [`data.md`](./data.md).

## Estructura de una app

```
app/          ← rutas (App Router)
components/   ← componentes por módulo
lib/          ← helpers propios de la app
types/        ← tipos que no vienen del backend
proxy.ts      ← entrada del proxy (matcher)
```

Ver el mapa completo, incluido lo que aún no existe, en
[`PROJECT_STRUCTURE_CONTEXT.md`](./PROJECT_STRUCTURE_CONTEXT.md).

## Tipografía y tokens

- Geist y Geist Mono se cargan en el `app/layout.tsx` de cada app con
  `next/font/google`
  (`--font-geist-sans`, `--font-geist-mono`). Son fuentes variables: **no llevan
  array de `weight`**; declararlo carga instancias estáticas y se pierde la
  ventaja.
- Los colores, radios y la escala tipográfica viven en `@theme` de
  `app/globals.css`. La especificación está en [`brand.md`](./brand.md).

## Tipos generados

Cuando se monte `graphql-codegen`, los tipos irán a `graphql/generated/` y **no
se editan a mano**. Mientras tanto, las operaciones se escriben con `gql` y se
tipan a mano.

Dos cosas del backend que afectan al trabajo diario:

- **Hay que reiniciarlo** para que exponga operaciones nuevas: regenera su
  `schema.graphql` al arrancar.
- **Pedir una relación nueva en el `gql` no basta**: el resolver del backend
  tiene que cargarla en TypeORM.
