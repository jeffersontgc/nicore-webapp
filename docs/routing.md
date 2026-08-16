# Rutas y protección

App Router de Next.js.

> **Estado: estructura creada.** Las 51 `page.tsx` existen con su contenedor y su
> encabezado. Escritas de verdad: el login y el panel del console. El resto son
> esqueletos.

Son **dos apps**: `apps/store` (:3001) para dueños y vendedores, y
`apps/console` (:3002) para el superadministrador. Cada una tiene su propio
`proxy.ts` y su propia lista de rutas protegidas.

## `apps/store` — dueños y vendedores

### Raíz

`/` redirige a `/dashboard`. No hay landing: quien llega ya es cliente.

### Sesión — grupo `(auth)`

Layout `(auth)/layout.tsx`: `ApolloWrapper` + `AuthProvider` + panel de marca.

| Ruta | Descripción |
|---|---|
| `/auth/login` | Inicio de sesión — **implementada** |
| `/auth/forgot-password` | Solicitar enlace de recuperación — esqueleto, ver abajo |
| `/auth/reset-password` | Elegir contraseña nueva — esqueleto, ver abajo |
| `/auth/refresh` | Renovación silenciosa. Fuera del grupo, sin Apollo |
| `/suspendida` | Tienda suspendida por falta de pago |

No hay registro público: **las tiendas las da de alta el superadministrador**
desde el console, porque la venta es presencial y lleva plan y precio pactado.

`/auth/forgot-password` y `/auth/reset-password` siguen siendo esqueletos, y no
por olvido: **hoy no existe recuperación de contraseña en ninguna parte del
producto.** No es solo que falte la pantalla.

| Quién | Qué puede hacer hoy |
|---|---|
| El vendedor que la olvidó | Nada |
| El dueño de su tienda | Nada — `users.resolver.ts` solo tiene `updateMyProfile` y `createSeller` |
| El personal de plataforma | Nada — `platform-users.resolver.ts` solo tiene `create` y `setActive` |
| Cualquiera con sesión abierta | `changePassword`, que exige estar dentro |

No hay `forgotPassword`, ni `resetPassword`, ni envío de correo. La única salida
real es que alguien de Nicore toque la base de datos.

Por eso el login **no** enlaza a "¿Olvidaste tu contraseña?": sería una pantalla
que promete un enlace que nadie manda. El campo lleva el único camino cierto
—escribirle a Nicore— y se sustituye por el enlace en cuanto el backend tenga
el flujo. Lo mínimo para cerrarlo es una mutación que le permita al dueño
restablecer la clave de su vendedor; el autoservicio por correo puede esperar.

`/auth/refresh` lee `?next=`, llama `refreshAccessToken()` y redirige de vuelta.
Si falla, va a login. Es la pantalla a la que manda el proxy cuando el access
venció pero el refresh sigue vivo.

`/suspendida` está **fuera** del grupo `(auth)` en el árbol pero sí necesita
Apollo: consulta `mySuspension`, que es lo único que responde el backend en
sesión restringida.

### Aplicación — grupo `(store)`

Layout `(store)/layout.tsx`: `ApolloWrapper` y, pendiente, el `AppShell`.

| Ruta | Descripción |
|---|---|
| `/dashboard` | Ventas del día, caja, por cobrar y stock bajo |
| `/pos` | **Punto de venta.** La pantalla principal |
| `/caja` | Estado del turno, movimientos, arqueo |
| `/caja/cierre` | Cierre de turno: conteo y diferencia |
| `/caja/historial` | Turnos cerrados con su diferencia |
| `/inventario` | Existencias por sucursal |
| `/inventario/movimientos` | Libro de movimientos |
| `/inventario/ajustes` | Corrección de existencias con su motivo |
| `/inventario/traslados` | Envíos entre sucursales |
| `/catalogo` | Productos y variantes |
| `/catalogo/[uuid]` | Detalle del producto, con sus códigos de barras |
| `/catalogo/nuevo` | Alta de producto |
| `/clientes` | Clientes |
| `/clientes/[uuid]` | Detalle, con su cuenta de fiado |
| `/fiado` | Cuentas por cobrar y morosos |
| `/compras` | Órdenes, recepciones y facturas de proveedor |
| `/proveedores` | Proveedores y cuentas por pagar |
| `/reportes` | Ventas, utilidad, productos más vendidos |
| `/config` | Tienda y ajustes de operación |
| `/config/sucursales` | Sucursales y sus ajustes propios |
| `/config/usuarios` | Vendedores con acceso al punto de venta |
| `/config/cajas` | Cajas registradoras por sucursal |

