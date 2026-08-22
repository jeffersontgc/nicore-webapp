# 🎨 Marca y sistema de diseño

Identidad visual de **Nicore** y los tokens con los que se construye la interfaz.

> **Estado: tokens aplicados, logo a medias.** La paleta, la tipografía y los criterios están
> cerrados y `globals.css` está escrito en las dos apps. El logo existe como componente inline en
> el console (`components/layout/logo.tsx`); faltan los SVG exportados, el favicon y los
> componentes base del store.

## 1. Qué es Nicore, para efectos de la marca

Un **punto de venta con inventario** para seis giros que venden mercadería: ferretería, farmacia,
ropa, calzado, restaurante y distribuidora. No es un ERP genérico.

Tres hechos del producto que condicionan el diseño más que cualquier preferencia estética:

| Hecho | Consecuencia de diseño |
|---|---|
| Se vende y se cobra en persona | La marca la ve primero un dueño en su mostrador, no en una landing |
| El cliente es la pulpería, no la cadena | "Corporativo" aquí es *software serio que justifica la mensualidad*, no imitar a una multinacional |
| Fiado y arqueo de caja son el corazón | Son la ventaja real frente al software importado y deben notarse en la interfaz |

**Tagline:** *El núcleo de tu negocio.*

## 2. El logo

Una **N** de dos barras y una diagonal, con el núcleo como círculo pleno en el cruce. El concepto es
el nombre: `Ni` de Nicaragua, `core` de núcleo.

Terminales redondeados y núcleo grande — es la ejecución que mejor funciona como icono de aplicación
y la que aguanta que el producto crezca más allá del POS.

### Fuente SVG

```svg
<!-- Isotipo · fondo claro -->
<svg width="48" height="48" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 11h6v26h-6z M32 11h6v26h-6z M16 11h5l17 25v1h-6L16 15z"
        fill="#14162E" stroke="#14162E" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="24" cy="24" r="7" fill="#FFFFFF"/>
  <circle cx="24" cy="24" r="4.5" fill="#4A3AFF"/>
</svg>
```

Sobre fondo oscuro, la **N** va en `#ECEEFA` y el círculo interior del núcleo en `#14162E`.
En monocromo, el núcleo se resuelve con el color del fondo — nunca desaparece, porque es lo que
distingue la marca de una N cualquiera.

### Versiones a exportar

| Versión | Uso | Archivo |
|---|---|---|
| Horizontal | Cabeceras, documentos, facturas | `public/brand/nicore-horizontal.svg` |
| Isotipo | Barra lateral colapsada, avatar | `public/brand/nicore-iso.svg` |
| Wordmark | Cuando el isotipo ya está presente | `public/brand/nicore-wordmark.svg` |
| Monocromo | Impresión térmica, sellos | `public/brand/nicore-mono.svg` |
| Favicon | Pestaña | `app/icon.svg` |
| App icon | PWA, escritorio | `app/apple-icon.png` |

En el favicon el fondo va en violeta pleno y la N en blanco: es lo que hace que se encuentre entre
veinte pestañas abiertas.

## 3. Paleta

### Marca

| Token | Hex | Uso |
|---|---|---|
| Índigo | `#14162E` | Barra lateral, cabeceras, superficies oscuras |
| Violeta | `#4A3AFF` | Acción principal, foco, elemento activo |
| Violeta hondo | `#3527C4` | Estado `hover` y `pressed` del violeta |
| Violeta suave | `#ECEBFF` | Fondo de chips, avisos y filas seleccionadas |

**El violeta es el valor por defecto, no una constante.** Desde
`/config/personalizacion` una tienda elige su propio color y toda la familia lo
sigue: en `globals.css`, `--violeta` deriva de `--primary`, y `hondo`, `suave` y
`texto` salen de ahí con `color-mix`. Los 660 usos de `violeta` que ya tenía la
aplicación se personalizan sin tocar una clase.

Escribir un color nuevo **en la familia `violeta`** es lo correcto; inventar un
token paralelo para lo personalizable no lo es — se probó y no pintó casi nada,
porque los componentes seguían usando `violeta`.

