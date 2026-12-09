import type { CatalogItem, PosCustomer } from "@nicore/data";

import type { CartLine, Discount } from "@/components/pos/cart-panel";

/**
 * Todo lo que una plantilla del punto de venta necesita para pintarse.
 *
 * **Las plantillas no tienen estado ni hablan con el servidor.** Reciben esto y
 * dibujan; la lógica —cobrar, fiar, pausar, abrir turno— vive en `PosView` y es
 * una sola para las seis. Si cada plantilla trajera la suya, arreglar el fiado
 * costaría seis arreglos y el sexto se olvidaría.
 *
 * Ese corte es además lo que hace posible la vista previa: la pantalla de
 * configuración arma uno de estos con datos de mentira y estado local, y las
 * plantillas no notan la diferencia.
 */
export interface PosLayoutProps {
  // ─── El catálogo ──────────────────────────────────────────────────────────

  items: CatalogItem[];
  /** Cuántas unidades de cada variante hay ya en el carrito. */
  inCart: Record<string, number>;
  /**
   * Si la tienda deja vender lo que no tiene.
   *
   * Va en el contrato porque decide si el «+» de una línea al tope se dibuja
   * apagado. El tope de verdad lo aplica `pos-view` para las seis
   * disposiciones; esto es solo la señal visual.
   */
  allowsNegativeStock: boolean;
  categories: Array<{ uuid: string; name: string }>;
  categoryUuid: string;
  onCategory: (uuid: string) => void;
  search: string;
  onSearch: (text: string) => void;
  /** El Enter del lector: resuelve exacto y al instante. */
  onScan: () => void;
  onAdd: (item: CatalogItem) => void;
  isCatalogLoading: boolean;
  /**
   * El buscador.
   *
   * Va como ref y no como estado porque después de cada gesto el foco vuelve
   * ahí: en un mostrador con lector, perder el foco es tener que tocar la
   * pantalla entre producto y producto.
   */
  searchRef: React.RefObject<HTMLInputElement | null>;

  // ─── El carrito ───────────────────────────────────────────────────────────

  lines: CartLine[];
  onQuantity: (variantUuid: string, delta: number) => void;
  onRemove: (variantUuid: string) => void;
  onClear: () => void;

  customers: PosCustomer[];
  customerUuid: string;
  onCustomer: (uuid: string) => void;
  customer: PosCustomer | null;

  discount: Discount | null;
  note: string;

  // ─── Los totales, ya calculados ───────────────────────────────────────────
  //
  // Son una **previsión**: el impuesto por variante y el prorrateo del descuento
  // los resuelve el servidor al cobrar. Se pasan hechos para que las seis
  // plantillas no los calculen cada una a su manera.

  /** Lo que se va a cobrar. */
  total: number;
  /** Impuesto que se suma o está incluido, según el servidor. */
  taxTotal: number;
  /** Descuento aplicado, según el servidor. */
  discountTotal: number;
  /** `true` si el total no corresponde aún al carrito actual: no se puede cobrar. */
  isTotalPending: boolean;
  /** `true` mientras se espera la respuesta del servidor. */
  isTotalCalculating: boolean;
  /** Por qué el servidor no pudo calcular el total, si falló. */
  totalError: string | null;
  /** Reintenta el cálculo del total tras un error. */
  onRetryTotal: () => void;
  /** Cuántos artículos, contando cantidades. */
  pieces: number;

  // ─── Lo que se puede hacer ────────────────────────────────────────────────

  onCharge: () => void;
  onPark: () => void;
  onViewParked: () => void;
  parkedCount: number;
  onDiscount: () => void;
  onNote: () => void;

  /** Con una operación en vuelo no se toca nada: se evita el doble cobro. */
  isBusy: boolean;
}

/** Una plantilla: metadatos para el selector y el componente que la pinta. */
export interface PosTemplateEntry {
  /** El valor que se guarda en `store_settings.selected_template`. */
  id: PosTemplateId;
  name: string;
  /** Para quién es, en una línea. Es lo que decide la elección. */
  tagline: string;
  /** Qué cambia respecto a las demás, con detalle. */
  detail: string;
  /** Dos o tres rasgos, para comparar de un vistazo. */
  traits: string[];
  Component: React.ComponentType<PosLayoutProps>;
}

/**
 * Los identificadores, tal como se guardan.
 *
 * No se renombran: una tienda que eligió `template_3` tiene ese texto escrito
 * en su fila de `store_settings`.
 */
export type PosTemplateId =
  | "default_template"
  | "template_1"
  | "template_2"
  | "template_3"
  | "template_4"
  | "template_5";