## `apps/console` — superadministrador

`/login` vive **fuera** del grupo `(console)` para que no monte Apollo. Todo lo
demás cuelga de `(console)`, cuyo layout es el shell: barra lateral a la
izquierda, cabecera con el menú de sesión a la derecha, contenido debajo.

| Ruta | Descripción |
|---|---|
| `/login` | Acceso del personal de plataforma |
| `/auth/refresh` | Renovación silenciosa. Fuera del grupo, sin Apollo |
| `/dashboard` | Cartera, recaudación del período y mora |
| `/tiendas` | Todas las tiendas, su plan y su estado |
| `/tiendas/nueva` | Alta: dueño, tipo de negocio, plan y precio pactado |
| `/tiendas/[uuid]` | Datos, contacto y sucursales |
| `/tiendas/[uuid]/suscripcion` | Plan, período vigente, estado e historial |
| `/tiendas/[uuid]/modulos` | Qué ve esta tienda, sobre la plantilla de su giro |
| `/tiendas/[uuid]/limites` | Topes ajustados sobre los del plan |
| `/tiendas/[uuid]/estado-de-cuenta` | Cargos, pagos y saldo |
| `/planes` | Trial, Basic y Full: módulos y límites |
| `/planes/[uuid]` | Detalle del plan |
| `/mora` | Quién debe, cuánto y desde cuándo. Dispara la suspensión |
| `/cobranza` | Cargos del período y registro de pagos presenciales |
| `/cobranza/[uuid]` | Detalle del cargo, pagos aplicados y saldo |
| `/recaudacion` | Cuánto entró y con qué formas de pago |
| `/catalogos` | Portada de catálogos de plataforma |
| `/catalogos/modulos` | Los 17 módulos del sistema y cuáles son `is_core` |
| `/catalogos/tipos-de-negocio` | Los 6 giros y la plantilla que precarga cada uno |
| `/usuarios` | Personal de Nicore con acceso al console |
| `/auditoria` | Quién suspendió qué, cambió un plan o registró un pago |
| `/reportes` | Recaudación, cartera por plan, evolución de altas |
| `/bones` | **Dev-only.** Captura de skeletons; 404 en producción |

`/bones` es la única ruta del grupo `(console)` que **no** va en `PROTECTED`, y
es a propósito: el navegador headless de `yarn bones` no lleva sesión y con el
guard puesto acabaría en `/login` sin medir nada. No muestra ningún dato real —
solo fixtures. Ver [`skeletons.md`](./skeletons.md).

**No hay `/suscripciones`.** Una suscripción es uno a uno con la tienda: un
listado aparte sería la misma tabla con otro nombre y obligaría a elegir cuál
abrir sin criterio. Vive en `/tiendas/[uuid]/suscripcion`, y la vista de "las que
vencen pronto" está en cobranza, que es donde se actúa sobre eso. El razonamiento
completo, en [`console-modules.md`](./console-modules.md).

Suspender y reactivar son **acciones dentro del detalle de la tienda**, no
pantallas propias; se disparan también desde la lista de mora.

## El proxy

Uno por app. En Next 16 el convenio `middleware` se renombró a `proxy`.
Aplica a todo excepto estáticos y `api/`:

```ts
matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"]
```

