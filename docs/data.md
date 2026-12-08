# Capa de datos

## Apollo Client

Configurado en `packages/data/src/apollo-wrapper.tsx` (ver [`architecture.md`](./architecture.md)).
Se monta en los layouts de grupo —`(store)` y `(auth)` en store, `(console)` en
console—, **no en el root layout**: así una pantalla pública no arrastra el
cliente al navegador.

Es **Apollo 4**. Si copiás código de marketworks-fe, que va en 3, revisá esto:

| Apollo 3 | Apollo 4 |
|---|---|
| `setContext((op, prev) => …)` | `new SetContextLink((prev, op) => …)` — invertidos |
| `onError(({ graphQLErrors }) => …)` | `new ErrorLink(({ error }) => …)` + `CombinedGraphQLErrors.is(error)` |
| `fromPromise(p).flatMap(fn)` | `from(p).pipe(mergeMap(fn))` de rxjs |
| `import { useQuery } from "@apollo/client"` | **`from "@apollo/client/react"`** |

Ese último muerde en silencio: `@apollo/client` sigue existiendo y exporta
`gql`, así que el import parece correcto hasta que TypeScript no encuentra
`useQuery`. Los hooks se mudaron a `@apollo/client/react`; `gql` y los tipos
siguen en la raíz.

### Mientras carga

Una consulta que alimenta una pantalla va envuelta en un `<Skeleton>` de
Boneyard, no en un spinner: el skeleton tiene la forma de lo que va a llegar y
no produce salto al llegar. El `Loader` queda como `fallback`, para cuando las
bones no estén generadas.

**Una consulta, un skeleton.** Si una pantalla hace tres consultas
independientes, van tres —si no, la más lenta retrasa a las otras dos—. Cómo se
generan y se regeneran, en [`skeletons.md`](./skeletons.md).

### fetchPolicy

| Política | Cuándo usarla |
|---|---|
| `"cache-and-network"` | Lo que cambia: listas, detalles, tableros, saldos |
| `"cache-first"` | Catálogos estables: unidades, impuestos, tipos de negocio |
| `"network-only"` | Lo que nunca puede venir de caché: `me`, y **todo lo de caja** |

**Caja y fiado no se cachean.** Un saldo de caja o un crédito disponible que
viene de la caché puede estar equivocado, y sobre ese número el cajero decide si
fía o no. Ahí siempre `network-only`.

## El multi-tenant viaja como argumento

Un usuario puede tener varias tiendas. La tienda **no va en una cabecera**: va
como argumento `storeUuid`, suelto o dentro de `input`:

```tsx
const { data } = useQuery(PRODUCTS, {
  variables: { storeUuid, page: 1, take: 20 },
  fetchPolicy: "cache-and-network",
});
```

El `TenantGuard` del backend lo lee de los argumentos, verifica que esa tienda
sea de la membresía del usuario y arma el alcance **antes** de que la consulta
llegue al servicio. Si mandás el uuid de una tienda ajena, la respuesta es "no
encontrado", no un error de permisos.

Por eso **en Apollo no hay nada que configurar** para el multi-tenant. La tienda
activa se guarda en el contexto de sesión y se pasa como variable.

### Una consecuencia para la caché

Dos tiendas pueden tener productos con el mismo `uuid`… no, pero sí listas
distintas bajo la misma consulta. Al cambiar de tienda activa, **resetea la
caché** (`client.resetStore()`) o vas a ver los datos de la anterior mientras
llega la nueva respuesta.

## Operaciones GraphQL

Van en `utils/querys.ts` **de cada app**, exportadas en `UPPER_SNAKE_CASE` y
agrupadas por módulo con comentarios de sección.

En el console (`apps/console/utils/querys.ts`) ya están las cinco del panel
—`CONSOLE_OVERVIEW`, `CONSOLE_TRIALS_ENDING`, `CONSOLE_GROWTH`,
`CONSOLE_PORTFOLIO`, `CONSOLE_COLLECTIONS`— y las cuatro de tiendas:
`PLATFORM_STORES`, `PLATFORM_STORE`, `STORE_FORM_CATALOGS` y `CREATE_STORE`.

**`CREATE_STORE` necesita refrescar el listado.** La lista vive en caché, así
que la tienda nueva no aparece sola: la mutación va con
`refetchQueries: [PLATFORM_STORES]` o con una escritura manual en la caché.

**`STORE_FORM_CATALOGS` va con `cache-first`.** Son los seis giros y los tres
planes: cambian una vez al año y no tiene sentido pedirlos cada vez que se abre
el formulario de alta.

Las de la tienda, previstas:

