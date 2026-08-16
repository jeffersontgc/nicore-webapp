# Módulos del console

Inventario de lo que administra el superadministrador. Define **el alcance**, no
el orden de construcción: cada módulo se implementa por separado y ahí se
escriben sus consultas y mutaciones.

> **Estado: todo el console implementado salvo Planes.** El login, el shell, el
> panel, tiendas, cobranza —mora, cargos y pagos, recaudación— y plataforma
> —catálogos, usuarios, auditoría y reportes— funcionan contra el backend.
> Queda Planes y las cuatro sub-páginas del detalle de tienda, que esperan las
> mutaciones del ciclo posterior al alta.

## El trabajo que soporta

El superadministrador vende en persona, cobra en efectivo y decide a quién
suspender. Todo el console gira alrededor de ese ciclo:

```
dar de alta la tienda  →  generar el cargo del mes  →  cobrar y registrar
                                                    ↓
                          reactivar  ←  suspender  ←  revisar la mora
```

Lo que no sirve a ese ciclo es secundario, por interesante que parezca.

## Navegación

```
Inicio

CARTERA
  Tiendas
  Planes

COBRANZA
  Mora
  Cargos y pagos
  Recaudación

PLATAFORMA
  Catálogos
  Usuarios
  Auditoría
  Reportes
```

---

## 1 · Panel

`/dashboard`

Lo que se mira al abrir: cuánto se debe, cuánto entró este mes, tiendas por
estado, suscripciones por vencer.

No tiene tablas propias; agrega las de los demás módulos.

---

## 2 · Tiendas

El cliente. Es el módulo más grande porque todo lo demás cuelga de aquí.

| Ruta | Contenido | Estado |
|---|---|---|
| `/tiendas` | Listado con búsqueda y filtros por estado, plan y giro | ✅ |
| `/tiendas/nueva` | Alta: dueño, tienda, plan y cómo opera (IVA y fiado) | ✅ |
| `/tiendas/[uuid]` | Datos, plan, deuda y sucursales | ✅ |
| `/tiendas/[uuid]/suscripcion` | Plan, período vigente, estado, historial | ⛔ |
| `/tiendas/[uuid]/modulos` | Qué ve esta tienda, sobre la plantilla de su giro | ⛔ |
| `/tiendas/[uuid]/limites` | Topes ajustados sobre los del plan | ⛔ |
| `/tiendas/[uuid]/estado-de-cuenta` | Cargos, pagos y saldo | ⛔ |

Las cuatro sub-páginas siguen vacías, y no por falta de pantalla: el backend no
tiene todavía las mutaciones del ciclo posterior al alta —cambiar de plan,
encender módulos, ajustar topes—, así que serían formularios sin dónde guardar.

Suspender y reactivar son **acciones dentro del detalle**, no pantallas: se
disparan desde aquí y desde la lista de mora.

Tablas: `stores`, `store_branches`, `store_subscriptions`, `store_modules`,
`store_limits`, `users_tenants`.

### Por qué no hay módulo de Suscripciones

Una suscripción es uno a uno con la tienda. Un listado aparte sería la misma
tabla con otro nombre, y obligaría a decidir cuál abrir sin ningún criterio. La
vista que hace falta —"tiendas por plan y por estado"— es el listado de Tiendas
con filtros; y "las que vencen pronto" vive en Cobranza, que es donde se actúa
sobre eso.

---

## 3 · Cobranza

El trabajo diario.

| Ruta | Contenido | Estado |
|---|---|---|
| `/mora` | Quién debe, cuánto y desde cuándo. Dispara la suspensión | ✅ |
| `/cobranza` | Cargos del período, su estado, y la generación del mes | ✅ |
| `/cobranza/[uuid]` | Detalle del cargo, pagos aplicados y saldo | ✅ |
| `/recaudacion` | Cuánto entró y con qué formas de pago | ✅ |

Registrar un pago admite **parciales**: en cobro presencial pasa constantemente.
Saldar el cargo **reactiva la tienda automáticamente**; suspender es manual.

Tablas: `platform_charges`, `platform_payments`.

### Facturación fiscal: fuera de alcance, por ahora

El console emite un **comprobante numerado de cobro**, no una factura fiscal.

El motivo no es técnico: si Nicore está obligada a facturar, ya lo hace desde su
contabilidad, y duplicarlo aquí deja dos series numeradas que jamás pueden
divergir — y van a divergir el primer domingo que alguien registre un cobro sin
abrir el otro sistema.

Lo que sí resuelve el console es la discusión real: *"yo ya pagué"*. Para eso
basta fecha, monto, período y número de recibo.

**El modelo ya lo aguanta si algún día entra.** La factura colgaría de
`platform_charges` —lo que se debe por un período— y no de `platform_payments`.
Al revés, un cliente que abona en tres veces generaría tres facturas por un solo
servicio mensual.

---

## 4 · Planes

`/planes`, `/planes/[uuid]`

El catálogo comercial: los tres planes, su precio de referencia, su techo de
módulos y sus límites.

Se separa de Catálogos porque **esto se toca al negociar** —subir un precio,
mover un tope— mientras que los catálogos son estructura del producto y se
tocan casi nunca.

Tablas: `plans`, `plan_modules`, `plan_limits`.

---

## 5 · Catálogos