**El índigo también se tiñe**, y esto se corrigió después de verlo: dejarlo
fijo hacía que personalizar «no cambiara prácticamente nada», porque la barra
lateral es *la* superficie grande de la aplicación y no se movía. Cambiar cuatro
acentos no se lee como un cambio de marca.

Se tiñe **fijando la luminosidad**, no mezclando con negro:

```css
--indigo: oklch(from var(--primary) 0.235 calc(c * 0.55) h);
```

Mezclar con negro no sirve acá porque el resultado depende de lo claro que sea
el color de partida: un amarillo daría una barra lateral legible y un azul una
casi negra. Fijando la luminosidad, **cualquier** tono cae en una barra oscura y
cómoda con su matiz reconocible — medido con los tres extremos, ninguno pasa de
0.06 de luminancia. El croma se recorta a la mitad porque una barra lateral a
saturación plena compite con el contenido, que es lo que hay que leer.

Va dentro de `@supports (color: oklch(from red l c h))` con el índigo de siempre
como respaldo: la sintaxis de color relativo es reciente y un navegador que no
la entienda tiene que ver la aplicación bien igual, solo que sin teñir.

Los tonos derivados se calculan en CSS y no en JavaScript **porque el modo
oscuro los quiere distintos**: el mismo color necesita un fondo suave más
profundo y un texto de acento levantado sobre fondo oscuro. `color-mix` ya sabe
en qué tema está.

#### El fondo: cinco, no un color libre

`--fondo`, `--superficie`, `--superficie-2` y `--borde` no se escriben a mano:
salen del fondo elegido, que es uno de cinco. Los colores de marca pintan
acentos y un acento feo es un botón feo; el fondo arrastra los textos y los
bordes, y a media luz deja la aplicación sin contraste en ningún lado.

Se aplica con `data-tema` en `<html>`, y el bloque oscuro **está escrito dos
veces a propósito**: bajo `prefers-color-scheme` para quien deja «según el
dispositivo» —y para el primer fotograma—, y bajo `[data-tema]` para quien lo
eligió a mano. Sin la segunda, elegir «oscuro» en un equipo claro no haría
nada; sin la primera, quien sigue al aparato vería un destello blanco. CSS no
deja compartir un bloque entre un `@media` y un selector.

El tema se recuerda en `localStorage` y lo aplica un script en línea en
`app/layout.tsx` **antes del primer píxel**. Sin eso, cada carga de una tienda
oscura empieza en blanco: la apariencia se pide al servidor y hasta que llega
manda el CSS. Por eso el `<html>` lleva `suppressHydrationWarning` — el
servidor lo manda sin `data-tema` y el cliente lo encuentra con él, que es
exactamente la diferencia que se busca.

#### La cabecera es armazón, no contenido

La barra lateral y la cabecera son **la misma pieza** y van del mismo color.
Estaban separadas —la barra oscura, la cabecera blanca— y con la
personalización eso se leía como un trabajo a medias: la barra tomaba el color
de la tienda y la cabecera de al lado seguía en blanco.

Lo que va encima usa `--sobre-armazon`, `--armazon-tenue`, `--armazon-2` y
`--borde-armazon`, que **no siguen al tema**: el armazón es oscuro con los
cinco fondos, así que su tinta es clara siempre.

#### El rojo choca con los errores

El rojo significa «algo falló», acá y en todas partes. Una tienda con la marca
en rojo tiene la barra lateral, los acentos y los avisos de error del mismo
color, y entonces el aviso de que una venta no se guardó **deja de saltar a la
vista**. Con la aplicación entera teñida, además, se lee como una alarma
permanente.

No se prohíbe —es la marca del negocio— pero:

- **No hay un rojo en la paleta sugerida.** Había un carmesí `#BE123C` y estaba
  mal puesto: queda a 15° del rojo de error, y la paleta se ofrece como
  «cualquiera es una elección segura». Quedan ocho.
- **Escribirlo avisa**, con `looksLikeError()` en `lib/branding.ts`.