```
// ─── Catálogo ───        PRODUCTS, PRODUCT, VARIANT_BY_BARCODE, CATEGORIES, BRANDS, UNITS, TAXES
// ─── Punto de venta ───  PAYMENT_METHODS, CREATE_SALE, SALES, SALE
// ─── Caja ───            CASH_REGISTERS, OPEN_SESSION, CLOSE_SESSION, CASH_MOVEMENTS
// ─── Clientes y fiado ── CUSTOMERS, CUSTOMER, CREDIT_ACCOUNT, CREDIT_TRANSACTIONS
// ─── Inventario ───      INVENTORY_BALANCES, INVENTORY_MOVEMENTS
// ─── Tienda ───          STORES, STORE_BRANCHES, STORE_SETTINGS
```

Las operaciones ligadas a un solo componente pueden ir inline con `gql`.

### El store todavía no usa Apollo

Las pantallas escritas del store —login, sucursales, auditoría, **reportes**,
**punto de venta**, **caja**, **catálogo**, **inventario**, **compras**,
**proveedores**, **clientes**, **fiado**, **entregas**, **gastos**, **tipo de
cambio**, **contabilidad**, **personal**, **comisiones** y **devoluciones**— consultan con `fetch`
directo desde módulos de
`@nicore/data` (`audit.ts`, `branches.ts`, `shell-context.ts`,
`store-reports.ts`, `pos.ts`, `cash.ts`, `catalog.ts`, `inventory.ts`,
`purchases.ts`, `suppliers.ts`, `customers.ts`, `deliveries.ts`,
`expenses.ts`, `rates.ts`, `accounting.ts`, `staff.ts`, `commissions.ts`,
`returns.ts`, `store-config.ts`, `branding.ts`), no con `useQuery`. No es una decisión distinta de la de arriba: es que todavía no hay
ninguna pantalla del store que gane algo con la caché normalizada, y montar
Apollo para esto lo cargaría en el primer render de cada ruta.

`branding.ts` son tres llamadas cortas —`fetchStoreBranding`,
`updateStoreBranding`, `resetStoreBranding`, con los dos colores, la letra y el fondo—, pero la de lectura se hace **en
cada carga de página, para cualquier usuario**: la dispara `BrandingProvider`
dentro de `AppShell`, no una pantalla. Es la única del store con esa forma.

`store-reports.ts` exporta las ocho consultas del dueño —`fetchReportSummary`,
`fetchSalesBreakdown`, `fetchProductPerformance`, `fetchInventoryReport`,
`fetchCreditReport`, `fetchCashReport`, `fetchExpensesReport`,
`fetchSalesTrend`— con sus tipos. Los tipos se escriben a mano mientras no esté
`graphql-codegen`; cuando lo esté, salen de `graphql/generated/`.

`rates.ts` exporta las consultas de tipo de cambio —`fetchRates`,
`fetchRateSummary`, `fetchRatePairs`, `fetchCurrencyOptions`, `convertAmount`—
y las dos escrituras, `registerRate` y `deleteRate`. Se llama `rates.ts` y no
`exchange-rates.ts` porque el nombre largo no aporta nada dentro de la carpeta,
y **exporta `CurrencyRow` con ese nombre y no `Currency`**: el backend ya tiene
una entidad `Currency` y los nombres de tipo de GraphQL son únicos en todo el
esquema.

**`convertAmount` no multiplica en el cliente.** Podría —la tasa ya está en
pantalla— pero entonces habría dos criterios de conversión, el de la pantalla y
el que aplican las ventas, sobre el mismo número. Devuelve además `appliedRate`
con `isExactDate`, `isInverted` y `isStoreRate`, que es lo que permite decir en
el mostrador de dónde salió la cifra.

`accounting.ts` es el módulo más grande del paquete: catorce consultas y
diecinueve escrituras. **Renombra dos cosas al exportarlas** porque los nombres
son únicos en todo el paquete y ya estaban tomados por inventario:
`fetchGeneralLedger` en vez de `fetchLedger` —el mayor contable no es el libro de
inventario— y el tipo `LedgerView` sale como `GeneralLedgerView`. Lo mismo pasó
en el backend con el `ObjectType` `LedgerRow`, que allí se llama
`GeneralLedgerRow`: los nombres de tipo de GraphQL son únicos en todo el esquema y
el arranque falla, no se resuelve por módulo.

Dos detalles de esas funciones:

- **Los filtros vacíos se quitan antes de enviarlos.** Mandar `branchUuid: ""`
  no es lo mismo que no filtrar: el backend lo valida como uuid y rechazaría la
  cadena vacía.
- **`storeUuid` es obligatorio** y no es un descuido del esquema: los reportes
  agrupan las fechas en la zona de esa tienda, y con varias no habría una sola
  zona que aplicar. Ver `pos-be/docs/dashboards.md`.

