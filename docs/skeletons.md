# Skeletons

Pantallas de carga con la forma real de lo que va a llegar, generadas con
[Boneyard](https://boneyard.vercel.app) (`boneyard-js`).

> **Estado: montado en el panel del console.** Tres skeletons —
> `console-overview`, `console-trials` y `console-growth`— capturados en cuatro
> breakpoints y verificados contra el panel real. El store todavía no usa
> ninguno.

## Por qué generados y no escritos a mano

Un skeleton escrito a mano es un segundo maquetado que hay que mantener en
paralelo al primero. Nadie lo actualiza cuando se mueve una tarjeta, y a los dos
meses la pantalla de carga no se parece a la pantalla. Peor: si las medidas no
coinciden, el contenido salta al llegar.

Boneyard mide **la interfaz de verdad** con un navegador headless y guarda las
posiciones en JSON. El skeleton no se dibuja: se copia.

## Cómo funciona

```
yarn bones                    ← CLI con Chromium headless
   │
   ├─ visita /bones en el dev server
   ├─ pone window.__BONEYARD_BUILD = true  → cada <Skeleton> pinta su fixture
   ├─ mide cada bone a 375, 768, 1280 y 1536 px
   └─ escribe bones/*.bones.json + bones/registry.ts

en producción
   └─ <Skeleton name="console-overview" loading> resuelve sus bones por nombre
```

El runtime son ~7,5 KB. No mide nada en el navegador del usuario: lee el JSON y
posiciona. Por eso no hay salto de maquetación al llegar los datos.

## Los archivos

| Archivo | Qué es |
|---|---|
| `boneyard.config.json` | Breakpoints, carpeta de salida, animación y color |
| `bones/*.bones.json` | Las medidas. **Generadas — no se editan a mano** |
| `bones/registry.ts` | Generado. Registra las bones y aplica la config |
| `components/dashboard/fixtures.tsx` | Los datos de mentira que se miden |
| `components/dashboard/bone-scenes.tsx` | Lo que la ruta de captura monta |
| `app/(console)/bones/page.tsx` | La ruta de captura. Dev-only |

`bones/` **se versiona**: en producción no se corre el CLI, así que el JSON
tiene que estar en el repositorio como cualquier otro artefacto de build.

## Uso

```tsx
<Skeleton
  name="console-overview"
  loading={loading && !data}
  fixture={<DashboardFixture />}
  select="viewport"
  fallback={<Loader label="Cargando el panel…" />}
  transition
>
  {data ? <DashboardContent overview={data.consoleOverview} /> : <DashboardFixture />}
</Skeleton>
```

Cuatro decisiones ahí, y ninguna es adorno:

**`select="viewport"`.** El console es un app-shell: la barra lateral se come
256 px, así que el contenedor es más angosto que la ventana. El CLI indexa las
capturas por ancho de ventana, y el valor por defecto (`container`) elegiría el
tramo equivocado — a 1280 px de ventana el contenedor mide 918 y se serviría el
skeleton de 768.

**El fixture también va de hijo mientras carga.** El `<Skeleton>` no fija altura
propia: la toma del contenido, que oculta con `visibility: hidden`. Con `null`
de hijo el contenedor colapsa a cero, el overlay de bones es `absolute inset-0`
y no se ve **nada** — el síntoma es un panel en blanco con 71 elementos en el
DOM. Poniendo el fixture, el contenedor mide lo que va a medir de verdad.

**`fallback`.** Si las bones no están —repositorio recién clonado, `bones/`
borrado— cae al spinner de siempre en vez de dejar el hueco vacío.

**Un skeleton por consulta.** El panel hace tres consultas independientes
(`consoleOverview`, `consoleTrialsEnding`, `consoleGrowth`) y tiene tres
skeletons. Con uno solo, la portada esperaría a la serie de doce meses, que es
la más lenta, para mostrar los cuatro números que son lo primero que se mira.

## Los fixtures miden, no ilustran

El fixture es lo que el CLI mide, así que **sus datos determinan la geometría**.

- Las cifras van con la magnitud real: un `1` donde va a haber `C$ 128,400`
  dibuja una barrita corta y el salto se nota.
- Las listas van con el número de filas que se espera, no con una.
- Los nombres van de largo variado; todos iguales delatan que es de mentira.

Los fixtures viven en `components/dashboard/fixtures.tsx` y **pintan los mismos
componentes que la pantalla real** (`DashboardContent`, `GrowthChart`,
`TrialsList`), con datos distintos. Un fixture con su propio maquetado se
desincroniza en cuanto alguien mueve una tarjeta, y entonces el skeleton miente
sin que nadie se entere.

Por eso las vistas están partidas en dos: el componente puro que pinta, y el que
consulta. El fixture usa el primero.

## La ruta de captura, y por qué existe

`/dashboard` está detrás del proxy: sin sesión responde 307 a `/login`. El
navegador del CLI no lleva cookie, así que nunca llegaría a montar los
`<Skeleton>`.

La salida **no** es abrirle un hueco al guard —es la única frontera del borde—
sino darle una ruta propia: `app/(console)/bones/page.tsx`, fuera de la lista
`PROTECTED` del `proxy.ts`. Va dentro del grupo `(console)` a propósito, para
heredar la barra lateral y la cabecera: capturada fuera del shell, cada bone
saldría tan ancha como la ventana.

Devuelve 404 en producción. Es andamiaje, y una pantalla de datos inventados
servida a un cliente parece un fallo del sistema.

### Dos trampas que costó encontrar

**Nada de componentes que consulten dentro de un fixture.** El fixture se monta
de verdad en el navegador del CLI. Un `useQuery` ahí sale sin token, el backend
responde `UNAUTHENTICATED`, el error link de Apollo llama a `endSession()` y la
captura termina en `/login` sin medir nada. Es exactamente por esto que
`TrialsBlock` se partió en `TrialsList` (puro) + el bloque que consulta.

**Los `<Link>` a rutas protegidas hacen prefetch.** Next pide la ruta, el proxy
responde 307 y el router lo sigue: otra vez `/login`. Por eso `StatCard`,
`Section` y `TrialsList` aceptan `prefetch`, y los fixtures lo pasan en `false`.
Es la única razón de que esa prop exista; en producción nadie la toca.

## Regenerar

Cuando cambie el maquetado del panel, las bones quedan viejas y hay que
recapturar:

```bash
yarn dev:console                                    # el CLI necesita el server vivo
yarn workspace console bones                        # captura
yarn workspace console bones -- --watch             # o recaptura en cada HMR
```

El CLI auto-detecta el puerto y **acierta poco**: con el backend en :3000 y el
store en :3001, se va al primero que encuentra. Si hace falta, la URL explícita:

```bash
npx boneyard-js build http://localhost:3002/bones --no-scan --force
```

`--no-scan` evita que recorra el resto de las rutas —todas protegidas, todas
vacías— y `--force` salta la caché incremental.

Al terminar, revisá el panel con la red lenta. Si el skeleton no se parece a lo
que llega, el que está mal es el fixture.

## Color y tema

`boneyard.config.json` pasa `"color": "var(--borde)"` y
`"shimmerColor": "var(--superficie-2)"`: **tokens de marca, no hexadecimales**.

Es lo que hace que el skeleton siga el modo oscuro. El `darkColor` que trae
Boneyard se activa con una clase `.dark` en un ancestro, y aquí el tema va por
`prefers-color-scheme` (ver [`brand.md`](./brand.md)), así que nunca se
aplicaría. Con las variables, el cambio de tema ocurre solo.

## Lo que falta afinar

Verificado contra el panel real, y honesto sobre lo que no quedó fino:

- **La lista de pruebas sale como bloques por fila.** El CLI captura cada
  enlace como una bone atómica, así que las cuatro filas quedan pegadas y se
  leen como una mancha. Quitar `li` de `leafTags` con `snapshotConfig` no lo
  cambia —el átomo es el `<a>`, no el `<li>`— y `boneClass` con un `scale`
  tampoco, porque las bones se posicionan con estilos inline. Lo que
  probablemente funcione es capturar la fila sin envolverla en un enlace y
  mover el `<Link>` fuera de la parte medida.
- **Las barras del gráfico de evolución no se capturan.** Son divs de altura
  calculada y el CLI no les saca bone. Queda el hueco del gráfico vacío.
- **Las tarjetas del overview salen sin su marco.** `captureRoundedBorders`
  está activo por defecto, pero el borde de `Card` no genera bone de
  contenedor, así que el contenido flota sin la caja.
- **No sirve para tablas.** Se intentó en el listado de `/tiendas` y se
  descartó: el CLI captura cada celda como un bloque del ancho de su columna,
  así que las 49 bones salen contiguas y la tabla se ve como una mancha gris
  —peor que un spinner—. Se probó poner el texto en línea en vez de en
  elementos `block`, por si medía la caja y no el texto, y no cambió nada. Ese
  listado usa `Loader`.

  La regla que sale de esto: **Boneyard rinde donde el maquetado deja aire
  entre bloques** —tarjetas, encabezados, párrafos— y falla donde el contenido
  llena su contenedor —tablas y listas densas—.

Ninguna rompe nada: son diferencias de fidelidad entre el skeleton y la
pantalla. Están en orden de cuánto se notan.

## Coste

`boneyard-js` trae **Playwright como dependencia directa** (~200 MB con
Chromium). Solo lo usa el CLI; el runtime que llega al navegador son los 7,5 KB
del componente más el JSON de las bones.

Hoy el registry son ~30 KB de JSON y viaja en todas las páginas del console,
porque se importa una vez en `console-shell.tsx`. Cuando haya skeletons en
muchas pantallas eso deja de ser gratis, y la salida es `initialBones`: cada
componente importa su propio `.bones.json` y Next lo parte por ruta.

## Llevarlo al store

El punto de venta y el catálogo son los candidatos obvios. Lo que hay que
replicar:

1. Instalar `boneyard-js` en `apps/store` y copiar `boneyard.config.json`.
2. Una ruta `app/(store)/bones/page.tsx` fuera de `PROTECTED`, dentro del grupo
   para heredar el shell.
3. Partir cada vista en componente puro + componente que consulta.
4. Fixtures con datos de magnitud realista.
5. `import "@/bones/registry"` una vez, en el shell.

La lista de productos es el mejor primer caso: filas uniformes, muchas, y una
espera que se nota.
