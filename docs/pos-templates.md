# 🖥️ Plantillas del punto de venta

Seis disposiciones del mostrador. **Las seis hacen exactamente lo mismo**
—buscar, agregar, descontar, anotar, pausar, retomar, fiar y cobrar—; lo que
cambia es dónde está cada cosa y cuántos toques cuesta.

No es un tema de gusto. El mostrador de una ferretería y el de una pulpería no
se parecen: uno busca entre trescientas referencias con un lector en la mano, el
otro cobra veinte productos de memoria. Una sola disposición sirve a los dos a
medias, y la diferencia se paga en segundos por venta, todo el día.

| id | Nombre | Para quién |
|---|---|---|
| `default_template` | Rejilla | La de siempre. Retratos y carrito a la derecha |
| `template_1` | Lista rápida | Catálogos largos, de cien referencias en adelante |
| `template_2` | Teclado | Mostrador con lector o códigos de memoria |
| `template_3` | Carrito primero | Pedidos largos: ferretería, distribuidora, mayoreo |
| `template_4` | Una columna | Tablet en vertical o teléfono |
| `template_5` | Mostrador | Pulpería y venta repetida de pocos productos |

Se elige en **Configuración → Plantillas del punto de venta** y se guarda en
`store_settings.selected_template`. Ver
[pos-be/docs/store-config.md](../../pos-be/docs/store-config.md).

## Las plantillas no tienen lógica

`PosView` sigue siendo el dueño de todo: el estado, las consultas, el cobro, el
fiado, el turno de caja. Arma un objeto `PosLayoutProps` y se lo pasa a la
plantilla que toque; **la plantilla solo dibuja**.

```
PosView  ── estado, cobro, fiado, turno ──▶  PosLayoutProps  ──▶  <Plantilla/>
```

Sin ese corte habría seis copias de la lógica de cobrar, y arreglar el fiado
costaría seis arreglos con el sexto olvidado. Es también lo que hace posible la
vista previa: la pantalla de configuración arma uno de esos objetos con datos de
mentira y estado local, y las plantillas no notan la diferencia.

Las piezas comunes —línea del carrito, totales, botones, buscador, chips de
categoría, retrato— viven en `templates/parts.tsx`. Lo que cambia entre
disposiciones es **dónde va cada bloque y cuánto pesa**, no cómo se ve una línea.

## Añadir una plantilla

Tres pasos, y ninguno es una migración:

1. Un archivo en `components/pos/templates/` que reciba `PosLayoutProps`.
2. Una entrada en `POS_TEMPLATES` (`templates/index.ts`) con su nombre, para
   quién es y qué la distingue.
3. Un valor en el enum `PosTemplate` del backend.

La columna es `varchar` justamente para eso. Y ante un valor que la aplicación
no reconoce —una plantilla retirada, una tienda con un texto viejo—,
`templateById` cae a la de siempre: el mostrador nunca abre en blanco.

## Lo que exige un mostrador

Todas las piezas respetan lo mismo, y no es decoración:

- **Área de toque de 44 px como mínimo.** Se cobra de pie y con prisa; un botón
  de 32 px se falla, y el fallo cuesta una línea de más en el carrito.
- **Cifras tabulares** (`.cifra`) en toda la plata y las cantidades: sin ellas la
  columna de precios baila al cambiar un dígito.
- **Foco visible** en cada control: hay tiendas que operan con teclado y lector
  sin tocar la pantalla.
- **Transiciones de 150 ms y solo de color.** Nada que mueva la caja de un
  elemento mientras el dedo va en camino.
- **Un solo botón primario por pantalla.** Dos botones que compiten, en un
  mostrador con cola, es un cobro equivocado.

## Cuatro fallos que solo aparecieron al mirarlas

Se abrieron las seis con Playwright en cuatro ventanas —escritorio, tablet
apaisada, tablet vertical y teléfono— midiendo si algún control quedaba fuera de
alcance. Salieron cuatro cosas que ninguna comprobación de tipos habría visto:

- **El retrato pintaba la ruta del SVG como texto.** `portraitOf` devuelve el
  atributo `d` de un `path`, no una letra; puesto dentro de un `<span>` volcaba
  `M3 7h18M3 12h18…` encima del nombre del producto.
- **En «Una columna» el botón de cobrar caía fuera de la pantalla.** La hoja
  cerrada estaba limitada a 96 px y su contenido medía 164, y sin
  `overflow-hidden` lo que no cabía se dibujaba abajo, invisible e intocable.
- **En el carrito angosto desaparecía el nombre del producto.** Con el escalón
  de cantidad, el importe y la papelera en la misma fila, a un carrito de 360 px
  le quedaban treinta píxeles para el nombre. Por eso en la densidad compacta el
  escalón va **debajo**, como en el carrito original.
- **El pie del carrito no cabía en un teléfono.** Los controles de 44 px suman
  más de 300 px de pie, y con la columna partida en dos al carrito le tocan 346.
  De `lg` para abajo rueda el carrito entero; de `lg` para arriba, solo la lista.

Y uno de la propia vista previa: **no bloqueaba el desplazamiento del fondo**, así
que rodar dentro arrastraba el selector de atrás.

## El tope de existencia va en el estado, no en cada plantilla

Las seis disposiciones llaman a `onAdd` y `onQuantity`, que son `addItem` y
`changeQuantity` de `pos-view`. El tope de existencia vive **ahí**: así se
aplica a las seis y no se puede olvidar en la séptima.

Lo que cada plantilla hace es solo la señal visual —apagar la baldosa y el «+»
cuando ya se lleva todo lo que hay—, y para eso `PosLayoutProps` trae
`allowsNegativeStock`. Si una plantilla se olvidara de apagar el botón, el
carrito seguiría estando bien; al revés no.

Esto salió de un fallo real: un producto con una sola unidad se podía agregar
las veces que se quisiera, y uno agotado también. `isOut` estaba calculado en la
rejilla y solo servía para pintar la etiqueta «Agotado» — la baldosa seguía
siendo un botón.

## La vista previa

Es el mostrador de verdad con datos de mentira: doce productos de ferretería,
dos clientes —uno que fía— y tres formas de cobro. Se puede agregar al carrito,
poner un descuento, elegir cliente, cobrar y fiar.

Los doce traen existencias reales —uno agotado, dos con tres o cinco— y la vista
previa **respeta el tope igual que el mostrador**: el dueño está juzgando cómo
se ve trabajar con la plantilla, y una que deja pasar de la existencia no se
parece a la suya.

El cobro y el ticket son **los diálogos reales**, no una imitación. Si mañana
cambia el flujo de fiado, la previsualización lo enseña sin que nadie tenga que
acordarse de actualizarla.

Nada sale del navegador: no hay turno, no se registra venta y no se mueve
inventario. Se comprueba en la verificación contando las ventas de la tienda
antes y después.