`commissions.ts` y `staff.ts` cubren personal y comisiones. **Todos sus tipos
llevan prefijo `Staff*`** —`StaffRow`, `StaffContract`, `StaffLeave`— por la misma
razón que el renombrado de contabilidad: los nombres son únicos en todo el
paquete y `Contract`, `Document` o `Position` a secas chocan con lo que ya hay o
con lo que va a haber. Se comprobó con un barrido de nombres exportados antes de
añadirlos al `index.ts`.

`store-config.ts` cubre la configuración de la tienda y sus usuarios. Dos cosas
que conviene saber al usarlo:

- **`UpdateStoreProfileInput` lleva todo opcional menos el uuid**, y la pantalla
  manda solo lo que cambió. No es una comodidad: enviarlo entero borraría con una
  cadena vacía un dato que nadie tocó.
- **`StoreUser` lleva dos uuid.** `uuid` es la cuenta —la persona— y
  `membershipUuid` su acceso a esta tienda, que es lo que `setStoreUserAccess`
  mueve. La cuenta sigue existiendo cuando se le retira el acceso, y `status`
  —el de la membresía— es el portero de verdad, no `accountStatus`.

`store-config.ts` cubre también los catálogos —`fetchStoreCatalogs` y las nueve
mutaciones de impuestos, listas y formas de cobro—. **Los tipos llevan prefijo
`StoreCatalog*`** (`StoreCatalogTax`, `StoreCatalogPriceList`,
`StoreCatalogPaymentMethod`) porque `CatalogTax` ya existe en `catalog.ts` y es
otra cosa: aquel es el impuesto tal como lo pide el alta de un producto, este es
la fila de la pantalla de configuración con su uso. Los nombres son únicos en
todo el paquete y el choque se descubre al exportarlos, no antes.

`store-config.ts` lleva además `selectedTemplate` —la disposición del
mostrador— y `pos.ts` expone `fetchPosTemplate`, una consulta de **una sola
cadena**. Son dos porque las lee gente distinta: la configuración la abre el
dueño y el mostrador un vendedor, que no puede leer `storeConfig`.

`returns.ts` cubre las devoluciones: `findReturnableSale`, `fetchSaleReturns` y
`createSaleReturn`. **`findReturnableSale` devuelve `null` cuando el ticket no
existe, y un objeto con `blockedReason` cuando existe pero no se puede
devolver**: son dos respuestas distintas y la pantalla las dice distinto. El
motivo lo redacta el servidor —anulada, pausada, ya devuelta entera— para que la
pantalla no lo deduzca del estado y termine ofreciendo el botón sobre una venta
anulada.

Dos cosas de esas funciones que conviene saber al usarlas:

- **`collectedRatio` viene en porcentaje** (0 a 100), no en fracción. La primera
  versión de la pantalla lo multiplicaba por cien y una venta cobrada al cuarenta
  se leía "4000 %".
- **`accrueCommissions` devuelve una tabla por persona**, no un "listo": creadas,
  ajustes, sin cambios e importe. Cada empleado corre por separado, así que si el
  plan de uno está mal configurado los demás sí se calculan — y hay que poder ver
  cuál falló.

`pos.ts` y `cash.ts` son los dos módulos del mostrador. `pos.ts` cubre la venta
—`fetchCatalog`, `createSale`, `parkSale`, `cancelSale`, `fetchPosInvoicing` (¿puede la sucursal facturar?), `fetchSaleDocument` (el comprobante para imprimir y reimprimir), y el turno visto desde
el punto de venta—; `cash.ts` cubre lo que se revisa después —`fetchCashShifts`,
`fetchCashMovements`— y el alta de cajas registradoras.

Tres cosas de esos dos módulos:

- **Los errores del backend se muestran tal cual.** Están escritos para quien
  está en el mostrador —"Solo quedan 2 de Cemento y se están vendiendo 5"—, y
  traducirlos a un mensaje genérico pierde justo la parte accionable.
- **`isActive` no pasa por el limpiador de filtros vacíos.** El limpiador quita
  `undefined`, `null` y `""`; `false` es un filtro legítimo —"enseñame las
  desactivadas"— y se pasa aparte.
- **`storeUuid` y `branchUuid` son obligatorios en el catálogo del POS.** La
  existencia que se pinta en la rejilla es la de esa sucursal, no la de la
  tienda: sin sucursal no hay un número correcto que mostrar.

`catalog.ts` cubre el catálogo entero: la tabla, el detalle, el alta y las listas
de apoyo. Dos detalles suyos:

- **`updateProduct` y `updateVariant` no usan el limpiador de vacíos.** Ahí la
  cadena vacía significa "quitá la categoría", y descartarla la dejaría como
  está; solo se descarta `undefined`.
