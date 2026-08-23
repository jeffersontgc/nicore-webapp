# Inventario de componentes

Los tokens y las reglas visuales están en [`brand.md`](./brand.md); las
convenciones de código, en [`standards.md`](./standards.md).

> **Estado: el console tiene su base montada; el store, ninguna.**
> Existen 17 componentes en `apps/console/components/`. Lo del store sigue
> planificado, y este documento fija su inventario y sus props antes de
> escribirlos, para que no aparezcan tres botones distintos en tres pantallas.

## Dónde viven, y qué hay ya en `@nicore/ui`

Un componente se promueve a `packages/ui` **cuando la segunda app lo
necesita**, no antes: extraer sobre un solo consumidor congela una API que nadie
ha puesto a prueba, y después se rompe al primer uso real.

El primero en cumplir la condición fue **`DateRangeField`**, cuando la
recaudación y la auditoría del console dejaron sus dos campos nativos por un
rango. Subir lo obligó a llevar como prop lo único que difiere entre las dos
apps —el alto del campo, 48 px en el store y 40 en el console—, que es
exactamente lo que este documento anticipaba.

Subirlo tiene una trampa que no da error de compilación: **Tailwind no mira
dentro de `node_modules`**, y `@nicore/ui` llega por enlace simbólico desde ahí.
Sin la línea `@source "../../../packages/ui/src"` en el `globals.css` de cada
app, las clases del paquete no se generan y el componente se dibuja sin borde y
sin alto, con el código perfectamente tipado. Hay que añadirla en las dos apps
cada vez que suba un componente nuevo.

Los siguientes candidatos claros son `Card`, `Loader`, `Money`, `EmptyNote`,
`ErrorNote` y `Logo` — no dependen de nada del console. `Sidebar`, `Header` y
los bloques del panel no: su navegación y sus datos son de plataforma.

## Lo que ya existe — `apps/console/components/`

### `ui/`

| Componente | Archivo | Props |
|---|---|---|
| `Card` | `card.tsx` | `children`, `className?` — borde, sin sombra |
| `Section` | `section.tsx` | `title`, `description?`, `href?`, `hrefLabel?`, `prefetch?`, `children` |
| `StatCard` | `stat-card.tsx` | `label`, `value`, `hint?`, `tone?`, `icon?`, `href?`, `prefetch?` |
| `Money` | `money.tsx` | `amount`, `currency?` (`C$`), `compact?`, `className?` |
| `Loader` | `loader.tsx` | `label?` (`Cargando…`), `className?` — con `role="status"` |
| `EmptyNote` | `empty-note.tsx` | `children` — vacío tranquilo: no hay nada que hacer |
| `ErrorNote` | `error-note.tsx` | `message`, `onRetry?` — dice qué pasó y ofrece la salida |
| `Button` | `button.tsx` | `variant` (primary/secondary/ghost/danger), `fullWidth?`, `loading?`, `loadingText?`, `href?` |
| `TextField` | `text-field.tsx` | `label`, `error?`, `helper?` + atributos de `<input>`; `forwardRef` |
| `Select` | `select.tsx` | `label`, `options`, `placeholder?`, `error?`, `hideLabel?` |
| `StatusChip` | `status-chip.tsx` | `tone` (exito/aviso/error/info/neutro), `label` |
| `Switch` | `switch.tsx` | `label`, `helper?`, `hideLabel?` + atributos de `<input>` |
| `ChipToggle` | `chip-toggle.tsx` | `label`, `checked`, `onChange`, `disabled?`, `fullWidth?` |
| `Pagination` | `pagination.tsx` | `page`, `lastPage`, `total`, `take`, `onChange` |
| `Modal` | `modal.tsx` | `title`, `subtitle?`, `badge?`, `size?` (sm/md/lg), `onClose`, `children`, `footer?` |

`Select` es el nativo del sistema, no un desplegable propio: en una barra de
filtros se abre más rápido, funciona con teclado sin que haya que escribirlo, y
en móvil usa el selector del teléfono.

`Pagination` muestra el rango además de las flechas —"1–20 de 48"— porque le
dice al usuario cuánto le falta por revisar; solo con flechas hay que
adivinarlo.

### `Modal`, y por qué no lo escribe cada pantalla

El armazón del diálogo estaba copiado en tres pantallas, y con él se copiaban
sus fallos: el `Escape` colgaba de un `onKeyDown` puesto en un `div` sin foco
—así que no llegaba a dispararse nunca—, no había cierre al pulsar fuera, y sin
tope de altura un detalle largo se salía de la pantalla sin forma de llegar al
final. Ahora eso se resuelve una vez:

- El `Escape` se escucha **en el documento**, no en el nodo: funciona sin
  importar dónde esté el foco.
- Clic en el fondo cierra. Es `mousedown` y no `click`, porque al seleccionar
  texto dentro y soltar fuera el `click` cerraría a media selección.
- El foco entra al abrir, no se escapa con el tabulador, y al cerrar vuelve a
  donde estaba.
- El cuerpo tiene su propio scroll con encabezado y pie fijos; el fondo no se
  desplaza detrás.
- Entra con una animación de 180 ms que `prefers-reduced-motion` anula.

En móvil se ancla abajo, a ancho completo y con las esquinas superiores
redondeadas —el gesto de una hoja—; a partir de `sm` es una tarjeta centrada.

`onClose` se lee desde una referencia y el efecto no depende de ella. Quien usa
el componente le pasa una flecha nueva en cada render, y si el efecto dependiera
de ella se volvería a montar con cada tecla, robándole el foco al campo que se
está escribiendo.

Lo usan `AuditDetailDialog`, `PaymentDialog`, `SuspendDialog` y
`PlatformUserDialog`.

### Interruptor o chip: cuál va dónde

No hay casillas sueltas en el console. Se sustituyeron porque un cuadro de
cuatro píxeles obliga a leer opción por opción para saber qué está marcado, y
en una rejilla de trece eso es lo que pasaba.

| Cuándo | Qué |
|---|---|
| Una cosa encendida o apagada, y **se aplica sola** | `Switch` |
| Una cosa encendida o apagada **dentro de un formulario** | `Switch` |
| Varias opciones de una lista, **se guardan después** | `ChipToggle` |
| Un filtro de listado | `ChipToggle` |

La diferencia no es estética: un interruptor dice *"esto queda así"* y un chip,
*"esto entra en la selección"*. Poner interruptores en la plantilla de un giro
sugeriría que cada clic se aplica al instante, cuando lo que hay es una
selección que se guarda entera al final.

`Switch` es un `<input type="checkbox" role="switch">` con la pista dibujada
encima, y no un `<button>`: así conserva gratis el comportamiento nativo —entra
en el formulario, se marca con la barra espaciadora, el foco lo pinta el
navegador—. `ChipToggle` sí es un `<button>` con `aria-checked`, porque
semánticamente es un botón de dos estados y así se anuncia como presionado en
vez de como una casilla suelta sin grupo.

`StatCard.value` llega **ya formateado**: el componente no decide si es dinero o
una cuenta. `tone` es `neutral | success | warning | danger`, de la paleta de
estado, nunca de la de marca.

