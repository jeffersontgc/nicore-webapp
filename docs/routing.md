# Rutas y protección

App Router de Next.js.

> **Estado: en construcción.** Las `page.tsx` existen con su contenedor y su
> encabezado. Escritas de verdad: el login y el panel del console, y en el store
> el login, la recuperación de contraseña, sucursales, auditoría, **reportes**,
> **punto de venta**, **caja**, **cajas registradoras**, **catálogo**,
> **inventario**, **compras**, **proveedores**, **clientes**, **fiado**,
> **entregas**, **gastos**, **tipo de cambio**, **contabilidad**, **personal**,
> **comisiones** y **devoluciones**. El resto son esqueletos.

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
| `/auth/forgot-password` | Solicitar enlace de recuperación — **implementada** |
| `/auth/reset-password` | Elegir contraseña nueva, con `?token=` — **implementada** |
| `/auth/refresh` | Renovación silenciosa. Fuera del grupo, sin Apollo |
| `/suspendida` | Tienda suspendida por falta de pago |

No hay registro público: **las tiendas las da de alta el superadministrador**
desde el console, porque la venta es presencial y lleva plan y precio pactado.

### Recuperar la contraseña

El login enlaza a `/auth/forgot-password` justo debajo del campo de contraseña,
que es donde se mira en el momento en que uno se da cuenta de que no la recuerda.
Desde ahí sale un correo con un enlace a `/auth/reset-password?token=…`.

Tres cosas de estas pantallas que no son evidentes:

- **Al pedir el enlace, la pantalla se sustituye entera**, no aparece un aviso
  sobre el formulario. Con el formulario a la vista, quien duda de si salió el
  correo vuelve a pulsar "Enviar" — y cada envío quema el enlace anterior, así
  que acabaría con el último correo válido probando los viejos.
- **El mensaje nunca dice si el correo existe.** El backend responde igual en
  los dos casos para que el formulario no sirva de comprobador de direcciones;
  contarlo en la pantalla lo delataría igual.
- **`/auth/reset-password` comprueba el token al abrirse**, con
  `passwordResetTokenValid`. Sin eso, alguien escribiría dos veces una
  contraseña nueva para enterarse al enviar de que el enlace ya había vencido.
  La pantalla tiene cuatro estados: comprobando, enlace muerto, formulario y
  listo.

Lleva `robots: { index: false }` porque el token viaja en la query.

**Esto es solo del store.** El console no tiene recuperación: su personal es de
Nicore y se resuelve internamente. Cuando se quiera, el backend ya sirve —
`STORE_URL` tendría que dejar de ser una sola dirección, o hacer falta una
mutación equivalente que apunte al console.

`/auth/refresh` lee `?next=`, llama `refreshAccessToken()` y redirige de vuelta.
Si falla, va a login. Es la pantalla a la que manda el proxy cuando el access
venció pero el refresh sigue vivo.

`/suspendida` está **fuera** del grupo `(auth)` en el árbol pero sí necesita
Apollo: consulta `mySuspension`, que es lo único que responde el backend en
sesión restringida.

### Aplicación — grupo `(store)`

**La barra ofrece los diecinueve módulos que el backend expone para una tienda.**
La lista salió de auditar los resolvers uno a uno, no de suponer: faltaban ocho
—entregas, gastos, tipo de cambio, contabilidad, empleados, comisiones,
auditoría y mi plan— y estaban invisibles aunque su API existiera desde el
principio. `attachments` y `notifications` no aparecen a propósito: son
transversales.

De los ocho que faltaban, ya tienen pantalla entregas, gastos, tipo de cambio,
contabilidad, empleados y comisiones. A ellos se sumó **devoluciones**, que no
estaba en la lista porque el backend tampoco la tenía: las tres tablas existían
con cinco lectores y ningún escritor. Los que siguen sin ella usan `ModuleStub`,
que dice que falta la interfaz y enumera las operaciones que el servidor ya
responde. Enlazar a un 404 sería peor, y esconderlos volvería a dejarlos
invisibles.

Al añadir un módulo hay que tocar **dos sitios**: `components/layout/nav.ts` y la
lista `PROTECTED` de `proxy.ts`. Fuera de esa lista la ruta se sirve sin sesión.

### Los rangos de fechas son un solo campo