El umbral son **15° de matiz**, y sale de una medida, no del ojo: separa un
carmesí (15°) de un naranja quemado (17°), que sí es un color de marca legítimo.

El verde de «al día» y el ámbar de los avisos también pueden quedar cerca de una
marca verde o naranja, y ahí **no** se avisa: esos estados vienen con su texto al
lado —«Al día», «Vencido»—, así que perder el color molesta pero no esconde
nada. Un error que no se ve, sí.

#### El color del texto de encima no se elige

`--on-primary` y `--on-button` se **calculan** por luminancia WCAG: blanco o
`#1B1E33`, el que más contraste dé. Dejarlo configurar es dejar construir una
tienda ilegible, y quien la construye no se entera hasta que un cliente no puede
leer su total. Por debajo de 4.5:1 se avisa, pero no se bloquea: la marca es del
negocio.

### Neutros

| Token | Claro | Oscuro |
|---|---|---|
| Fondo | `#F7F8FC` | `#0E0F1C` |
| Superficie | `#FFFFFF` | `#17192E` |
| Superficie 2 | `#F2F3FA` | `#1E2139` |
| Borde | `#E4E7F0` | `#2A2E4A` |
| Texto | `#1B1E33` | `#E8EAF6` |
| Texto tenue | `#5C6377` | `#9AA0C4` |

Los neutros llevan un sesgo azulado deliberado. Un gris puro junto a un violeta saturado se ve
sucio; con el sesgo, la interfaz se lee como un conjunto.

### Estado

Estos colores **son información, no decoración**. Verde significa "cuadró", ámbar "revisá esto" y
rojo "esto está mal". Usarlos para adornar un encabezado destruye esa lectura.

| Token | Claro | Oscuro | Significado |
|---|---|---|---|
| Éxito | `#16A34A` | `#4ADE80` | La caja cuadró, la venta se registró |
| Aviso | `#D97706` | `#FBBF24` | Stock bajo, cargo por vencer, crédito casi agotado |
| Error | `#DC2626` | `#F87171` | Diferencia en caja, límite excedido, fallo |
| Info | `#0284C7` | `#38BDF8` | Neutro informativo |

### La regla que sostiene la paleta

**El color de marca vive fuera de la zona semántica.** El violeta no se parece a verde, ámbar ni
rojo, así que un botón principal nunca se confunde con un estado. Si la marca fuera verde, el cajero
dejaría de leer el verde como "cuadró" — y ese es el dato que más le importa al dueño.

### Contraste

Verificado contra WCAG AA. Las combinaciones que se usan a diario:

| Combinación | Ratio | |
|---|---:|---|
| Texto `#1B1E33` sobre superficie `#FFFFFF` | 16.4:1 | ✅ |
| Blanco sobre violeta `#4A3AFF` | 6.3:1 | ✅ |
| Blanco sobre violeta hondo `#3527C4` | 9.4:1 | ✅ |
| Tenue `#5C6377` sobre fondo `#F7F8FC` | 5.6:1 | ✅ |
| Tenue `#9AA0C4` sobre fondo oscuro `#0E0F1C` | 7.5:1 | ✅ |

El texto tenue en claro se oscureció de `#666E85` a `#5C6377`. El primero pasa (4.79:1), pero por
un margen de tres décimas sobre el mínimo de 4.5; el segundo llega a 5.64:1 y aguanta mejor las
pantallas baratas y con brillo mal calibrado que hay en un mostrador.

En modo oscuro, el violeta `#4A3AFF` **no se usa para texto** — no contrasta lo suficiente sobre
fondo índigo. Para enlaces y acentos de texto en oscuro va `#9C93FF` (7.3:1). Como fondo de botón sí
se mantiene, porque el texto encima es blanco.

## 4. Tipografía

**Geist** para la interfaz, **Geist Mono** para las cifras.

Geist se diseñó para interfaces de producto y eso resuelve los cuatro criterios que importan en un
punto de venta:

- **Cifras tabulares.** Los dígitos ocupan el mismo ancho, así los totales de una columna se alinean
  y el arqueo se puede leer de un vistazo.
- **Cero contra o, uno contra ele.** Un SKU mal leído es un producto mal vendido.
- **Densidad a 13 px.** Las aperturas son amplias y no se cierran en el ticket, que muestra veinte
  líneas.
- **Monoespaciada hermana.** El ticket y el cierre de caja van en Geist Mono sin parecer de otra
  marca.

Su punto flojo, dicho de frente: **como wordmark es correcta, no memorable.** Si en algún momento la
marca necesita más carácter, la salida es meter una segunda familia solo para el logo y los
titulares — no cambiar la de interfaz, que está bien elegida.

### Las otras cinco

Geist es la de Nicore y la que trae toda tienda sin personalizar. Desde
`/config/personalizacion` se puede cambiar por **Inter, IBM Plex Sans, Source
Sans, Nunito Sans o Rubik**, y ninguna entró por gusto: las cinco cumplen los
mismos cuatro criterios de arriba. Una decorativa no entra — la marca de la
tienda no puede costar una venta.

Se cargan con `next/font/google`, que **las descarga en tiempo de compilación y
las sirve desde el propio dominio**: cero petición a un CDN externo, cero salto
de maquetación, subconjunto latino hecho. Por eso **no hacen falta archivos en
`public/fonts`**; `next/font/local` sí los admitiría, y es la salida el día que
haga falta una fuente comprada o la de un cliente.

Solo Geist lleva `preload`. Precargar las seis haría que toda tienda pagara la
descarga de cinco fuentes que no usa, en cada carga.

### Escala

| Elemento | Tamaño | Peso | Interletraje |
|---|---:|---:|---:|
| H1 | 32 px | 700 | −0.028em |
| H2 | 24 px | 700 | −0.025em |
| H3 | 18 px | 600 | −0.012em |
| Cuerpo | 15 px | 400 | 0 |
| Cuerpo medio | 15 px | 500 | 0 |
| Pequeño | 13 px | 400 | 0 |
| Etiqueta | 12 px | 650 | 0.1em, mayúsculas |
| Cifra grande | 28 px | 700 | −0.02em, tabular |
| Cifra en tabla | 15 px | 600 | −0.01em, tabular |

El interletraje negativo en titulares no es un gesto: Geist es amplia por defecto y sin apretarla
los encabezados se ven flojos.

### Regla de las cifras

Todo lo que sea dinero, cantidad o fecha lleva `font-variant-numeric: tabular-nums`. Sin eso los
dígitos cambian de ancho entre filas y una columna de totales se vuelve ilegible.

La clase está en `globals.css` y aplica solo la variante numérica, no la familia:

```css
.cifra {
  font-variant-numeric: tabular-nums;
}
```

Se dejó fuera `font-family: var(--font-mono)` porque una cifra dentro de una frase o de una
etiqueta se ve pegada de otra fuente. Donde el bloque entero es numérico —el ticket, el cierre de
caja— se aplica `font-mono` además de `.cifra`.

### Carga

Ya está resuelto en `app/layout.tsx` por el scaffold. `next/font` descarga las fuentes en tiempo de
build y las sirve desde el propio dominio: no hay petición a un CDN externo ni salto de maquetación.

```tsx
import { Geist, Geist_Mono } from "next/font/google";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
```

Geist es una fuente variable, por eso **no lleva `weight`**. Si se declara un array de pesos,
`next/font` carga instancias estáticas y se pierde la ventaja.

## 5. Iconos

**Lucide**, vía `lucide-react`. Una sola librería, sin mezclar.

| Contexto | Tamaño | Trazo |
|---|---:|---:|
| Navegación lateral | 20 px | 2 |
| Dentro de botones | 16 px | 2 |
| Tablas y chips | 14 px | 2 |
| Estados vacíos | 32 px | 1.75 |

El trazo se mantiene en 2 salvo en tamaños grandes, donde baja a 1.75 para que no se vea pesado.

Iconos acordados para los módulos principales:

| Módulo | Icono |
|---|---|
| Punto de venta | `scan-barcode` |
| Caja | `wallet` |
| Inventario | `package` |
| Catálogo | `tags` |
| Clientes | `users` |
| Fiado | `hand-coins` |
| Compras | `truck` |
| Reportes | `bar-chart-3` |
| Sucursales | `store` |
| Configuración | `settings` |

## 6. Espaciado, radios y elevación

**Espaciado:** múltiplos de 4 px. La escala de Tailwind ya lo cumple, así que se usa tal cual.

**Radios:**

| Token | Valor | Uso |
|---|---:|---|
| `campo` | 8 px | Inputs, botones, chips cuadrados |
| `tarjeta` | 12 px | Tarjetas, paneles, contenedores |
| `modal` | 16 px | Diálogos y hojas |
| `chip` | 9999 px | Píldoras de estado |

**Elevación:** separar con **borde**, no con sombra. Una sombra por nivel como máximo, y solo en
elementos que de verdad flotan — menús, diálogos, popovers. Una interfaz de datos con sombras en
todas las tarjetas se ve sucia y cuesta más de leer.

## 7. Componentes base

Lo mínimo para levantar login y punto de venta.

| Componente | Notas |
|---|---|
| `Button` | Variantes `primary`, `secondary`, `ghost`, `danger`. Altura 40 px; 48 px en el punto de venta, que se usa con el dedo |
| `Input` | Etiqueta arriba, error debajo. El error dice qué pasó y cómo arreglarlo |
| `Card` | Borde, sin sombra |
| `Table` | Cabecera fija, filas de 44 px, cifras a la derecha y tabulares |
| `StatusChip` | Toma su color de la paleta de estado, nunca de la de marca |
| `Dialog` | Radio `modal`, foco atrapado, cierra con `Esc` |
| `EmptyState` | Icono 32 px, una frase y una acción |

### El punto de venta es distinto

Esa pantalla se usa **de pie, con fila esperando**. Reglas propias:

- Áreas táctiles de 48 px como mínimo.
- El campo de escaneo siempre tiene el foco y lo recupera solo tras cada acción.
- El total va en cifra grande y no comparte espacio con nada.
- Nada de confirmaciones para agregar una línea; sí para anular una venta.

## 8. Cómo se escriben las cosas

Directo, humano y accionable. El usuario es un dueño de pulpería, no un administrador de sistemas.

| En vez de | Escribir |
|---|---|
| Procesamiento de transacción completado | Venta registrada |
| Entidad de inventario insuficiente | Quedan 4 unidades de Maseca 1 kg |
| Operación no permitida | No podés fiar más: a María le quedan C$200 de crédito |
| Error al validar el código | Ese código no está registrado. Buscá el producto por nombre |
| ¿Confirmar operación? | ¿Anular la venta #1042? |

Tres reglas:

1. **El botón dice lo que va a pasar.** "Cobrar", no "Aceptar".
2. **El error dice cómo salir.** Un mensaje que solo informa del fallo deja al cajero atascado.
3. **Los montos siempre con moneda.** `C$ 1,105.50`, nunca `1105.5`.

## 9. Tokens

**Ya escrito** en el `app/globals.css` de las dos apps. El bloque `@theme inline` es lo que hace que
Tailwind genere las utilidades (`bg-superficie`, `text-tenue`, `rounded-tarjeta`) apuntando a la
variable, de modo que el cambio a modo oscuro ocurra solo.

El archivo real declara además `--violeta-texto` en `:root` con el valor de marca —para que un
componente pueda usarlo en ambos modos sin comprobar cuál está activo— y expone
`--color-violeta-texto` y `--color-sobre-violeta` en `@theme`.