`Scroller` envuelve [OverlayScrollbars](https://kingsora.github.io/OverlayScrollbars/).
La barra nativa de Windows es una franja gris de 17 px que se queda ocupando
sitio, y sobre el índigo de la barra lateral se lee como un error de maquetación
antes que como un control. OverlayScrollbars la dibuja **encima del contenido**,
así que no roba ancho ni encoge lo de dentro al aparecer — medido: de 17 px
robados a 0, y el nav recupera los 200 px enteros.

`tone` no se deduce solo: la biblioteca no sabe qué hay detrás, y una barra
oscura sobre el índigo desaparece. `light` para superficies oscuras, `dark` para
claras — el nombre va al revés de lo que parece. Los colores del asa se ajustan
en `globals.css` sobrescribiendo las variables de la biblioteca, no con reglas
propias: así ella sigue encargándose del comportamiento y ahí solo se dice cómo
se ve.

La auditoría se pinta como **tabla**, no como filas apiladas. Los seis datos de
cada registro son los mismos en todas, y en columnas se comparan de un vistazo:
dos cambios seguidos del mismo campo, o todo lo que hizo una persona en una
tarde. Apilados había que leer cada uno.

La tabla lleva su propio scroll horizontal para que el cuerpo de la página nunca
se desplace de lado, y en pantallas chicas **oculta las dos columnas menos
urgentes** en vez de encoger las seis — sucursal y tipo de entidad siguen en el
detalle. Cada fila tiene **un solo elemento enfocable**: el botón de la
descripción se estira sobre la fila con un pseudoelemento, así se puede pulsar
en cualquier parte sin que el tabulador recorra seis celdas.

`Select` dejó de ser el `<select>` nativo. En Windows y Android el nativo se
pinta con el estilo del sistema —bordes cuadrados, tipografía y altura ajenas— y
en una barra de seis filtros eso rompe la línea entera. Va sobre **Base UI**,
que es headless: el aspecto lo ponen los tokens de marca. Se pierde el selector
propio del teléfono, y a cambio hay filas de 44 px, marca de lo elegido con
icono además de color, y recorrido escribiendo.

`DateRangeField` —ya en `@nicore/ui`— sustituye a dos `<input type="date">`. El
nativo cambia de aspecto en cada navegador y, sobre todo, **no sabe que las dos
fechas son un rango**: dejaba elegir un "hasta" anterior al "desde" sin decir
nada. Va sobre **react-day-picker** en modo rango con el mes en español, dentro
de un `Popover` de Base UI. Trae atajos —Hoy, Ayer, Últimos 7 días, Este mes—
porque en un mostrador la pregunta casi siempre es "¿qué pasó hoy?", y cobrarla
a seis gestos es cobrarla cara.

Las fechas se anclan **al mediodía local**, no a medianoche: `new Date("2026-08-16")`
es medianoche UTC, que en Nicaragua es el día anterior a las seis de la tarde, y
el calendario marcaría el día equivocado.

Sus cuatro props opcionales existen porque cuatro pantallas pedían cosas
distintas, y ninguna se puede adivinar leyendo el nombre:

| Prop | Cuándo | Por qué |
|---|---|---|
| `size` | `sm` en el console | El campo del console mide 40 px y el del store 48. Es lo único que difiere entre las dos apps |
| `hideLabel` | Barras de filtros sin rótulos | El rótulo pasa a `sr-only`, **no desaparece**: sin él el nombre accesible del botón sería "Cualquier fecha" y en una barra de cuatro filtros nadie sabría de cuál se trata |
| `clearable={false}` | Contabilidad, comisiones, personal y los días de un permiso | Ahí el período es **obligatorio**: la consulta exige las dos fechas, así que vaciarlo no filtra "cualquier fecha", manda una petición sin período que el servidor rechaza con un 400 |
| `allowFuture` | Entregas y los días de un permiso | Filtra la fecha **prometida**, y lo que está por repartir se prometió para mañana. Con el tope en hoy, la pizarra no puede contestar "¿qué hay que llevar el lunes?". Cambia también los atajos: Hoy, Mañana, Próximos 7 días |

El calendario va con `positionMethod="fixed"` y no con el `absolute` que Base UI
trae por defecto. Con `absolute` el panel **cuenta para la altura del
documento**, aunque viva en un portal: abrirlo cerca del final de una página la
estiraba y cerrarlo la soltaba de golpe, y como el navegador recorta el scroll
cuando la página se acorta por debajo de donde estabas, se veía un tirón. Se
medía así: con la página abajo del todo, la altura se quedaba clavada mientras el
panel estaba abierto —no bajaba ni cuando la lista se quedaba sin filas— y caía
de golpe al cerrar.

El nombre accesible del botón es el rótulo **y** el valor —"Cuándo, 1 ago – 20
ago"— por `aria-labelledby` con los dos ids. Con un `aria-label` a secas se
perdería el valor, que es justo lo que hay que oír antes de decidir si se
cambia.

**No sirve para una fecha suelta**, y por eso no todas las fechas de la
aplicación son este componente. El vencimiento de una factura, el día de un
asiento contable, la fecha de nacimiento de un empleado o el "de qué día" del
convertidor de tipo de cambio son **un valor**, no un período: forzarlas aquí
obligaría a leer `from` e ignorar `to`, que es una API que se rompe sola. Esas
siguen con su campo de fecha. Tampoco sirve para un rango con un extremo
abierto —un contrato "desde marzo, sin fecha de fin", una asignación de plan
indefinida—: un selector de rango no puede expresar "sin fin", porque al elegir
un solo extremo lo interpreta como ese día suelto.

`Money` es un componente y no una función de formato a propósito: garantiza que
todo monto lleve moneda y cifras tabulares sin depender de que quien escriba la
pantalla se acuerde. Formatea con `Intl.NumberFormat("es-NI")` y aplica la clase
`.cifra` (`tabular-nums`) de `globals.css`. Con `compact` va sin decimales, para
las cifras grandes del tablero.

Hay dos componentes de vacío porque son dos situaciones distintas: `EmptyNote`
es "no hay nada, y está bien"; `ErrorNote` es "no se pudo cargar". Mostrar un
fallo de red como si fuera una lista vacía hace que el usuario crea que perdió
datos.

### `layout/`

| Componente | Archivo | Rol |
|---|---|---|
| `ConsoleShell` | `console-shell.tsx` | Marco: `Sidebar` + `Header` + contenido |
| `Sidebar` | `sidebar.tsx` | `isOpen`, `onClose`, `counts?` — cajón en pantallas chicas |
| `Header` | `header.tsx` | `onOpenMenu` — menú de sesión, cierra con clic fuera o `Esc` |
| `Logo` | `logo.tsx` | `tone?` (`light` \| `dark`) |
| `NAV` | `nav.ts` | Catálogo estático de la navegación |

`ConsoleShell` existe como componente de cliente porque el estado del cajón lo
comparten la cabecera —que lo abre— y la barra —que se muestra—. Meterlo en el
layout obligaría a convertirlo entero en cliente y a perder el render en
servidor de las páginas.

`NAV` agrupa por **tarea**, no por entidad: Inicio, Cartera, Cobranza y
Plataforma. Los contadores (`badge`) llegan por props desde la barra y no se
declaran ahí, porque dependen de datos y `nav.ts` es un catálogo estático. Un
contador inventado en un panel de cobranza es peor que ninguno.

### `dashboard/`

`DashboardView` orquesta. Los bloques están partidos en dos capas por los
skeletons (ver [`skeletons.md`](./skeletons.md)):

| Componente | Consulta | Rol |
|---|---|---|
| `DashboardView` | `consoleOverview` | Orquesta y envuelve el primer skeleton |
| `DashboardContent` | — | Las cuatro tarjetas + cobranza + cartera |
| `CollectionsBlock` · `PortfolioBlock` | — | Reciben su porción por props |
| `TrialsBlock` | `consoleTrialsEnding` | Sección + skeleton propio |
| `TrialsList` | — | La lista pura |
| `GrowthBlock` | `consoleGrowth` | Sección + skeleton propio |
| `GrowthChart` | — | Las barras puras |
| `fixtures.tsx` | — | Datos de mentira que mide el CLI de Boneyard |
| `bone-scenes.tsx` | — | Lo que monta la ruta de captura `/bones` |

**La partición no es cosmética.** El componente puro es el que el fixture pinta
para que el CLI mida la geometría de verdad; y el que consulta no puede vivir
dentro de un fixture, porque su query saldría sin token y el error link cerraría
la sesión a mitad de la captura.

Son tres consultas y por eso tres skeletons: con uno solo, la portada esperaría
a la serie de doce meses para mostrar los cuatro números que se miran primero.

Dos reglas que vienen del backend y que los bloques respetan
(`pos-be/docs/dashboards.md`):

- `CollectionsBlock` muestra **emitido y cobrado por separado**, nunca uno solo:
  no tienen por qué coincidir —se cobra en agosto lo emitido en julio— y con un
  número el lector cree que falta plata cuando lo que hay es desfase.
- En `PortfolioBlock` los cortes son la misma población, así que el desglose
  **tiene que sumar el total**. Una cabecera que contradice su propio desglose
  destruye la confianza en el panel entero.

### `tiendas/`

El módulo de tiendas, partido igual que el panel:

| Componente | Consulta | Rol |
|---|---|---|
| `StoresView` | `platformStores` + catálogos | Orquesta: filtros, tabla y paginación |
| `StoresFilters` | — | Buscador y los tres selects |
| `StoresTable` | — | La tabla pura |
| `StoreForm` | `createStore` + catálogos | Alta completa |
| `StoreDetail` | `platformStore` | Detalle de una tienda |

`StoresFilters` no conoce el debounce: su input escribe en el estado inmediato
y quien lo retrasa es `useDebounce` en `StoresView`. Si el retraso viviera en
el componente, el campo se sentiría trabado al teclear.

Los selects, en cambio, disparan al instante: un clic, una consulta.

`StoresView` resetea la página al cambiar cualquier filtro **en el mismo
handler**, no en un efecto: un `setState` dentro de un `useEffect` dispara un
render en cascada —React 19 lo marca como error de lint— y pinta una vez con la
página vieja antes de corregirse.

Las etiquetas y los tonos de cada estado viven en `lib/store-labels.ts`, fuera
de los componentes: dos pantallas que llamen "En mora" y "Vencida" a lo mismo
hacen dudar de si son estados distintos.

### `cobranza/`

| Componente | Consulta | Rol |
|---|---|---|
| `ChargesView` | `platformCharges` | Cargos del período, filtros y cobro |
| `GenerateChargesPanel` | `generatePlatformCharges` | Ensayo y emisión del mes |
| `PaymentDialog` | `registerPlatformPayment` | Registro de un cobro |
| `ChargeDetail` | `platformCharge` | Detalle con los pagos aplicados |
| `OverdueView` | `overdueStores` + `suspendStore` | Mora y suspensión |
| `SuspendDialog` | — | Confirmación con motivo obligatorio |
| `CollectionsView` | `platformPayments` + `collectionSummary` | Recaudación |

Los saldos van con `fetchPolicy: "network-only"`: sobre ese número se decide a
quién cobrar y a quién suspender, y servirlo de caché arriesga suspender a quien
acaba de pagar.

**Los diálogos se montan con `key`** (`key={charge.uuid}`) y no resetean su
estado en un efecto: React 19 marca el `setState` dentro de `useEffect` como
error por renders en cascada, y remontar deja el estado inicial correcto sin
código que lo limpie.

`SuspendDialog` exige un motivo de al menos diez caracteres porque **el dueño lo
lee**: es lo único que ve en su pantalla de bloqueo, y ahí va el contacto para
regularizar.

`GenerateChargesPanel` va en dos pasos —ensayo y confirmación— porque emite
deuda a nombre de clientes reales.

### `plataforma/`

| Componente | Consulta | Rol |
|---|---|---|
| `ModulesView` | `platformModules` + `setModuleActive` | Catálogo de módulos |
| `BusinessTypesView` | `platformBusinessTypes` + `setBusinessTypeModules` | Giros y sus plantillas |
| `UsersView` | `platformUsers` + `setPlatformUserActive` | Personal de Nicore |
| `PlatformUserDialog` | `createPlatformUser` | Alta de una cuenta |
| `AuditView` | `platformAuditLogs` + `auditFilters` | Registro con seis filtros |
| `AuditDetailDialog` | `platformAuditLog` | El diff y el rastro técnico |
| `ReportsView` | `consolePortfolio` | Cartera por estado, plan y giro |

`BusinessTypesView` edita **en local hasta que se guarda**: marcar y desmarcar
casillas disparando una mutación por clic dejaría plantillas a medio aplicar si
algo falla en el medio. Se manda la lista entera y la tarjeta se remonta con la
plantilla nueva.

Los módulos `is_core` se muestran como texto y no como casilla: ofrecer un
interruptor que el backend va a rechazar es ofrecer una decisión que no existe.

`ReportsView` reutiliza `GrowthBlock` del panel en vez de duplicar el gráfico:
es la misma serie, y dos copias son dos cosas que un día dejan de coincidir.

`AuditView` ofrece **todos** los filtros que acepta el backend —texto, acción,
actor, tabla y rango de fechas—: un registro que solo se puede recorrer hacia
atrás deja de servir en cuanto pasa de dos pantallas. Las acciones y las tablas
del desplegable salen de los datos, no del enum: este tiene veinticuatro valores
y ofrecerlos todos llenaría el filtro de opciones que devuelven cero.

Las etiquetas viven en `lib/audit-labels.ts` y están **las veinticuatro**, no
solo las que se escriben hoy: el registro se lee tiempo después, y una acción
sin etiqueta saldría como `PERMISSION_REVOKED` en pantalla el día que alguien
la empiece a registrar.

El rastro técnico —navegador, identificador de petición y `metadata`— va solo
en el diálogo de detalle. En el listado, una columna de cadenas de navegador no
se lee.

### `auth/`

`LoginForm` — usa `signInConsole` de `@nicore/data` con `fetch` directo, sin
Apollo, y navega con `window.location.assign`. El porqué de las dos cosas está
en [`auth.md`](./auth.md).

## Tipos del console

En `apps/console/types/`: `NavItem`, `NavGroup`, `NavBadgeTone`, `SessionUser`
(`layout.ts`) y las formas del panel (`dashboard.ts`).

Van ahí y no en `graphql/generated/` porque no vienen del backend. Lo que sí
venga del esquema —`Store`, `Plan`, `PlatformCharge`— se importa, no se
reescribe: una copia a mano se desincroniza en la primera migración.

---

## `apps/store/components/`

Lo marcado como escrito existe; el resto está planificado.

| Archivo | Estado |
|---|---|
| `ui/` — `button`, `text-field`, `money`, `scroller`, `modal`, `select`, `status-chip`, `pagination`, `inherit-toggle`, `date-range-field`, `card`, `section`, `stat-card`, `table`, `bar-chart`, `empty-state`, `error-note` | Escrito |
| `auditoria/` — vista y diálogo de detalle | Escrito |
| `config/` — sucursales, su configuración y las cajas registradoras | Escrito |
| `reportes/` — las ocho secciones del reporte | Escrito |
| `pos/` — rejilla, carrito y los diálogos de cobro y de turno | Escrito |
| `caja/` — arqueo, libro de la gaveta e historial de turnos | Escrito |
| `catalogo/` — tabla, alta de producto, detalle, variantes y códigos | Escrito |
| `inventario/` — existencias, libro, ajustes por conteo y traslados | Escrito |
| `compras/` — pedidos, entradas, facturas, pagos y devoluciones | Escrito |
| `proveedores/` — directorio, ficha, agenda y qué surte cada uno | Escrito |
| `clientes/` — directorio, ficha, fiado, abono y direcciones | Escrito |
| `fiado/` — la cobranza y la antigüedad de la cartera | Escrito |
| `entregas/` — la pizarra de reparto, el recorrido y el cobro | Escrito |
| `gastos/` — la lista, el reparto por categoría y el ciclo de pago | Escrito |
| `tipo-de-cambio/` — el resumen del par, la serie, el convertidor y el histórico | Escrito |
| `contabilidad/` — las nueve secciones del libro y los estados | Escrito |
| `comisiones/` — resumen por persona, comisiones, planes y liquidaciones | Escrito |
| `pos/templates/` — las seis disposiciones del mostrador y sus piezas | Escrito |
| `devoluciones/` — el formulario de la nota y el historial | Escrito |
| `empleados/` — directorio, ficha, asistencia, permisos y catálogos | Escrito |
| `layout/` — `app-shell`, `sidebar`, `topbar`, `user-menu`, `logo`, `nav.ts`, `shell-provider` | Escrito |
| `search/command-palette.tsx` | Escrito, con datos de ejemplo |
| `auth/` — login, recuperar y restablecer contraseña | Escrito |
| `suspension/suspension-view.tsx` | Escrito |
| Todo lo demás | Planificado |

### Por qué el store no reutiliza los componentes del console

Se parecen, pero **no miden lo mismo, y esa es toda la diferencia**. El console
lo maneja personal de Nicore sentado en un escritorio, con ratón: 40 px de alto
y texto de 14 px sobran. El store lo maneja un dueño de pie en su mostrador,
con una tableta o un teléfono y muchas veces con el cliente esperando.

| | Console | Store |
|---|---|---|
| Alto de campo y botón | 40 px | **48 px** |
| Texto del campo | 14 px | **16 px** |
| Etiqueta | 12 px | 14 px |

Los 48 px salen del suelo de las guías —44 pt de Apple, 48 dp de Material—, que
es un mínimo, no un objetivo, cuando el dedo va con prisa. Los 16 px del campo
son obligatorios por otra razón: **por debajo de eso Safari en iOS hace zoom
solo al enfocar**, y el formulario se mueve de sitio en mitad de la escritura.

Cuando estos componentes suban a `@nicore/ui` tendrán que llevar el tamaño como
prop, no unificarse en uno de los dos valores.

### El armazón, y por qué es el que es

Se compararon tres propuestas de navegación en un laboratorio temporal y se
aprobó la **barra lateral**. El laboratorio ya se borró; queda anotado por qué
ganó y qué se descartó, que es lo que hace falta si alguien vuelve a abrir la
discusión.

| | Propuesta | Por qué no |
|---|---|---|
| A | **Barra lateral** — elegida | — |
| B | Acción primero: barra delgada + lanzador, y barra inferior de 5 en táctil | Deja más pantalla para vender, pero seis de los once módulos solo se descubren abriendo el lanzador |
| C | Riel con panel de subsecciones | Le da sitio propio a lo de Inventario y Configuración, a costa de dos columnas de navegación y etiquetas de una palabra |

El dato que ordenó la decisión: **son once destinos** y una barra inferior
admite cinco. A los pone todos con etiqueta y agrupados, que era lo que más
pesaba: que nadie tenga que aprender dónde está nada.

### UI base — `components/ui/`

**Reutilizarlos siempre; no crear equivalentes ad-hoc.**

| Componente | Archivo | Props principales |
|---|---|---|
| `Button` | `button.tsx` | `variant` (primary/secondary/ghost/danger), `size` (md/**lg** por defecto), `fullWidth`, `loading`, `loadingText`, `href` + atributos nativos |
| `TextField` | `text-field.tsx` | `label`, `error?`, `helper?`, `isPassword?` + atributos de `<input>`; `forwardRef` |
| `NumberField` | `number-field.tsx` | Como `TextField` pero con `decimals` (0 para unidades, 3 para peso) y teclado numérico en móvil |
| `MoneyField` | `money-field.tsx` | Entrada de monto con prefijo `C$` y dos decimales |
| `Select` | `select.tsx` | `label`, `options`, `value`, `onChange`, `error`, `isClearable` |
| `Table` | `table.tsx` | `columns`, `rows`, `align` por columna; cifras a la derecha y tabulares |
| `StatusChip` | `status-chip.tsx` | `tone` (exito/aviso/error/info), `label` — color de estado, nunca de marca |
| `Modal` | `modal.tsx` | `open`, `onClose`, `title?`, `size?` (sm/md/lg) |
| `EmptyState` | `empty-state.tsx` | `icon?`, `title`, `description?` |
| `Card` | `card.tsx` | `children`, `className?` — borde, sin sombra |
| `Section` | `section.tsx` | `title`, `description?`, `aside?`, `flush?`, `children` |
| `StatCard` | `stat-card.tsx` | `label`, `value` (ya formateado), `hint?`, `tone?`, `icon?` |
| `ErrorNote` | `error-note.tsx` | `message`, `onRetry?` — dice qué pasó y ofrece la salida |
| `BarChart` | `bar-chart.tsx` | `points`, `title`, `height?`, `labelEvery?` |

`Card`, `Section`, `StatCard` y `ErrorNote` se escribieron en el store para los
reportes en vez de esperar a promoverlos: son cuatro archivos de veinte líneas y
las medidas del store no son las del console. Cuando suban a `@nicore/ui`
tendrán que llevar el tamaño como prop —que es lo que ya hace `DateRangeField`
con su `size`, el primero en subir.

`DateRangeField` y `Switch` **no están en esta carpeta**: vienen de
`@nicore/ui`. Son los dos componentes de interfaz que las dos apps comparten de
verdad en vez de tener una copia cada una. `Switch` nació en el console y subió
cuando la configuración de la tienda lo necesitó; no le hizo falta prop de
tamaño, porque un interruptor mide lo mismo en las dos.

`Table` es genérico (`Column<T>` con `header`, `align`, `hideBelow` y `render`) y
lleva **su propio scroll horizontal**, para que el cuerpo de la página nunca se
desplace de lado.

`BarChart` dibuja con divs y no con una librería de gráficos: son treinta barras
como mucho, y una dependencia de gráficos pesaría más que toda la pantalla. Los
períodos en cero **se dibujan** —una línea mínima— porque si desaparecieran el
gráfico trazaría una recta entre los dos vecinos y sugeriría una continuidad que
no existió. Lleva un resumen `sr-only` con todos los valores: un gráfico a secas
no es accesible.

Hay dos componentes de vacío porque son dos situaciones distintas: `EmptyState`
es "no hay nada, y está bien"; `ErrorNote` es "no se pudo cargar". Mostrar un
fallo de red como una lista vacía hace creer al dueño que perdió datos.

`Loader` y `Money` no se rehacen: `Money` ya existe en el store y `Loader` se
promueve desde el console a `@nicore/ui`.

`NumberField` acepta decimales porque se vende 1,5 lb de arroz; forzar enteros
rompe la venta por peso, que ya soportan `units.decimal_allowed` y
`sale_items.quantity numeric(15,3)` en el backend.

### Layout — `components/layout/`

| Componente | Archivo | Rol |
|---|---|---|
| `Logo` | `logo.tsx` | Marca. `tone` (light/dark), `size`, `variant` (full/mark). **Escrito** |
| `AppShell` | `app-shell.tsx` | Envoltura autenticada: `Sidebar` + `Topbar` + `main`. **Escrito** |
| `Sidebar` | `sidebar.tsx` | 200 px, filas de 44. Cajón por debajo de `lg`. **Escrito** |
| `Topbar` | `topbar.tsx` | Tienda y sucursal, paleta, avisos, menú de usuario. **Escrito** |
| `UserMenu` | `user-menu.tsx` | Perfil y cerrar sesión, separado y en rojo. **Escrito** |
| `ShellProvider` | `shell-provider.tsx` | Trae usuario, rol y tiendas en una petición. **Escrito** |
| `StoreSwitcher` | `store-switcher.tsx` | Cambio de tienda o sucursal. **Resetea la caché de Apollo** |
| `UserMenu` | `user-menu.tsx` | Perfil, cerrar sesión |

`StoreSwitcher` tiene que llamar `client.resetStore()` al cambiar de tienda; si
no, se ven los datos de la anterior mientras llega la nueva respuesta. Ver
[`data.md`](./data.md).

Que el `Sidebar` oculte lo del dueño a un vendedor es **cosmética**: la frontera
la impone el backend en cada consulta. Ver [`routing.md`](./routing.md).

`AppShell` deja **el punto de venta sin armazón**: es la pantalla donde se pasa
el turno con el cliente esperando, y cada píxel de cromo es un píxel menos de
lista de productos. La salida la pone la propia pantalla.

`Sidebar` envuelve su navegación en `Scroller` y monta el botón de plegar
**sobre la costura**, con `absolute`, y **por debajo de la línea de la
cabecera**: arriba del todo de la zona de módulos, que es la columna que se
pliega. A la altura del logo parecía parte de la marca. Antes de eso ocupaba una
fila entera abajo —alto que le quitaba a los módulos— y en desarrollo quedaba
debajo del distintivo de Next, que lo tapaba. Ahí no ocupa nada del flujo y
señala lo que hace: el borde que va a mover. Es **solo el galón, sin círculo**,
y por eso queda dentro del borde en vez de montado sobre él: sin fondo propio, a
caballo de la costura tendría media flecha sobre índigo y media sobre la
superficie clara. Mide 28 px, con el área tocable extendida a 44 con un
pseudoelemento.

**El cursor de mano va como regla base en `globals.css`**, no clase por clase.
Tailwind v4 dejó de forzarlo y devolvió a los botones el `cursor: default` del
navegador: sin la regla, ni un solo botón de la aplicación avisaba de que se
podía pulsar. Repartir `cursor-pointer` por cuarenta sitios garantiza que alguno
se quede fuera. Lo deshabilitado queda excluido, porque ahí el cursor es parte
del mensaje.

`Sidebar` oculta los módulos de dueño a un vendedor, pero eso es **cosmética**:
la frontera la impone el backend con `StoreOwnerGuard` en cada consulta. Y
mientras no se sabe el rol enseña solo lo de todos — al revés, los módulos del
dueño parpadearían y desaparecerían.

`Topbar` **no lleva `backdrop-blur`**, y es a propósito. Lo llevaba, y costó:
`backdrop-filter` crea bloque contenedor para los descendientes `fixed`, así que
la capa de la paleta resolvía su `inset-0` contra la barra de 56 px en vez de
contra la ventana. Se veía casi bien y pulsar fuera no cerraba. Tanto la paleta
como el `Modal` del console se montan ahora con `createPortal` en
`document.body`, que quita el problema de raíz.

El `Logo` resuelve el núcleo —el círculo del cruce— con el color del fondo que
tiene detrás, nunca con blanco fijo: sobre índigo un agujero blanco parte la N
en dos. Ver [`brand.md`](./brand.md), sección 2.

### Sesión — `components/auth/`

`login-form.tsx` es el formulario de `/auth/login`. Llama `signIn()` de
`@nicore/data` —`fetch` directo, no Apollo: todavía no hay token que adjuntar y
un 401 aquí es una contraseña equivocada, no una sesión vencida— y al entrar
navega con `window.location` en vez del router, para que el proxy relea la
cookie recién escrita antes de servir el panel.

Tres detalles que no se ven hasta que fallan:

- Tras un intento fallido **el foco vuelve al campo de correo**. Si se queda en
  el botón hay que tabular hacia atrás para corregir.
- El aviso de error lleva `role="alert"` e icono además del rojo: el color solo
  deja fuera a quien no lo distingue.
- El `Suspense` que exige `useSearchParams` devuelve el hueco del formulario ya
  dibujado y no `null`; si no, la pantalla salta de alto al hidratar.

El layout `(auth)/layout.tsx` **esconde el panel de marca por debajo de `lg`** en
vez de apilarlo sobre el formulario: en un teléfono el dueño ya sabe qué abrió,
y lo que necesita es el campo de correo sin desplazar.

`forgot-password-form.tsx` y `reset-password-form.tsx` cubren la recuperación.
El segundo calcula su estado —comprobando, enlace muerto, formulario, listo— en
el render en vez de guardarlo: tenerlo en un `useState` obligaba a un efecto que
lo pusiera en "inválido" cuando faltaba el token, y eso es estado derivado
escrito a mano, con un render de más y una copia que se puede desincronizar.
El detalle del flujo está en [`routing.md`](./routing.md).

**Nada de estas pantallas explica lo obvio.** Nada de "el mismo correo con el
que entrás" ni "repetila para no equivocarte": quien las lee lleva su propio
negocio y sabe qué es un correo. El texto de apoyo se reserva para lo que el
usuario no puede saber —el mínimo de caracteres, que el enlace vence en una
hora—, y para nada más.

### Punto de venta — `components/pos/`

El módulo con más peso. Se usa de pie, con fila esperando, y por eso va a
pantalla completa: `AppShell` lo deja sin barra lateral ni contenedor, y cada
píxel de cromo es un píxel menos de rejilla.

| Componente | Archivo | Rol |
|---|---|---|
| `PosView` | `pos-view.tsx` | Orquestador: carrito, catálogo, turno y todos los diálogos |
| `CatalogGrid` | `catalog-grid.tsx` | Rejilla de productos, con el campo que es buscador **y** lector |
| `CartPanel` | `cart-panel.tsx` | Líneas, cliente, totales previstos y las acciones de la venta |
| `CheckoutDialog` | `checkout-dialog.tsx` | Cobro: método, recibido, vuelto y fiado con abono |
| `OpenRegisterDialog`, `CashMovementDialog`, `CloseShiftDialog`, `ClosedRegisterWall` | `shift-dialogs.tsx` | El turno: abrir, mover efectivo, cerrar, y la pared cuando no hay caja |
| `DiscountDialog`, `NoteDialog`, `ParkedSalesDialog`, `ReceiptDialog` | `extras-dialogs.tsx` | Descuento, nota, pausadas y el ticket |

**El buscador y el lector comparten campo pero no comportamiento.** El lector
escribe trece caracteres en milisegundos y termina con Enter: ahí se resuelve
exacto y se agrega sin pasar por la rejilla. Escribir un nombre a mano filtra con
300 ms de retraso. Meterle ese retraso al escaneo es metérselo a cada producto de
la cola.

**El campo de escaneo recupera el foco después de cada acción.** Si lo pierde, el
siguiente escaneo se escribe en la nada y el cajero lo descubre tarde: con el
cliente ya pagando y una línea de menos.

**Los totales del carrito son una previsión, no la verdad.** El impuesto por
variante y el prorrateo del descuento los resuelve el servidor al cobrar, y el
ticket que vuelve es el que manda. Se calculan igual en la pantalla porque el
cajero tiene que poder decir cuánto es antes de tocar nada. El impuesto solo se
pinta si de verdad hubo: una línea "IVA C$0.00" en una pulpería de cuota fija
parece un fallo del sistema. Ver `pos-be/docs/taxes.md`.

**Sin caja abierta la pantalla se tapa con una pared**, no con un aviso. Una
venta sin turno quedaría fuera del arqueo y del corte del día; dejar la pantalla
usable con un cartelito encima invita a intentarlo.

### Caja — `components/caja/`

Es el otro lado del punto de venta: el POS abre y cierra el turno con el cliente
enfrente, y `/caja` es donde se **revisa**. Por eso lo que en el POS es un
diálogo —el arqueo— aquí está desplegado sobre la página, y lo que en el POS no
cabe —el libro de la gaveta y los turnos anteriores— aquí es el contenido.

| Componente | Archivo | Rol |
|---|---|---|
| `CashView` | `cash-view.tsx` | Orquestador: turno abierto, libro, historial |
| `ShiftSummary` | `shift-summary.tsx` | El arqueo en dos mitades. Lo comparte con el diálogo del POS |
| `MovementBook` | `movement-book.tsx` | El libro de la gaveta, con **saldo corrido** |
| `ShiftHistory` | `shift-history.tsx` | Turnos anteriores con su diferencia |
| `ShiftDetailDialog` | `shift-detail-dialog.tsx` | Un turno pasado entero: cierre, arqueo y libro |

Los tres diálogos de acción —abrir, movimiento, cierre— son los de
`components/pos/shift-dialogs.tsx`, importados y no copiados: abrir con un fondo
distinto según la pantalla desde donde se abra sería el peor error posible en
esta parte del sistema. Por lo mismo `ShiftSummary` vive aquí y lo consume el
POS: la cuenta del arqueo no puede tener dos versiones según dónde se mire.

**El arqueo está partido en dos y esa partición es el punto.** Arriba lo que
está en la gaveta; abajo lo que se registró en el turno y no la tocó. Sumar las
dos mitades es el error clásico del cierre —la tarjeta no se cuenta, la venta
fiada tampoco— y por eso ni siquiera hay un total que las junte.

**El libro lleva saldo corrido, y esa columna es la razón de que exista.** Sin
ella hay una lista de importes sueltos y la pregunta que trae a alguien ahí
—"¿de dónde salieron los C$ 3.240 que dice el arqueo?"— sigue sin respuesta. El
signo de cada asiento sale de `lib/cash-labels.ts`, que copia el criterio del
servidor: si se desviara, el libro dejaría de cuadrar con el arqueo y nadie
sabría cuál de los dos miente.

**El historial no lleva fila de totales.** Sumar la columna del fondo inicial
inventaría dinero que nunca existió —si Juan abrió con C$ 500 y María también,
son los mismos billetes— y sumar los conteos daría el mismo disparate. Lo único
que se suma en un día son las diferencias, y eso es un reporte.

`CloseShiftDialog` muestra el esperado y la diferencia **después** de teclear el
conteo, nunca antes: si el cajero ve el esperado primero, escribe ese número y
el arqueo deja de medir nada.

### Resto

- **`components/clientes/`** — `CustomerList`, `CustomerForm`,
  `CreditAccountCard` (límite, saldo, disponible), `CreditTransactions`,
  `PaymentDialog` (abono).
### Catálogo — `components/catalogo/`

| Componente | Archivo | Rol |
|---|---|---|
| `CatalogView` | `catalog-view.tsx` | La tabla con sus filtros |
| `ProductForm` | `product-form.tsx` | El alta, con existencia inicial |
| `VariantFields` | `variant-fields.tsx` | Los campos de una variante. Exporta `suggestSku` |
| `ProductDetailView` | `product-detail-view.tsx` | Variantes, márgenes y existencia por sucursal |
| `VariantDialog` | `variant-dialog.tsx` | Editar precio, costo, SKU y unidad |
| `BarcodeDialog` | `barcode-dialog.tsx` | Los códigos de una variante |
| `QuickCreateDialog` | `quick-create-dialog.tsx` | Categoría o unidad sin salir del alta |

**El alta arranca como producto simple.** El modelo tiene variantes, pero la
mayoría de lo que vende una pulpería no las tiene: el producto *es* su variante.
La pantalla lo trata así por defecto y solo enseña la máquina de variantes a
quien marca la casilla. Empezar mostrándola obliga a todos a aprender un
concepto que casi nadie necesita.

**La existencia inicial va en el mismo formulario.** Un producto sin existencia
no se puede vender —la tienda no admite saldo negativo—, así que separarlo en
otra pantalla garantiza que la mitad del catálogo nazca inservible.

**El margen se calcula a la vista, mientras se escribe el precio.** La pregunta
que sigue siempre al precio es cuánto queda, y hacerla mentalmente cincuenta
veces seguidas es donde se cuelan los errores. Si el precio baja del costo, deja
de ser un dato y pasa a ser una alerta.

**El SKU se sugiere del nombre y se manda tal cual se ve.** El servidor sabe
generar uno, pero le pone sufijo numérico: la pantalla enseñaría `CEMENTO` y se
guardaría `CEMENTO-1`. Un SKU va impreso en la etiqueta y se busca de memoria.

**El campo de código de barras es un campo normal.** El lector emula un teclado:
se pone el cursor y se escanea. En `BarcodeDialog` el Enter agrega, para pasar
códigos uno tras otro sin tocar el ratón.

**Las categorías y unidades se crean desde el alta.** La primera vez no hay
ninguna, y mandar a configuración a mitad del formulario pierde lo escrito.

### Inventario — `components/inventario/`

| Componente | Archivo | Rol |
|---|---|---|
| `StockView` | `stock-view.tsx` | Existencias con su valor y sus filtros |
| `LedgerView` | `ledger-view.tsx` | El libro de movimientos |
| `AdjustmentsView` | `adjustments-view.tsx` | Los conteos registrados |
| `AdjustmentDialog` | `adjustment-dialog.tsx` | Contar el estante |
| `TransfersView` | `transfers-view.tsx` | Traslados y su ciclo |
| `TransferDialog` | `transfer-dialog.tsx` | Armar un traslado |
| `ReceiveDialog` | `receive-dialog.tsx` | Recibir lo que llegó |
| `DocumentLinesDialog` | `document-lines-dialog.tsx` | Las líneas de un ajuste o un traslado |
| `VariantPicker` | `variant-picker.tsx` | Buscar producto **enseñando su saldo** |
| `StockLevelsDialog` | `stock-levels-dialog.tsx` | Mínimo y cantidad a pedir |

**Las existencias van de menos a más**, y esa decisión es la pantalla entera:
nadie abre el inventario para ver lo que sobra. Lo agotado y lo que se está
acabando queda arriba sin tocar un filtro.

**El valor del inventario lo calcula el servidor sobre todo el filtro**, no
sobre la página. Sumar las cincuenta filas visibles daría el valor de la página
y lo llamaría el valor del inventario.

**En el conteo se escribe lo que hay, no la diferencia.** Nadie cuenta un
estante y calcula de cabeza cuánto falta. Lo que la pantalla enseña como "el
sistema dice" es la foto de ese momento y **se dice que lo es**: el servidor
recalcula contra el saldo que bloquea al guardar, así que una venta hecha
mientras se contaba no se convierte en un faltante inventado.

**`VariantPicker` enseña el saldo junto a cada resultado**, y esa columna es la
razón de que sea un buscador y no un desplegable: quien arma un traslado
necesita saber si hay treinta antes de escribir treinta.

**El estado de un traslado es la acción disponible.** Sin enviar se envía, en
camino se recibe, recibido no se toca. El botón de cada fila cambia con el
estado en vez de ofrecer siempre las tres cosas y fallar en dos.

**Recibir viene preparado con lo enviado.** El caso corriente es que llegue
completo, y hacer teclear treinta líneas iguales entrena a teclear sin mirar. Lo
que falta se marca y la pantalla avisa de que **no vuelve al origen**: se perdió
en el camino, y el libro dice eso.

### Compras — `components/compras/`

| Componente | Archivo | Rol |
|---|---|---|
| `PurchasesView` | `purchases-view.tsx` | Las cinco pestañas y todos los diálogos |
| `OrderDialog` | `order-dialog.tsx` | Armar un pedido |
| `ReceiveDialog` | `receive-dialog.tsx` | Registrar lo que llegó y a qué costo |
| `InvoiceDialog` | `invoice-dialog.tsx` | La factura del proveedor |
| `PayDialog` | `pay-dialog.tsx` | Pagar total o parcialmente |
| `ReturnDialog` | `return-dialog.tsx` | Devolver mercadería |
| `PurchaseLinesDialog` | `purchase-lines-dialog.tsx` | Las líneas de cualquier documento, y los pagos de la factura |
| `SupplierSelect` | `supplier-select.tsx` | Elegir proveedor, con sus días de plazo |

**Abre en "por pagar"** y no en la lista de pedidos, porque esa es la pregunta
con la que alguien entra el lunes por la mañana: a quién hay que pagarle y
cuánto está vencido. Las cinco pestañas son las cinco patas del ciclo en el
orden en que se preguntan: se debe → se facturó → se pidió → llegó → se
devolvió.

**Cada alta aterriza en su pestaña.** Quien arma un pedido desde "por pagar"
recibiría si no un aviso de éxito y una tabla donde el pedido no está: el sitio
donde quedó lo que acabás de hacer es parte de haberlo hecho.

**El pedido sugiere la cantidad** cuando el producto tiene mínimo fijado: pedir
hasta el mínimo es la respuesta correcta casi siempre, y tenerla escrita ahorra
la resta mental en cada uno de los treinta renglones.

**La recepción viene puesta con lo que falta del pedido** y pide el costo real
del papel que trae la camioneta. Guardar el estimado hace que la utilidad de
todo lo que se venda de ese lote salga mal.

**La factura avisa de que no vuelve a mover inventario.** Es lo primero que
preocupa a quien la usa por primera vez, y decirlo cuesta una línea.

**El pago viene puesto con el saldo completo**, porque pagar la factura entera
es lo que se hace nueve de cada diez veces. Y avisa cuando sale de la gaveta:
es la operación que descuadra el arqueo si nadie la registró.

`SupplierSelect` es un desplegable y no un buscador porque una tienda tiene
diez o veinte proveedores, no quinientos. Enseña los días de plazo junto al
nombre porque son los que deciden el vencimiento de la factura.

### Clientes — `components/clientes/` y `components/fiado/`

| Componente | Archivo | Rol |
|---|---|---|
| `CustomersView` | `clientes/customers-view.tsx` | El directorio con sus filtros y el alta |
| `CustomerDetailView` | `clientes/customer-detail-view.tsx` | La ficha y sus tres pestañas |
| `CustomerForm` | `clientes/customer-form.tsx` | Alta y edición |
| `PaymentDialog` | `clientes/payment-dialog.tsx` | Recibir un abono. Se usa desde la ficha y desde la cobranza |
| `CreditTermsDialog` | `clientes/credit-terms-dialog.tsx` | A quién se le fía y hasta cuánto |
| `AdjustDialog` | `clientes/adjust-dialog.tsx` | Perdonar o corregir deuda |
| `DueDateDialog` | `clientes/due-date-dialog.tsx` | Cuándo se espera el pago de un fiado |
| `AddressDialog` | `clientes/address-dialog.tsx` | Una dirección |
| `CollectionsView` | `fiado/collections-view.tsx` | La cartera por cobrar |

**`/clientes` y `/fiado` leen lo mismo con dos preguntas distintas.** El
directorio contesta "quiénes son mis clientes" y pone arriba a los que deben;
la cobranza contesta "a quién le cobro hoy", solo trae a los que deben, ordena
por lo vencido y su acción de fila es recibir el abono, no abrir la ficha.
Fundirlas en una sola pantalla obligaría a la de cobrar a arrastrar filtros que
estorban.

**El alta solo exige el nombre.** Es el alta del mostrador: nombre, teléfono y
cédula si la trae. Un formulario que pide más se salta, y el cliente acaba
anotado como "el de la moto" en un cuaderno. La cédula lleva su propia
explicación porque en el fiado es la garantía y porque impide que la misma
persona termine con dos fichas y la deuda partida en dos saldos.

**El abono viene puesto con el saldo completo** —es lo que se hace la mayoría
de las veces— y, cuando hay algo vencido, ofrece el atajo de cobrar solo eso:
es la conversación real del mostrador. Avisa de que el efectivo entra a la
gaveta, porque es plata que no corresponde a ninguna venta del turno y quien
cierra la caja por la noche tiene que saber de dónde salió el sobrante.

**La corrección de saldo pregunta primero la dirección y después el número.**
Escribir un negativo en un campo es la clase de cosa que se hace mal a la
primera, y aquí equivocarse es perdonar deuda que no se quería perdonar.

**La fecha de pago se pone con plazos, no con calendario.** En el mostrador se
habla en "a la quincena", no en fechas; obligar a abrir un calendario hace que
nadie ponga fecha, y sin fecha hay deudores pero no morosos. Se edita desde la
propia fila del estado de cuenta.

**La antigüedad de la cartera es una sola barra repartida**, no cinco cifras
sueltas: lo que dice si la cartera está sana es la proporción de deuda vieja.
Cada tramo es además un filtro de la lista de abajo —enseñar "más de 90 días"
sin poder ver quiénes son deja el dato a medio camino—.

### Gastos — `components/gastos/`

| Componente | Archivo | Rol |
|---|---|---|
| `ExpensesView` | `expenses-view.tsx` | La lista, los filtros y el reparto del gasto |
| `ExpenseForm` | `expense-form.tsx` | Alta y corrección, con sus líneas |
| `ExpenseDetailDialog` | `expense-detail-dialog.tsx` | La ficha: líneas, pagos y qué se puede hacer |
| `PayExpenseDialog` | `pay-expense-dialog.tsx` | Pagar, entero o en parte |
| `CategoryDialog` | `category-dialog.tsx` | Las categorías, con lo que se lleva cada una |

**Abre con el mes en curso y el resumen arriba**, porque la pregunta con la que
se entra no es "listame los gastos" sino "en qué se me va la plata". El reparto
por categoría contesta eso de un vistazo, y **cada tramo filtra la lista de
abajo**: enseñar "40 % en fletes" sin poder pulsar para ver cuáles deja el dato
a medio camino.

**El total va contra el periodo anterior.** Un total suelto no dice nada;
"42 000 en agosto" solo significa algo al lado de lo de julio. Y en un gasto
subir es malo, así que el color va al revés que en las ventas —eso se decide en
`changeState`, no en el JSX, que es donde se pinta mal si nadie lo decide—.

**La categoría va en la línea, no en el gasto.** Un mismo recibo mezcla cosas:
el pago al ferretero trae material y flete, y meterlo todo en una categoría hace
que el reporte del mes diga que la tienda gasta en "varios".

**El impuesto se escribe por línea, no se calcula.** Quien emite el recibo
redondea a su manera, y un gasto que no cuadra al céntimo con su papel es una
discusión cada mes con quien lleva la contabilidad.

**El pago avisa cuando sale de la gaveta**, y la ficha marca cuáles pagos
salieron de ahí. Es la marca que permite cruzar el gasto con el arqueo del
turno: sin ella, un faltante de caja no se puede explicar mirando los gastos.

**Las categorías van en el mismo diálogo que su lista**, y el diálogo se queda
abierto al guardar: casi nadie lo abre para crear una a ciegas, se abre para ver
las que hay y añadir las que faltan.

**Los doce filtros avanzados se esconden y se cuentan** en el botón, igual que
en entregas y por la misma razón: doce filtros a la vista convierten una lista
de trabajo en un formulario, y un filtro puesto que no se ve hace que la lista
parezca vacía.

### Contabilidad — `components/contabilidad/`

| Componente | Archivo | Rol |
|---|---|---|
| `AccountingView` | `accounting-view.tsx` | El armazón: la activación, el rango y las nueve pestañas |
| `OverviewTab` | `overview-tab.tsx` | ¿Está al día? ¿Cuadra? ¿Dónde está la plata? |
| `PostingDialog` | `posting-dialog.tsx` | El barrido: qué va a hacer y qué hizo |
| `JournalTab` | `journal-tab.tsx` | El libro diario con once filtros |
| `EntryDetailDialog` | `entry-detail-dialog.tsx` | La ficha de un asiento, con el cuadre al pie |
| `EntryForm` | `entry-form.tsx` | Un asiento a mano, con el descuadre en vivo |
| `LedgerTab` | `ledger-tab.tsx` | El mayor de una cuenta |
| `TrialBalanceTab` | `trial-balance-tab.tsx` | La balanza de sumas y saldos |
| `IncomeStatementTab` | `income-statement-tab.tsx` | El estado de resultados |
| `BalanceSheetTab` | `balance-sheet-tab.tsx` | El balance general |
| `ChartTab` | `chart-tab.tsx` | El plan de cuentas y los enlaces del motor |
| `BanksTab` | `banks-tab.tsx` | Cuentas, movimientos y conciliación |
| `PeriodsTab` | `periods-tab.tsx` | Abrir, cerrar, reabrir y bloquear |

**Se activa a mano, y mientras no se active la ruta explica qué hace.** La
mayoría de las pulperías no lleva libros, y sembrarle treinta y seis cuentas a
quien nunca las va a mirar añade una pantalla y ninguna respuesta. La pantalla de
alta dice, además, que **la contabilidad lee las operaciones y no las modifica**:
es la primera pregunta de cualquiera al ver un botón que promete tocar los libros.

**El rango vive en el armazón, no en cada pestaña.** Es la misma pregunta para
las nueve, y tenerlo por pestaña permitiría comparar un estado de resultados de
agosto contra un balance de julio sin darse cuenta.

**Las dos preguntas del resumen van juntas y en ese orden: ¿está al día? y
¿cuadra?** Un balance cuadrado con doscientas ventas sin contabilizar cuadra por
casualidad, así que enseñar "cuadra" sin enseñar "faltan doscientas" es
tranquilizar sin motivo.

**El barrido enseña qué va a hacer antes de hacerlo, y qué hizo origen por
origen.** Un botón que escribe cuatrocientos asientos sin avisar es un botón que
nadie pulsa dos veces con confianza. Y el resultado es una tabla y no un "listo"
porque cada origen corre en su propia transacción: hay que poder ver cuál falló.

**En el asiento a mano, el debe y el haber son dos columnas, no un importe con
signo.** Es como un contador escribe y lee un asiento, y permite comprobar de un
vistazo que las dos suman igual; con un importe firmado, un signo mal puesto pasa
desapercibido hasta que el balance no cuadra. Escribir en una columna **vacía la
otra**, porque una línea cargada y abonada a la vez no significa nada. Y el
descuadre se enseña mientras se teclea, con la diferencia y de qué lado falta:
con doce líneas, encontrar dónde sobran ochenta córdobas es el trabajo, y la
pantalla lo puede hacer.

**El único sitio donde el rojo significa "algo está roto"** es el cuadre. En el
resto del sistema el rojo es "revisá esto"; un balance descuadrado no es un dato
que mirar.

**Una cuenta de activo con saldo acreedor se presenta en el haber**, no neteada
contra el debe: es la anomalía que un contador viene a buscar —una caja en
descubierto— y netearla la esconde. La balanza lo dice al pie, junto a la nota de
que los totales suman solo las cuentas de detalle.

**Los dos estados financieros avisan cuando falta contabilizar algo.** Presentar
una utilidad con doscientas ventas fuera del libro y no decirlo es enseñar un
número falso con cara de exacto.

**El balance general dice que es a una fecha.** Un balance "de agosto" no existe:
los saldos son acumulados hasta el corte, así que solo se usa el "hasta" del
rango. Y explica por qué el resultado puede seguir apareciendo abierto después de
cerrar el período: el asiento de cierre lleva la fecha del último día, así que un
balance cortado antes de ese día enseña el resultado abierto —y a esa fecha lo
estaba—.

### Tipo de cambio — `components/tipo-de-cambio/`

| Componente | Archivo | Rol |
|---|---|---|
| `RatesView` | `rates-view.tsx` | El resumen del par, los filtros y el histórico |
| `RateChart` | `rate-chart.tsx` | La serie como línea, con eje ajustado al rango |
| `ConverterCard` | `converter-card.tsx` | Convertir un importe, con la tasa que se aplicó |
| `RateForm` | `rate-form.tsx` | Registrar o corregir la tasa del día |

**Abre con el aviso, no con la lista.** Con el córdoba deslizándose todos los
días, el dato que cambia decisiones no es el histórico sino "¿está registrada la
de hoy?". Operar con la tasa de la semana pasada cuesta plata en cada cambio, y
esa pérdida no aparece en ningún informe: se diluye en el margen de cada venta
en dólares. Por eso el aviso va arriba de todo y con su botón al lado.

**La variación no se pinta de verde ni de rojo.** En una tasa de cambio subir no
es bueno ni malo —para quien vende en dólares es a favor y para quien compra es
en contra—, así que la dirección la dice la flecha y no el color. Ponerle color
sería afirmar algo que la pantalla no sabe. La única cifra con juicio es la
**brecha**: por debajo de la oficial se está perdiendo en cada cambio, y eso sí
es rojo.

**El gráfico no reutiliza `BarChart`.** Las barras del resto del sistema
arrancan en cero porque miden cantidades: cero ventas es cero. Una tasa no tiene
cero —entre 36.50 y 36.70 hay dos meses de deslizamiento, y en una escala desde
cero eso es medio píxel—, así que `RateChart` ajusta el eje al rango de la serie.
Un eje recortado exagera el movimiento, y eso engaña si no se avisa: por eso el
piso y el techo llevan su cifra a la vista y hay una nota que lo dice. La serie
**se recorre con las flechas del teclado**, porque un dato que solo aparece al
pasar el ratón no existe para quien no usa ratón.

**El convertidor convierte en el servidor.** Multiplicar en el navegador por la
tasa que se está enseñando sería más rápido, pero dejaría dos criterios
distintos —el de la pantalla y el que aplican las ventas— sobre el mismo número.
Y de paso el servidor contesta con **qué tasa usó**: si es de otro día, si viene
invertida del par contrario, y si es la de la tienda o la global. Eso es la
mitad de la respuesta, y es la parte que un cliente puede discutir en el
mostrador.

**El convertidor va en pila, no en tres columnas.** Ocupa un tercio del ancho, y
con "importe | invertir | resultado" en fila el tercer bloque se montaba encima
del botón: los clics caían en el resultado y el sentido no se invertía nunca. Lo
descubrió la revisión por navegador, no el typecheck.

**El alta avisa del salto y no lo bloquea.** Si el valor se aparta más de un
tres por ciento del vigente, casi siempre es una coma mal puesta —36.6 escrito
3.66— pero también puede ser un día de verdad malo. Se enseña la advertencia
junto al campo y se deja guardar: el dueño sabe si el córdoba se movió o si se
equivocó.

**La oficial no se puede borrar desde aquí**, y la fila lo dice en vez de dejar
el hueco de un botón ausente. La comparten todas las tiendas y quitarla desde
una la quitaría de las demás; se corrige registrándola otra vez, que el alta
sobrescribe por par, fecha y fuente.

**Los decimales son seis, no dos.** Una tasa de 36.6234 redondeada a 36.62
cambia el resultado de convertir cien mil córdobas en varias unidades, y esta
pantalla existe para que ese número sea exacto. El separador lo pone la
localidad: en Nicaragua el decimal es el punto y el millar la coma.

### Configuración — `components/config/`

| Componente | Archivo | Rol |
|---|---|---|
| `StoreDataView` | `store-data-view.tsx` | Los datos del negocio, cómo vende, y lo que ajusta Nicore |
| `StoreUsersScreen` | `store-users-view.tsx` | Quién entra a la tienda y a quién se le quita |
| `CatalogsView` | `catalogs-view.tsx` | Impuestos, listas de precios y formas de cobro |
| `PosTemplatesView` | `pos-templates-view.tsx` | Elegir la disposición del mostrador |
| `PosPreview` | `pos-preview.tsx` | La vista previa a pantalla completa, con datos de mentira |
| `BrandingView` | `branding-view.tsx` | Los colores y la letra de la tienda |
| `SellerForm` | `seller-form.tsx` | Alta de vendedor: cuenta y ficha en una |
| `BranchesView` | `branches-view.tsx` | Las sucursales |
| `BranchDialog` | `branch-dialog.tsx` | Alta y edición de una sucursal |
| `CashRegistersView` | `cash-registers-view.tsx` | Las cajas registradoras |

`BrandingView` **previsualiza sobre la aplicación entera, no sobre una
maqueta**: `BrandingProvider` escribe las variables en `<html>` en cuanto se
toca un color, así que la barra, los botones y esta misma pantalla cambian con
cada toque. Una maqueta chiquita miente sobre cómo se va a ver el mostrador.

Eso obliga al proveedor a exponer **dos** valores, `branding` (lo que se está
pintando) y `saved` (lo guardado). La pantalla compara el borrador contra
`saved`: contra el valor activo la comparación siempre daría «iguales» —porque
durante la previsualización el valor activo *es* el borrador— y el botón de
guardar no se habilitaría nunca.

`BrandingView` tiene tres secciones —Colores, Fondo y Letra— y el fondo se
elige de cinco tarjetas, no con un selector de color. La muestra de cada una
dibuja **el fondo con una tarjeta encima**, que es lo que de verdad se ve: un
cuadrito de color suelto no dice si el contenido se va a leer.

Al guardar, el proveedor recibe el valor con `commit(draft)` en lugar de volver
a pedirlo. Pedirlo otra vez costaba un **parpadeo de color en cada guardado**:
se limpiaba la previsualización antes de que llegara la respuesta, así que entre
una cosa y otra la aplicación entera se pintaba con el color viejo y saltaba al
nuevo al llegar. Se veía, y se notaba más cuanto más se guardaba.

La barra de guardar **solo existe si hay algo que guardar**. Va pegada abajo, y
una barra fija que se queda ahí para decir que no pasa nada solo ocupa sitio.

**La portada ya no marca nada como pendiente.** Tenía un `ready` que ponía en
gris lo que faltaba, y dejó de ser cierto de la peor manera: Cajas estaba
escrita y funcionando, la tarjeta seguía en gris y sin enlace, y la pantalla
existía sin forma de llegar a ella. «Datos de la tienda», además, enlazaba a
`/config`, es decir a sí misma. Una lista de secciones no necesita saber qué
está hecho: si una sección no está lista, no se pone en la lista.

**Los datos y la operación se guardan por separado.** Son dos decisiones
distintas —los datos los corrige quien los tiene mal, la operación la cambia
quien decide cómo se vende— y un solo botón obligaría a mandar las dos cosas
para tocar una.

**El formulario manda solo lo que cambió.** Enviarlo entero borraría con una
cadena vacía un dato que nadie tocó, y el dueño no tiene por qué saber que abrir
la pantalla y guardar le puede costar la razón social.

**Los interruptores guardan solos y el límite al salir del campo**, sin botón:
un interruptor con botón de guardar miente sobre lo que ya pasó. El límite lleva
su propio borrador para no mandar una petición cada vez que el campo pierde el
foco sin haber cambiado nada.

**Lo que ajusta Nicore se enseña, no se esconde**, con candado y con la cuenta de
ventas que hay detrás. Un «esto no se puede cambiar» sin decir cuánta historia
hay se lee como un capricho de la aplicación. Y lo que no está conectado
tampoco se ofrece: `cashSessionPerUser` se guarda y nadie lo lee, así que no
tiene interruptor.

**Las seis plantillas del punto de venta no tienen lógica.** `PosView` sigue
siendo el dueño del estado, del cobro y del fiado; arma un `PosLayoutProps` y la
plantilla solo dibuja. Sin ese corte habría seis copias de la lógica de cobrar y
el sexto arreglo se olvidaría — y no habría forma de hacer la vista previa, que
es el mismo contrato con datos de mentira. Ver
[pos-templates.md](./pos-templates.md).

**En Catálogos, cada fila dice cuánto se usa.** «34 variantes lo llevan · 649
líneas vendidas» no es adorno: es lo único que contesta la pregunta difícil de
esa pantalla, que es si retirar algo va a romper lo que ya hay. Y nada se borra
—se retira—, con el aviso arriba del todo para que no haya que descubrirlo al
buscar el botón de borrar.

**La tasa se teclea en porcentaje y se guarda en fracción.** `fromPercent` lo
traduce en `lib/config-catalog-labels.ts`. Pedirle al dueño que escriba `0.15`
invita al error de un cero de más, y en un impuesto ese error se paga.

**Al cambiar una tasa que ya se cobró, la pantalla lo dice antes de guardar**,
con el número de líneas detrás: cambiarla no las toca, y quien la sube tiene que
poder estar seguro de eso sin preguntarle a nadie.

**Lo que no está conectado no se ofrece.** Las formas de cobro no llevan chip de
«por defecto» porque `store_settings.default_payment_method_id` no lo lee nadie,
y `allowsChange` se enseña sin poder tocarse porque el vuelto ya lo decide el
tipo en el punto de venta. Ver `pos-be/docs/store-catalogs.md`.

**En Usuarios se da y se quita el acceso, no la cuenta.** Cada fila lleva el
uuid de la persona y el de su membresía, que es lo que se mueve. Al dueño no se
le ofrece quitarlo —quedaría la tienda sin nadie que pueda devolverlo— y el pie
de la pantalla dice qué se conserva, porque hay que poder estar seguro de eso
antes de tocar el botón.

### Devoluciones — `components/devoluciones/`

| Componente | Archivo | Rol |
|---|---|---|
| `ReturnsView` | `returns-view.tsx` | El armazón: las cuatro cifras, el rango, los filtros, la tabla y el detalle de la nota |
| `ReturnForm` | `return-form.tsx` | Buscar la venta, marcar las líneas y ver el reparto antes de guardar |

**Se busca por número de ticket, que es lo que el cliente trae en la mano.** El
campo acepta el número tal cual, el número suelto o un trozo, y Enter busca:
obligar a apuntar al botón con una persona esperando en el mostrador es una
fricción sin motivo. Si no existe, la pantalla lo dice con esas palabras en vez
de quedarse vacía.

**Cada línea trae su tope y el tope no es lo vendido.** Es lo vendido menos lo
ya devuelto en notas anteriores, y va escrito al lado del campo —"3 vendidas ·
1 devueltas antes"—. El botón "las 2" llena el tope de un toque, porque devolver
todo lo que queda de una línea es el caso corriente y teclear la cantidad exacta
es un error esperando ocurrir.

**El reparto se enseña antes de guardar, no después.** Tres renglones: cuánto
baja la deuda del cliente, cuánto se le entrega y —cuando la deuda cubre todo—
la frase "no sale plata de la caja". La cuenta la hace `splitRefund` en
`lib/return-labels.ts`, con la misma regla que el servidor, para que el vendedor
no descubra a dónde fue la plata leyendo el aviso de éxito. El servidor vuelve a
calcularla: la de la pantalla es para mirar, no para mandar.

**El método de pago solo aparece si hay algo que entregar.** Si la deuda absorbe
la devolución completa, pedirlo sería preguntar con qué se paga algo que no se
paga. Cuando aparece, el efectivo avisa de que sale de la gaveta —y sin turno
abierto el servidor lo niega— y los demás métodos avisan de que el conteo del
turno no cambia.

**El motivo es obligatorio y pide cuatro letras.** Una devolución sin motivo es
una pérdida que nadie puede explicar tres meses después.

En el historial las cuatro cifras son lo devuelto, lo que salió de la caja, lo
que bajó de deuda y lo que volvió al inventario, **del filtro y no de la
página**: la pregunta es cuánto se devolvió este mes, no cuánto hay en esta
pantalla. El rango usa `DateRangeField`, igual que el resto de la aplicación.

### Comisiones — `components/comisiones/`

| Componente | Archivo | Rol |
|---|---|---|
| `CommissionsView` | `commissions-view.tsx` | El armazón: los avisos, las cifras, el rango y las cuatro pestañas |
| `EntriesTab` | `entries-tab.tsx` | Las comisiones una por una, con trece filtros |
| `PlansTab` | `plans-tab.tsx` | Planes, reglas y a quién se le aplican |
| `RuleForm` | `rule-form.tsx` | Una regla, con el formulario que cambia según el tipo |
| `SettlementsTab` | `settlements-tab.tsx` | Los documentos de pago y deshacer una autorización |

**El primer aviso no es una cifra, es alguien esperando su dinero.** Mientras
haya ventas cobradas sin comisión calculada, el vendedor no ve plata que ya ganó.
Va sobre las pestañas, con su botón al lado y con esas palabras. El segundo es
quién vende sin plan: alguien sin plan no comisiona nada y nadie se entera hasta
que reclama.

**Cada comisión enseña qué porcentaje de su venta estaba cobrado.** Es la única
respuesta a la única pregunta que un vendedor hace de verdad —"vendí diez mil,
¿por qué me pagan la mitad?"—. Sin eso la respuesta es "así lo calculó el
sistema", que no es una respuesta.

**Cada regla dice si se suma o si compite**, en la tarjeta y en el formulario. Es
lo único de este módulo que nadie adivina: con "5 % en todo" y "8 % en
ferretería", una llave paga 8 % y no 13 %. La distinción vive en el `stacks` de
`RULE_TYPE`, en `lib/commission-labels.ts`, no repartida por los componentes.

**El formulario de la regla se elige por el tipo, primero.** Pedir porcentaje,
monto, meta, producto y categoría a la vez —y dejar cinco campos vacíos— es la
forma más rápida de que alguien ponga el 5 % en la casilla del monto fijo y pague
cinco córdobas por venta. Cuando falta algo, se dice **una** cosa, no una lista.

**Los ajustes en contra van en rojo y con su signo.** Un ajuste presentado como
un importe más, sin signo, es la clase de línea que alguien suma a mano y le sale
otra cifra que la del total. Los totales del filtro separan siempre lo ganado, los
ajustes y el neto.

**Pagar en efectivo avisa de que sale de la caja** antes de pagar, no después, y
dice por qué se registra el retiro: sin él, al cerrar caja falta esa plata y nadie
sabe por qué. Con transferencia el aviso cambia y dice que el conteo no se toca.

Una nota del recorrido: `collectedRatio` llega **ya en porcentaje** desde el
servidor. La pantalla lo multiplicaba otra vez por cien y una venta cobrada al
cuarenta se leía "4000 %". Lo encontró la revisión por navegador.

### Personal — `components/empleados/`

| Componente | Archivo | Rol |
|---|---|---|
| `StaffView` | `staff-view.tsx` | El armazón: lo que hay que hacer, las cifras y las cuatro pestañas |
| `DirectoryTab` | `directory-tab.tsx` | El directorio con catorce filtros y el reloj en cada fila |
| `StaffForm` | `staff-form.tsx` | Alta y edición de una persona |
| `AttendanceTab` | `attendance-tab.tsx` | Las jornadas y la corrección de las que quedaron abiertas |
| `LeavesTab` | `leaves-tab.tsx` | Los permisos y su recorrido |
| `OrgTab` | `org-tab.tsx` | Áreas, cargos y clases de permiso |
| `ProfileView` | `profile-view.tsx` | El expediente completo, en su propia ruta |
| `ScheduleForm` | `schedule-form.tsx` | El horario semanal, con el total a la vista |

**Lo primero que se ve es quién está adentro ahora**, no la nómina. Es la
pregunta con la que alguien abre esta pantalla un martes cualquiera; la nómina se
consulta una vez al mes.

**Los avisos son cosas que hay que hacer, no cifras.** Un permiso esperando
respuesta es alguien que no sabe si puede faltar el jueves; un contrato a treinta
días de vencer es una firma que hay que juntar; un turno abierto de ayer es un
fichaje que nadie cerró y que va a dar horas falsas. Los tres son botones que
llevan a su pestaña.

**Fichar se hace desde la lista.** El reloj es lo que más se usa del módulo, y
esconderlo en la ficha de cada persona convertiría un gesto en tres.

**Un turno abierto de un día anterior se pinta como error, no como dato.** Va en
rojo, se cuenta aparte y tiene el botón de cerrarlo en su propia fila: quien lo
nota es quien puede arreglarlo. La corrección pide motivo y avisa de que queda
escrito quién la hizo — un registro de horas sin huella no sirve para discutir un
pago.

**La ficha es una ruta y no un diálogo.** Se comparte por enlace, se abre desde
una notificación y aguanta el botón de atrás; un modal con doce bloques dentro no
hace ninguna de las tres cosas. Su orden es el de las preguntas que se hacen
sobre alguien, no el de las tablas: qué está haciendo ahora, cuánto cobra, qué
horario tiene, cómo ha venido, qué papeles le faltan, y al final el historial.

**Terminar a alguien avisa de que se le quita el acceso**, antes de confirmar:
alguien despedido con la cuenta abierta puede entrar al punto de venta y vender.
Y el alta aclara lo contrario —registrar a una persona **no** le da cuenta—
para que nadie espere que el vendedor nuevo ya pueda vender.

**En el horario, un día de descanso se marca; no se deja en blanco.** En blanco
es ambiguo, y de esa diferencia depende que faltar un domingo sea una ausencia o
no. La semana empieza en lunes, y el diálogo no deja guardar un día que quede en
cero horas.

**Los permisos pendientes ignoran el rango de arriba.** El aviso del encabezado
decía "2 permisos esperan respuesta", se entraba y aparecía uno: el otro era del
jueves siguiente, fuera de un rango que termina hoy. Un contador que no cuadra con
su propia lista es peor que no tenerlo.

Los formatos —antigüedad en años y meses, duraciones en horas y minutos, los
umbrales de vencimiento— viven en `lib/staff-labels.ts`, fuera de los componentes.

### Entregas — `components/entregas/`

| Componente | Archivo | Rol |
|---|---|---|
| `DeliveriesView` | `deliveries-view.tsx` | La pizarra, sus filtros y el resumen por repartidor |
| `DeliveryForm` | `delivery-form.tsx` | Alta y edición del despacho |
| `DeliveryDetailDialog` | `delivery-detail-dialog.tsx` | La ficha: artículos, línea de tiempo y qué sigue |
| `AdvanceDialog` | `advance-dialog.tsx` | Confirmar un paso que salió mal, con su motivo |
| `CollectDialog` | `collect-dialog.tsx` | El cobro contra entrega |
| `RescheduleDialog` | `reschedule-dialog.tsx` | Mover la fecha prometida |
| `CourierSelect` | `courier-select.tsx` | Elegir repartidor, con lo que ya lleva encima |

**Abre en "todo el trabajo"**: por preparar, listo, en la calle y fallido. Lo
entregado y lo cancelado ya no es trabajo, y dejarlo en la lista la llena de
ruido en una semana.

**El orden lo manda la hora prometida**, con lo atrasado arriba y lo sin fecha
al final. Es el orden en que se reparte el trabajo de la mañana; por número de
entrega no sirve para nada.

**Cada fila lleva su siguiente paso como botón.** Preparar, alistar, mandar y
entregar son cuatro toques sobre cuarenta entregas al día: meter un diálogo de
confirmación en medio sería meter ciento sesenta. Los pasos que salen mal
—fallar, cancelar, devolver— sí abren diálogo, porque exigen decir qué pasó, y
la pregunta se hace distinta según el paso: "el motivo" a secas se contesta con
"varios".

**Los botones de paso salen del servidor.** `nextStatuses` viaja con la ficha,
así que la pantalla nunca ofrece un botón que la mutación va a rechazar —y por
eso el retiro en tienda no enseña "marcar que salió"—.

**Los dieciséis filtros no están todos a la vista.** La barra de siempre son
cuatro cosas —buscar, el grupo de estados, la sucursal y el repartidor—; el
resto viven detrás de "Más filtros", que **cuenta los que están puestos**. Diez
filtros a la vista convierten una pizarra de trabajo en un formulario, y un
filtro puesto que no se ve hace que la lista parezca vacía.

**El desplegable de repartidor enseña cuántas lleva cada uno**, y esa cifra es
la razón de que el componente exista en vez de un `<select>` suelto: sin ella el
reparto se le carga siempre al mismo. Va también en la propia fila, porque sin
repartidor la entrega no puede salir y obligar a abrir la ficha para asignarlo
es un paso de más cuarenta veces.

**El teléfono es enlace `tel:` y hay atajo de WhatsApp**, porque es lo que se
hace de verdad antes de salir: avisar que va en camino. La dirección enlaza al
mapa —al punto con coordenadas, a la búsqueda por texto sin ellas—.

**La línea de tiempo enseña cuánto duró cada paso.** Es lo que dice dónde se
atasca el reparto: si siempre son cuatro horas entre "lista" y "salió", el
problema no está en la moto.

### Proveedores — `components/proveedores/`

| Componente | Archivo | Rol |
|---|---|---|
| `SuppliersView` | `suppliers-view.tsx` | El directorio, con sus filtros y el alta |
| `SupplierDetailView` | `supplier-detail-view.tsx` | La ficha entera y sus tres pestañas |
| `SupplierForm` | `supplier-form.tsx` | Alta y edición |
| `ContactDialog` | `contact-dialog.tsx` | Una persona de contacto |
| `AddressDialog` | `address-dialog.tsx` | Una dirección |
| `SuppliedProductDialog` | `supplied-product-dialog.tsx` | Vincular un producto o corregirle el precio |

**El directorio abre ordenado por lo vencido**, no por nombre. Un listado
alfabético es un fichero; lo que la tienda necesita al abrir la pantalla es
saber a quién hay que pagarle antes de que llame.

**Cada fila lleva el saldo y a quién llamar**, que son las dos cosas que se
buscan de un proveedor, y el teléfono es un enlace `tel:`: en el móvil, que es
donde se usa, marcar es la acción siguiente al hecho de mirarlo.

**El alta empieza por si es negocio o persona** y el formulario cambia con la
respuesta. No es adorno: pedirle razón social al señor que trae los huevos es
pedirle un dato que no tiene, y quien llena el formulario se queda parado. El
código no se pide —se genera del nombre— porque teniendo que inventarlo la
mitad de las altas acabaría en `PROV-1`, `PROV-2`.

**Los días de plazo van arriba y explicados en palabras** —"sus facturas
vencerán a 30 días"— porque es el campo que decide el vencimiento de todo lo
que se le compre, y en cero por descuido deja la pantalla de compras sin poder
ordenar lo que hay que pagar.

**La ficha abre en el estado de cuenta** y no en la lista de productos: se
consulta casi siempre con una discusión de plata delante. El promedio de días
que se tarda en pagarle va contra el plazo que dio, porque es la comparación que
él hace de su lado antes de subir o bajar el crédito.

**"Qué surte" enseña su precio junto al costo promedio nuestro** y la existencia
actual: las tres cosas que se miran a la vez para decidir si conviene reponer
con él. La columna "otros" dice cuántos proveedores más traen lo mismo —saber
que hay con quién comparar es la mitad de poder negociar—.

**"Ver sus compras" enlaza a `/compras?proveedor=<uuid>`**, y ese filtro vive en
la URL, no en el estado de `PurchasesView`: un filtro que solo existe en memoria
convertiría el enlace en "ver todas las compras". Compras avisa de que está
filtrado y deja quitarlo.

### Reportes — `components/reportes/`

**Escrito.** Ocho pestañas sobre las ocho consultas del backend
(`pos-be/docs/dashboards.md`).

| Componente | Consulta | Rol |
|---|---|---|
| `ReportsView` | — | Orquesta: filtros, barra de pestañas y panel |
| `ReportFilters` | — | Período y sucursal. Afectan a todas las pestañas |
| `ReportState` | — | Los tres estados de una sección: cargando, con fallo y con datos |
| `SummaryTab` | `storeReportSummary` | Seis cifras, la serie diaria y el desglose |
| `SalesTab` | `storeSalesBreakdown` | Formas de pago, personas, sucursales, horas punta |
| `ProductsTab` | `storeProductPerformance` | Los tres rankings y las categorías |
| `InventoryTab` | `storeInventoryReport` | Valor, reposición y lo que no rota |
| `CreditTab` | `storeCreditReport` | Saldo, antigüedad y deudores |
| `CashTab` | `storeCashReport` | Turnos y diferencias |
| `ExpensesTab` | `storeExpensesReport` | Gastos y compras |
| `TrendTab` | `storeSalesTrend` | Doce meses |

**Cada pestaña pide su consulta cuando se abre**, y no antes. Son ocho
agregaciones: lanzarlas todas de golpe haría que los cuatro números que se miran
primero esperaran por el arqueo de todos los turnos y por la lista de deudores.
Es la misma partición que tiene el backend.

Una pestaña ya visitada **se queda montada y oculta** (`hidden`), así que volver
a ella enseña lo que ya se trajo en vez de recargarlo. El gancho `useReport`
—`hooks/useReport.ts`— cierra el círculo: no vuelve a pedir nada si la clave de
la petición no cambió.

Tres decisiones que vienen del backend y que las pestañas respetan:

- `SummaryTab` muestra **vendido y cobrado por separado**, nunca uno solo. Un
  día puede cerrar con C$5.000 vendidos y C$3.000 en caja porque C$2.000 se
  fiaron; con un número el dueño cree que le falta plata.
- Cuando `profit.linesWithoutCost` es mayor que cero, sale un aviso ámbar
  diciendo que **la utilidad está más alta de lo que es**. Callarlo la
  convertiría en mentira.
- `CashTab` no enseña **ningún total de efectivo**, solo diferencias: los
  billetes con que abre un turno son los que dejó el anterior.

`InventoryTab` y `TrendTab` no reciben el rango de fechas de la cabecera, y lo
dicen en pantalla: las existencias son la foto de hoy —no hay histórico de
saldos— y la evolución son siempre los últimos doce meses.

Las etiquetas —tramos de antigüedad, tipos de pago, días de la semana, formatos
de fecha y de cantidad— viven en `lib/report-labels.ts`, fuera de los
componentes, por lo mismo que `audit-labels.ts`.
- **`components/config/`** — `StoreForm`, `BranchList`, `UserList`,
  `SellerForm`, `SettingsForm`.
- **`components/auth/`** — `LoginForm`, `SuspensionNotice`. No hay
  `RegisterForm`: las tiendas las da de alta el superadministrador desde el
  console, porque la venta es presencial y lleva plan y precio pactado.

`CreditAccountCard` muestra la deuda **de toda la tienda**, no solo de la
sucursal actual: es el punto del modelo de fiado del backend, y verla por
sucursal permitiría multiplicar el límite fiando en cada local.

### Contabilidad — `components/contabilidad/`

Nueve secciones en **tres grupos**: «Cómo va el negocio» (Resumen, Resultados,
Balance general), «Los libros» (Diario, Mayor, Comprobación) y «Ajustes» (Plan
de cuentas, Bancos, Períodos). Nueve fichas iguales en una fila con
`overflow-x-auto` no daban jerarquía y además cortaban las últimas contra el
borde sin que se notara que había más; agrupadas y envueltas, la barra contesta
sola a qué vino cada quien. Cada ficha lleva en `title` y en `aria-label` qué
contesta su sección.

Tres arreglos que salieron de mirar la pantalla, no el código:

**Las fechas iban un día atrás.** `formatDate` y `formatShortDate` hacían
`new Date(iso)` sobre una **fecha de calendario** que la API manda como
medianoche UTC, y la formateaban en la zona del navegador: en Nicaragua (UTC−6)
todo el módulo mostraba el día anterior, y la misma pantalla llegaba a decir
«1 ago – 22 ago» arriba y «del 31 jul al 21 ago» abajo. Ahora se formatean con
`timeZone: "UTC"`. `formatDateTime` **no** cambió: un instante sí va en la zona
de quien mira.

**El desglose de la utilidad no se podía sumar.** Enseñaba el importe de cada
línea con un color, no su aporte con un signo, así que cuando el costo del
período salía negativo —los ajustes de inventario entraron por más de lo que
salió vendido— el lector restaba lo que en realidad se sumaba y no llegaba al
total. Ahora cada fila muestra `+` o `−` y la columna se suma a ojo; si queda
un resto, se presenta como «Otros ingresos» en vez de callarlo.

**Un margen del 147 % parecía un error.** No lo es —pasa cuando un ajuste grande
cae dentro del rango— pero impreso a secas nadie lo sabe. El estado de
resultados ahora lo explica y dice dónde mirar: Libro diario, filtrando por
Inventario.

Y los ocho diarios se eligen por su nombre —Ventas, Compras, Gastos, Caja y
bancos…— y no por su sigla. `VEN`, `CIE` y `NOM` solo los entiende quien ya se
los sabe; el nombre estaba puesto, pero escondido en un `title` que no se ve al
tocar.

### Personal — `components/empleados/`

**Un permiso pendiente es una tarea, no un renglón de informe**, y la pantalla
lo trataba como lo segundo: fila de tabla con tres botones apretados al final
—«Autorizar» oscuro, de un clic, sin preguntar nada—. Conceder cuatro días
pagados era más fácil que rechazarlos, porque rechazar sí abría un diálogo (el
servidor exige motivo). La asimetría empujaba al «sí».

Ahora los que esperan respuesta salen arriba **como tarjetas de decisión**, con
lo que hace falta para decidir delante: cuántos días, si se pagan, el motivo, y
**quién más falta esos mismos días**. Autorizar abre una confirmación que dice
qué se está concediendo y repite el aviso de solape. En la tabla de abajo —que
es el historial— solo queda «Cancelar», que es la acción administrativa. Y los
pendientes se sacan de la tabla para que no salgan dos veces.

**Las fechas iban un día atrás**, otra vez: un permiso del 9 al 10 se
presentaba como «8 sept — 9 sept». Ahora las fechas del módulo salen de
`lib/fechas.ts`, que **distingue un día de un instante**: si el valor es
exactamente medianoche UTC es una fecha de calendario y se formatea en UTC; si
no, es un momento y va en la hora de quien mira. Así ninguna pantalla tiene que
acordarse de cuál es cuál.

Quedan **diez módulos con el mismo fallo** —entregas, gastos, compras,
comisiones, clientes, inventario, caja, catálogo, tipos de cambio y el punto de
venta— cada uno con su propia copia del formateador. La corrección es
reexportar desde `lib/fechas.ts`, igual que hace `staff-labels.ts`.

### Auditoría — `components/auditoria/`

**Los filtros ocupaban más que los datos.** Seis desplegables etiquetados en
una rejilla de 2×3 más la búsqueda: unos 260 px de alto antes de la primera
fila, en una pantalla que muchas veces trae cinco registros. Ahora siguen el
patrón que ya usa el resto de la aplicación —una línea de búsqueda, «Más
filtros» plegado con un contador de cuántos hay puestos, y las acciones como
fichas, que es por lo que de verdad se filtra—. De 260 px a unos 110, sin
perder un solo filtro.

**«Sobre qué» enseñaba el nombre de la tabla.** `store_settings`,
`users_tenants`. Eso es una pista de depuración: al dueño no le dice nada y a
quien sabe tampoco le aporta. `AUDIT_ENTITY_LABEL` nombra los trece tipos que
el código llega a escribir —no solo los que la tienda ha producido hoy, porque
el registro se lee tiempo después—. Lo que no esté en la lista cae a su nombre
crudo, que es feo pero honesto.

**El detalle dejó de ser un diálogo.** Ahora es `/auditoria/[uuid]`, una página
con su propia dirección: un registro de auditoría se mira para enseñárselo a
alguien, y con dirección propia se puede abrir aparte, marcar y pegar en un
mensaje. Un modal no se enlaza y desaparece al recargar.

Y sobre todo, la página tiene sitio para el contexto, que es la mitad del
valor: **qué más se escribió en la misma petición** y **qué le ha pasado antes
al mismo objeto**, las dos navegables. Los campos que cambiaron se nombran en
castellano (`AUDIT_FIELD_LABEL`) y se apilan con el valor anterior tachado —en
dos columnas no se pueden comparar dos textos largos sin saltar la vista—.

Dos cosas que solo se vieron mirando la consola: el nombre del campo viene en
**camelCase** (`commissionEnabled`), no en snake_case, así que la etiqueta se
busca normalizando; y la lista de cambios anidaba un `<li>` dentro de otro, que
es HTML inválido y daba un error de hidratación.