Ninguna pantalla filtra por período con dos `<input type="date">`. Todas usan
`DateRangeField` de `@nicore/ui`, que es un campo con calendario en español y
atajos. Los doce sitios que tenían el par desde/hasta —contabilidad, comisiones,
personal, el expediente del empleado, los días de un permiso, entregas, gastos,
tipo de cambio, el kardex, el período del estado bancario, y en el console la
recaudación y la auditoría de plataforma— pasaron a uno.

Cuatro de esos doce no eran un cambio mecánico y conviene saber por qué:

- **Entregas** filtra la fecha **prometida**, que está en el futuro: lleva
  `allowFuture`, porque el tope en hoy dejaba la pizarra sin poder contestar qué
  hay que repartir el lunes.
- **Contabilidad, comisiones y personal** llevan `clearable={false}`: su período
  es obligatorio y vaciarlo mandaba una consulta sin fechas que el servidor
  rechaza. El campo nativo también se podía borrar, pero costaba; un botón de
  quitar lo volvía un clic.
- **El período del estado bancario** vive en un formulario, no en una barra de
  filtros, y al cambiarlo hubo que añadir las dos fechas a la condición del botón
  de abrir la conciliación, que antes solo miraba el saldo de cierre.
- **Los días de un permiso** llevan las dos cosas, `allowFuture` y
  `clearable={false}`: un permiso se pide para adelante y las dos fechas son
  obligatorias. De paso el rango se llevó una regla que ahí estaba escrita a
  mano —el «hasta» no puede quedar antes del «desde»—, que es justamente lo que
  un par de campos nativos no sabe.

### El estado vacío no se suelta mientras recarga

La condición del aviso de "no hay nada" es
`filas.length === 0 && yaCargóAlgunaVez`, **no** `&& !isLoading`. La diferencia
se ve al filtrar desde una lista que ya estaba vacía: con `!isLoading`, en cuanto cambia el filtro la vista soltaba el
aviso y pintaba una tabla sin filas —más baja— hasta que llegaban los datos. La
página encogía y volvía a crecer en dos fotogramas, y con la página desplazada
eso arrastra el scroll: un tirón hacia abajo y otro hacia arriba.

`isLoading` es cierto también en la primera carga, que es la única en la que
todavía no se puede afirmar "no hay nada"; por eso hace falta el segundo dato y
no basta con quitar la condición. Todas las vistas lo derivan igual:

```ts
const isLoading = loadedKey !== filterKey;
const hasLoadedOnce = loadedKey !== null;
```

Las que llevan el resultado en un objeto —`view && view.data.length === 0`— ya
se protegían de la primera carga con ese `view &&`, así que ahí el `!isLoading`
solo causaba el parpadeo.

La regla de fondo: **mientras recarga, la vista mantiene lo que ya enseñaba**,
atenuado con `opacity-60` y `aria-busy`. Cambiar una tabla por otra cosa a mitad
de una recarga mueve la página dos veces por un dato que no cambió.

Lo que **no** cambió son las fechas sueltas —el vencimiento de una factura, el
día de un asiento, la fecha de ingreso de un empleado, el "de qué día" del
convertidor—: una fecha no es un período, y un selector de rango tampoco sabe
decir "desde marzo, sin fecha de fin". Siguen con su campo de fecha. Ver
[components.md](./components.md).


Layout `(store)/layout.tsx`: `ApolloWrapper` y, pendiente, el `AppShell`.