- **El limpiador recorre un nivel.** Aplicarlo al arreglo de variantes lo
  dejaría intacto y mandaría `sku: ""`, que el backend valida como formato y
  rechaza. Cada variante se limpia por separado en `cleanProductInput`.

`inventory.ts` cubre las cuatro pantallas de inventario. Su detalle propio es
`cleanWithFlags`: el limpiador general descarta los vacíos, y `lowStock` y
`outOfStock` son booleanos legítimos en `false` —quitarlos los volvería
imposibles de apagar—. Lo mismo pasa con el cero de `setStockLevels`, que
significa "quitá el mínimo".

Ojo con el nombre: `inventory.ts` exporta un `StockRow` y `store-reports.ts`
exporta otro distinto —el del reporte de existencias—. El primero sale del
paquete como **`InventoryStockRow`** para no pisarlo.

Quien reemplaza a `fetchPolicy` en el store es `hooks/useReport.ts`: no cachea
entre montajes, y dentro de la pantalla no vuelve a pedir nada si la clave de la
petición no cambió.

**El inicio de sesión es la excepción y no va por aquí.** `signIn` y
`signInConsole` viven en `packages/data/src/sign-in.ts` con `fetch` directo: no
hay token que adjuntar, no hay nada que cachear, y el error link dispararía una
renovación sin sentido ante una contraseña equivocada. Lo mismo
`refreshAccessToken()`, que si pasara por Apollo entraría en bucle. Ver
[`auth.md`](./auth.md).

## El backend hace TODO el filtrado

El frontend **no filtra listas en el cliente**: arma las variables y las envía.
El filtrado, el orden y la paginación los hace el backend.

- **Campos de texto** (búsqueda de producto o cliente) → debounce de **300 ms**
  con `hooks/useDebounce.ts`. Una consulta cuando el usuario deja de escribir,
  no una por tecla:

  ```tsx
  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);

  const { data } = useQuery<PlatformStoresData>(PLATFORM_STORES, {
    // El estado inmediato pinta el input; el retrasado dispara la consulta.
    variables: { search: debouncedSearch || undefined, page: 1, take: 20 },
    fetchPolicy: "cache-and-network",
  });
  ```

  El valor que va a `variables` es el retrasado, no el del input: con el
  inmediato el debounce no sirve de nada. Y se manda `undefined` en vez de
  cadena vacía, para que el backend no filtre por un texto que no existe.
- **Selects, toggles y checkboxes** → al instante, un click una consulta.

**El escaneo de código de barras es la excepción.** El lector escribe veinte
caracteres en milisegundos y termina con Enter: ahí **no se aplica debounce**,
se dispara `variantByBarcode` con la cadena completa al recibir el Enter.
Meterle 300 ms a un escaneo es meterle 300 ms a cada producto de la cola.

```tsx
// Escaneo: exacto, inmediato, un viaje.
const [buscarPorCodigo] = useLazyQuery(VARIANT_BY_BARCODE, {
  fetchPolicy: "network-only",
});
```

Ver `pos-be/docs/barcodes.md` para el detalle de por qué la búsqueda es exacta.

## Paginación

Las listas del backend devuelven `<X>Paginated`:

```graphql
{ data { … }  total  currentPage  prevPage  nextPage  lastPage }
```

Las mutaciones devuelven `SuccessResponse`:

```graphql
{ status  uuid  message }
```

## Números y dinero

Los montos llegan como `Float` con dos decimales y las cantidades con tres
(`numeric(15,3)`, porque se vende 1,5 lb de arroz).

Dos reglas:

- **No hagas aritmética de dinero en el front.** El total de una venta lo
  calcula y lo guarda el backend. Recalcularlo en el cliente crea dos verdades
  que un día se separan por un redondeo.
- **Formatea siempre con moneda**: `C$ 1,105.50`. Y con
  `font-variant-numeric: tabular-nums`, o las columnas de totales no se alinean.

## Tipos generados

Cuando se monte `graphql-codegen`, los tipos irán a `graphql/generated/` y **no
se editan a mano**. De ahí se importarán los enums del backend
(`SaleStatus`, `CashMovementType`, `ProductStatus`…) en vez de reescribirlos.

Mientras tanto se tipan a mano, con cuidado de que los enums coincidan con
`pos-be/src/utils/enums.ts`.

## Dos cosas del backend que te van a morder

1. **Hay que reiniciarlo** para que exponga operaciones nuevas: regenera su
   `schema.graphql` al arrancar.
2. **Pedir una relación nueva en el `gql` no basta.** El resolver del backend
   tiene que cargarla en TypeORM; si no, el campo vuelve `null` sin error.

## Realtime

El backend expone un gateway socket.io (`pos-be/docs/realtime.md`). Todavía no
hay consumo en el front. Los candidatos naturales son el estado de la caja entre
terminales y los avisos de stock bajo.