Las rutas protegidas se declaran por prefijo en el `proxy.ts` **de cada app** y
se pasan a `authenticate()`, que vive en `@nicore/data/server`:

```ts
// apps/store/proxy.ts
const PROTECTED = ["/dashboard", "/pos", "/caja", "/catalogo", "/inventario",
                   "/clientes", "/fiado", "/compras", "/proveedores",
                   "/reportes", "/config"];

// apps/console/proxy.ts
const PROTECTED = ["/dashboard", "/tiendas", "/planes", "/mora", "/cobranza",
                   "/recaudacion", "/catalogos", "/usuarios", "/auditoria",
                   "/reportes"];
```

**Al agregar una sección nueva hay que agregarla a esa lista.** Si se olvida,
la ruta queda pública en el borde. No es un agujero de seguridad —el backend
sigue autorizando cada consulta— pero el usuario ve una pantalla vacía en vez de
un login, que es peor experiencia y más difícil de diagnosticar.

### Qué decide, y qué no

| Estado | Con `ms_refresh_token` | Sin él |
|---|---|---|
| `EXPIRED_TOKEN` | `/auth/refresh?next=…` | login con `?reason=session_expired` |
| `INVALID_TOKEN` | **login, borrando la cookie** | ídem |
| `SUSPENDED` | `/suspendida` | `/suspendida` (solo store) |

El login es `/auth/login` en store y `/login` en console.

**Un token ilegible no se renueva.** `INVALID_TOKEN` es un token presente que no
verifica: firmado con otro secreto, corrupto, o sobrante de la otra app. Mandarlo
a renovar produce un bucle infinito —la renovación funciona, el proxy rechaza el
token nuevo por el mismo motivo de fondo, y vuelve a renovar—. Solo
`EXPIRED_TOKEN` va a `/auth/refresh`. Detalle en [`auth.md`](./auth.md).

**No hay protección por rol en el proxy**, porque el access token no lleva el
rol — decisión del backend, explicada en [`auth.md`](./auth.md). La diferencia
entre dueño y vendedor se resuelve en la app con `myTenants`, y **quien la
impone de verdad es el backend** en cada consulta.

Esto vale también para el console: su proxy **no comprueba que el usuario sea
de plataforma**. Que el rol sea de alcance `SYSTEM` lo impone el backend con
`PlatformAdminGuard`; el layout lo consulta solo para no pintar un panel que
después falla entero. El console tampoco mira `rst`: la suspensión es de
tiendas, no del personal de Nicore.

En la práctica: un vendedor que teclee `/config` a mano va a ver la pantalla
cargar y las consultas fallar. Para que no llegue ahí, el `AppShell` no le pinta
ese ítem del menú y el layout de la sección redirige si `isOwner` es falso. Eso
es cosmética; la frontera está en el backend.

## Convenios

- **Toda `page.tsx` lleva el contenedor obligatorio**
  `px-8 py-8 max-w-[1540px] mx-auto space-y-6`. Ver
  [`standards.md`](./standards.md).
- **Rutas en español**, coincidiendo con lo que el usuario ve en el menú.
  `/catalogo`, no `/catalog`.
- **Identificadores públicos siempre `uuid`**, nunca el id numérico: el backend
  no lo expone.
- **Segmento dinámico `[uuid]`**, no `[id]`, para que se lea qué es.
- **Una ruta por pantalla del menú.** Los diálogos no llevan ruta propia salvo
  que tengan que ser enlazables.

## El punto de venta es distinto

`/pos` es la pantalla que se usa de pie, con fila esperando. Consecuencias de
enrutado:

- **No navega para vender.** Agregar producto, cobrar, fiar y volver ocurren sin
  cambiar de ruta; un cambio de ruta desmonta el carrito.
- **No pierde el foco.** El campo de escaneo lo recupera tras cada acción.
- **Los diálogos no van en la URL.** Un cajero que dé atrás no puede acabar con
  media venta.