| Ruta | Descripción |
|---|---|
| `/dashboard` | Ventas del día, caja, por cobrar y stock bajo |
| `/pos` | **Implementada.** Punto de venta a pantalla completa: rejilla, carrito, cobro, fiado, pausadas y el turno |
| `/caja` | **Implementada.** El turno abierto con su arqueo y su libro, y el historial de turnos con el detalle de cada uno |
| `/inventario` | **Implementada.** Existencias de menos a más, con valor, mínimos y filtros de agotado y por acabarse |
| `/inventario/movimientos` | **Implementada.** El libro, con el documento que originó cada asiento y el saldo antes y después |
| `/inventario/ajustes` | **Implementada.** Conteo físico: se escribe lo que hay y el sistema asienta la diferencia. Solo el dueño |
| `/inventario/traslados` | **Implementada.** Armar, enviar, recibir y cancelar. Recibir lo puede hacer quien atiende el destino |
| `/catalogo` | **Implementada.** Tabla con búsqueda por nombre, SKU o código, filtros por categoría y estado, y el de “por acabarse” |
| `/catalogo/[uuid]` | **Implementada.** Variantes con precio, costo, margen y existencia; códigos de barras; existencia por sucursal |
| `/catalogo/nuevo` | **Implementada.** Alta con precio, código y existencia inicial. Solo el dueño |
| `/clientes` | **Implementada.** Directorio con saldo y disponible; alta rápida y filtros |
| `/clientes/[uuid]` | **Implementada.** La ficha: fiado, sus compras y direcciones |
| `/fiado` | **Implementada.** La cobranza: antigüedad de la cartera y abono desde la lista |
| `/entregas` | **Implementada.** La pizarra de reparto: dieciséis filtros, el recorrido de estados y el cobro contra entrega |
| `/gastos` | **Implementada.** En qué se va la plata: reparto por categoría, doce filtros y el ciclo de aprobar y pagar |
| `/contabilidad` | **Implementada.** Nueve secciones: resumen, libro diario, libro mayor, comprobación, resultados, balance general, plan de cuentas, bancos y períodos. Se activa a mano; solo el dueño |
| `/tipo-de-cambio` | **Implementada.** La oficial y la del negocio con su brecha, la serie del par, el convertidor y el histórico con nueve filtros. Borrar, solo el dueño |
| `/empleados` | **Implementada.** Cuatro pestañas: personas (catorce filtros, fichar entrada y salida desde la lista), asistencia, permisos y áreas y cargos. Solo el dueño |
| `/empleados/[uuid]` | **Implementada.** El expediente: datos, contratos, lo que cobra, horario, jornadas, permisos, papeles e historial. Ruta propia y no diálogo: se comparte por enlace y aguanta el botón de atrás |
| `/devoluciones` | **Implementada.** Devolver mercadería de una venta ya cobrada: se busca por número de ticket, se marcan las líneas y la pantalla enseña el reparto antes de guardar —cuánto baja la deuda y cuánto se entrega. Historial con los totales del filtro y el detalle de cada nota |
| `/comisiones` | **Implementada.** Cuatro pestañas: resumen por persona, comisiones (trece filtros), planes y liquidaciones. Se ganan al cobrar; el aviso de lo que falta calcular va sobre las pestañas. Solo el dueño |
| `/compras` | **Implementada.** Cinco pestañas: por pagar, facturas, pedidos, entradas y devoluciones. Abre en “por pagar” |
| `/proveedores` | **Implementada.** Directorio ordenado por lo vencido, con alta y filtros |
| `/proveedores/[uuid]` | **Implementada.** La ficha: estado de cuenta, qué surte, contactos y direcciones |
| `/reportes` | **Implementada.** Ocho pestañas: resumen, ventas, productos, existencias, fiado, caja, gastos y evolución. Solo el dueño |
| `/config` | **Implementada.** La portada: datos de la tienda, sucursales, cajas y usuarios. Las cuatro entran |
| `/config/datos` | **Implementada.** Los datos del negocio y cómo vende. Los ajustes con efecto retroactivo —zona horaria, moneda, impuesto— se ven con candado y los cambia Nicore. Solo el dueño |
| `/config/punto-de-venta` | **Implementada.** Elegir entre seis disposiciones del mostrador, con boceto y vista previa a pantalla completa donde se puede cargar el carrito, cobrar y fiar con datos de mentira. Solo el dueño |
| `/config/catalogos` | **Implementada.** Tres pestañas: impuestos, listas de precios y formas de cobro. Cada fila dice cuánto se usa, porque es lo que contesta si retirarla duele. Nada se borra. Solo el dueño |
| `/config/usuarios` | **Implementada.** Quién entra a la tienda: dar y quitar acceso, y alta de vendedor con su ficha. Solo el dueño |
| `/auditoria/[uuid]` | **Implementada.** El detalle de un registro: quién, desde qué equipo, qué campos cambiaron, y las dos vecindades —lo escrito en la misma petición y la historia del mismo objeto—. Página y no diálogo, para poder enlazarla |
| `/config/personalizacion` | **Implementada.** Los colores y la letra de la tienda, con vista previa en vivo sobre la aplicación entera —no una maqueta—. El texto de encima se calcula solo. Solo el dueño |
| `/config/sucursales` | Sucursales y sus ajustes propios |
| `/config/cajas` | **Implementada.** Alta y edición de cajas registradoras. Solo el dueño escribe; sin una caja activa, el punto de venta no puede abrir turno |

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
