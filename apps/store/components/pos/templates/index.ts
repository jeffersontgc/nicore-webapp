import DefaultTemplate from "@/components/pos/templates/default-template";
import TemplateList from "@/components/pos/templates/template-1-list";
import TemplateKeypad from "@/components/pos/templates/template-2-keypad";
import TemplateCartFirst from "@/components/pos/templates/template-3-cart-first";
import TemplateSingle from "@/components/pos/templates/template-4-single";
import TemplateCounter from "@/components/pos/templates/template-5-counter";
import type {
  PosTemplateEntry,
  PosTemplateId,
} from "@/components/pos/templates/types";

/**
 * Las seis disposiciones del punto de venta.
 *
 * **Las seis hacen exactamente lo mismo**: buscar, agregar, descontar, anotar,
 * pausar, retomar, fiar y cobrar. Lo que cambia es dónde está cada cosa y
 * cuántos toques cuesta, y eso —en un mostrador— se paga en segundos por venta
 * todo el día.
 *
 * El orden del arreglo es el del selector, y va de la más general a la más
 * específica: quien no sabe cuál elegir se queda con la primera, que es la
 * buena por defecto.
 *
 * Añadir una plantilla es añadir un archivo, una entrada acá y un valor al enum
 * `PosTemplate` del backend. **No es una migración**: la columna es `varchar`
 * justamente para eso.
 */
export const POS_TEMPLATES: PosTemplateEntry[] = [
  {
    id: "default_template",
    name: "Rejilla",
    tagline: "La de siempre. Buena para casi cualquier tienda.",
    detail:
      "Rejilla de productos con su retrato a la izquierda y el carrito fijo a la derecha. El retrato vale más que el nombre cuando el cajero todavía no se sabe el catálogo, y el total está siempre a la vista sin cambiar de sitio.",
    traits: ["Catálogo con retratos", "Carrito a la derecha", "Pantalla ancha"],
    Component: DefaultTemplate,
  },
  {
    id: "template_1",
    name: "Lista rápida",
    tagline: "Para catálogos largos, de cien referencias en adelante.",
    detail:
      "Cambia las tarjetas por filas densas —nombre, código, existencia y precio en un renglón— y sube el buscador a lo ancho. Cabe casi el triple de productos por pantalla. A cambio se pierde el reconocimiento visual: quien no se sabe el catálogo va más lento.",
    traits: ["Filas densas", "Buscador grande", "Triple de productos a la vista"],
    Component: TemplateList,
  },
  {
    id: "template_2",
    name: "Teclado",
    tagline: "Para mostrador con lector de código o códigos de memoria.",
    detail:
      "El código en el centro, con teclas grandes para marcarlo sin mirar y Enter para resolverlo. El lector escribe en el mismo campo, así que quien lo tiene no toca el teclado nunca. Es la peor para descubrir productos: sin saber el código hay que escribir el nombre igual.",
    traits: ["Teclado numérico", "Pensada para el lector", "Carrito a lo ancho"],
    Component: TemplateKeypad,
  },
  {
    id: "template_3",
    name: "Carrito primero",
    tagline: "Para pedidos largos: ferretería, distribuidora, mayoreo.",
    detail:
      "Invierte el peso: el carrito ocupa la izquierda y la mayor parte del ancho, con las líneas holgadas y los precios alineados, y el catálogo queda como una columna estrecha de búsqueda. Revisar un pedido de veinte renglones se vuelve cómodo; para una venta de dos productos sobra carrito.",
    traits: ["Carrito grande", "Líneas holgadas", "Catálogo en columna"],
    Component: TemplateCartFirst,
  },
  {
    id: "template_4",
    name: "Una columna",
    tagline: "Para tablet en vertical o teléfono.",
    detail:
      "Todo el ancho para el catálogo y el carrito en una barra inferior que se despliega al tocarla. La barra siempre enseña cuántos artículos y cuánto van, y el botón de cobrar vive ahí, al alcance del pulgar. Es la única que funciona bien en vertical.",
    traits: ["Vertical", "Carrito plegable abajo", "Cobro al alcance del pulgar"],
    Component: TemplateSingle,
  },
  {
    id: "template_5",
    name: "Mostrador",
    tagline: "Para pulpería y venta repetida de pocos productos.",
    detail:
      "Los productos más usados fijos y grandes en pantalla, en botones que se tocan sin mirar, con el precio encima. El buscador queda para lo que no está a la vista y el cobro es un botón enorme al pie. Hoy los favoritos son los primeros del catálogo: todavía no se pueden fijar a mano.",
    traits: ["Botones grandes", "Sin buscar lo habitual", "Cobro de un toque"],
    Component: TemplateCounter,
  },
];

/**
 * La plantilla por su identificador, con caída a la de siempre.
 *
 * La caída no es defensiva de más: la columna es texto libre en la base y una
 * plantilla puede retirarse en un despliegue. Sin esto, una tienda con un valor
 * viejo abriría el mostrador en blanco con el cliente enfrente.
 */
export const templateById = (id: string | null | undefined): PosTemplateEntry =>
  POS_TEMPLATES.find((t) => t.id === id) ?? POS_TEMPLATES[0];

export const isTemplateId = (value: string): value is PosTemplateId =>
  POS_TEMPLATES.some((t) => t.id === value);