| Ruta | Contenido | Estado |
|---|---|---|
| `/catalogos` | Portada de los dos catálogos | ✅ |
| `/catalogos/modulos` | Los 17 módulos del sistema y cuáles son `is_core` | ✅ |
| `/catalogos/tipos-de-negocio` | Los 6 giros y la plantilla que precarga cada uno, editable | ✅ |

Tablas: `modules`, `business_types`, `business_type_modules`.

---

## 6 · Usuarios de plataforma

`/usuarios`

Personal de Nicore con acceso al console. **Implementado**: listado, alta y
dar o quitar acceso. Existe para no depender del seeder (`yarn seed:system`)
cuando haya alguien más.

La contraseña mínima es de doce caracteres y no de ocho como la de un dueño de
tienda: esta cuenta abre la administración de todos los negocios a la vez. No se
puede desactivar la propia cuenta ni la última activa, que dejaría el console
sin acceso.

Tablas: `users`, `users_tenants`, `roles` de alcance `SYSTEM`.

---

## 7 · Auditoría

`/auditoria`

Quién suspendió qué, quién cambió un plan, quién registró un pago. En un módulo
donde se le corta el servicio a un cliente, poder responder *"¿quién hizo esto y
cuándo?"* no es opcional.

**Implementado**, y con él lo que faltaba para que sirviera: la tabla estaba y
nadie la llenaba, así que el registro habría salido vacío para siempre. Ahora
las acciones de plataforma se anotan al ocurrir, con su diff campo a campo.

Es solo lectura a propósito: un registro que se puede editar no sirve para
responder esa pregunta.

Tablas: `audit_logs`, `audit_log_changes`.

---

## 8 · Reportes

`/reportes`

Cartera por plan y estado, altas y bajas en el tiempo, recaudación histórica,
evolución de la morosidad.

---

## Candidato sin decidir · Monedas y tasas

El modelo distingue la **tasa oficial del país** de la tasa propia de cada
negocio. La oficial es un dato único para todos, así que administrarla desde el
console tiene sentido: que mil tiendas la tecleen es pedir que mil personas
hagan bien el mismo trabajo.

No está decidido si Nicore se hace responsable de ese dato. **Es una decisión
comercial, no técnica.**

Tablas: `currencies`, `exchange_rates`.

---

## Descartado

**Notas de visita por tienda.** Se evaluó registrar "pasé el martes, no estaba"
para la ruta de cobro. Se descartó.

---

## Qué existe en el backend

Trece operaciones viven detrás de `PlatformAdminGuard`:

| Operación | Módulo del console |
|---|---|
| `consoleOverview` | Panel — portada |
| `consolePortfolio` | Panel — cartera por plan, estado y giro |
| `consoleCollections(from, to)` | Panel — cobranza de un rango |
| `consoleGrowth(months)` | Panel — serie mensual de altas, bajas, emitido y cobrado |
| `consoleTrialsEnding(days)` | Panel — a quién hay que llamar esta semana |
| `platformStores` | Tiendas — listado con búsqueda y filtros |
| `platformStore(uuid)` | Tiendas — detalle |
| `createStore` | Tiendas — alta completa |
| `overdueStores` | Mora |
| `storeCharges(storeUuid)` | Estado de cuenta |
| `platformCharge(uuid)` | Detalle del cargo |
| `collectionSummary(desde, hasta)` | Recaudación |
| `registerPlatformPayment` | Registrar pago |

Las cinco del panel y las tres de tiendas ya se consumen desde
`apps/console/utils/querys.ts`. El detalle de la mora no está entre ellas a
propósito: la portada solo trae el resumen y el listado sale de
`overdueStores`, para no duplicar la consulta.

Los catálogos `plans`, `modules` y `businessTypes` se leen sin problema, pero
**cuelgan de resolvers marcados con `TenantGuard`**: funcionan para un usuario
`SYSTEM` porque el guard no lanza cuando no se pide una tienda concreta. Es por
accidente, no por diseño. Conviene moverlos a un resolver de plataforma antes de
que alguien ajuste el guard y los rompa sin darse cuenta.

Lo que ya no es hueco:

- **El alta de tiendas existe.** `createStore` crea dueño, tienda, sucursal
  principal, ajustes, suscripción y los módulos del giro en una transacción.
- **El listado de plataforma existe.** `stores` sigue acotada por `TenantScope`
  —un `SYSTEM` recibe cero filas—, así que `platformStores` es su propia
  consulta, con `PlatformAdminGuard` y filtros por estado, plan, giro y
  búsqueda por nombre o correo del dueño.

- **El ciclo de cobranza está cerrado.** `generatePlatformCharges` emite el mes
  —con ensayo previo y sin duplicar si se corre dos veces—, `platformCharges` y
  `platformPayments` dan las filas, y `suspendStore` / `reactivateStore`
  resuelven el bloqueo. Cobrar reactiva solo.

Lo que sigue faltando:

1. **No hay mutaciones para ajustar el contrato a mitad de camino**: cambiar de
   plan, encender módulos o mover topes siguen haciéndose por base de datos. Es
   lo que deja vacías las cuatro sub-páginas del detalle de tienda.
2. **La generación se dispara a mano.** Funciona y es idempotente; el día que el
   volumen lo pida, una tarea de BullMQ que llame a lo mismo.