```css
@import "tailwindcss";

:root {
  /* Marca */
  --indigo:         #14162E;
  --violeta:        #4A3AFF;
  --violeta-hondo:  #3527C4;
  --violeta-suave:  #ECEBFF;
  --sobre-violeta:  #FFFFFF;

  /* Neutros */
  --fondo:          #F7F8FC;
  --superficie:     #FFFFFF;
  --superficie-2:   #F2F3FA;
  --borde:          #E4E7F0;
  --texto:          #1B1E33;
  --tenue:          #5C6377;

  /* Estado */
  --exito:          #16A34A;
  --aviso:          #D97706;
  --error:          #DC2626;
  --info:           #0284C7;
}

@media (prefers-color-scheme: dark) {
  :root {
    --violeta-suave: #23264D;

    --fondo:        #0E0F1C;
    --superficie:   #17192E;
    --superficie-2: #1E2139;
    --borde:        #2A2E4A;
    --texto:        #E8EAF6;
    --tenue:        #9AA0C4;

    /* El violeta de marca no contrasta como texto sobre índigo:
       para enlaces y acentos se usa la versión levantada. */
    --violeta-texto: #9C93FF;

    --exito:        #4ADE80;
    --aviso:        #FBBF24;
    --error:        #F87171;
    --info:         #38BDF8;
  }
}

@theme inline {
  --color-indigo:        var(--indigo);
  --color-violeta:       var(--violeta);
  --color-violeta-hondo: var(--violeta-hondo);
  --color-violeta-suave: var(--violeta-suave);

  --color-fondo:        var(--fondo);
  --color-superficie:   var(--superficie);
  --color-superficie-2: var(--superficie-2);
  --color-borde:        var(--borde);
  --color-texto:        var(--texto);
  --color-tenue:        var(--tenue);

  --color-exito: var(--exito);
  --color-aviso: var(--aviso);
  --color-error: var(--error);
  --color-info:  var(--info);

  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);

  --radius-campo:   8px;
  --radius-tarjeta: 12px;
  --radius-modal:   16px;
}

body {
  background: var(--fondo);
  color: var(--texto);
  font-family: var(--font-sans);
}
```

En claro, `--violeta-texto` no se define porque ahí el violeta de marca sí contrasta; el modo oscuro
lo introduce solo cuando hace falta. Si un componente lo necesita en ambos, se declara también en
`:root` con el valor `#4A3AFF`.

### Si más adelante hace falta un selector de tema

Hoy el modo oscuro sigue al sistema. Cuando el dueño deba poder elegirlo, se cambia la consulta de
medios por una variante propia de Tailwind 4 sin tocar ningún componente:

```css
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));
```

## 10. Lo que falta

- [x] Escribir `app/globals.css` con los tokens de arriba — hecho en las dos apps
- [x] Instalar `lucide-react` — `^1.31.0` en ambas apps y en `@nicore/ui`
- [x] Componentes base del console — `Card`, `Section`, `StatCard`, `Money`, `Loader`,
      `EmptyNote`, `ErrorNote` (ver [`components.md`](./components.md))
- [ ] Exportar las seis versiones del logo a `public/brand/` y `app/icon.svg` — hoy solo existe
      como componente inline en el console, y `apps/store/public/` sigue con los SVG del scaffold
- [ ] Componentes base del store: `Button`, `TextField`, `NumberField`, `MoneyField`, `Select`,
      `Table`, `StatusChip`, `Modal`, `EmptyState`
- [ ] Promover a `@nicore/ui` lo que compartan las dos apps
- [ ] Punto de venta contra el backend

## Historial

**Agosto 2026.** Se descartó `Nicore_Branding_Design_Base.md` (en el repositorio del backend). Ese
documento describía un ERP con citas, servicios, RRHH y ecommerce — un producto que ya no existe:
el módulo de citas se eliminó y el alcance quedó en POS con inventario para seis giros. Su paleta
(azul `#155EEF` + teal `#12B8A6`) y su tipografía (Plus Jakarta Sans) se descartaron por saturación:
son las que usa medio producto latinoamericano, y el argumento de venta de Nicore es justamente
parecerse poco a lo importado.

Se evaluaron tres direcciones —Cuadre (verde tinta institucional), Mostrador (grafito y cian, oscura)
y Núcleo (índigo y violeta)— y cinco tipografías. Quedó Núcleo con Geist.
