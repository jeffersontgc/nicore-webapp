"use client";

import React from "react";
import type { CatalogItem, PosCustomer } from "@nicore/data";
import {
  LoaderCircle,
  Minus,
  Pause,
  Plus,
  Search,
  ShoppingCart,
  TriangleAlert,
  Trash2,
} from "lucide-react";

import type { CartLine, Discount } from "@/components/pos/cart-panel";
import Money from "@/components/ui/money";
import {
  customerName,
  formatQuantity,
  isDarkTheme,
  portraitOf,
} from "@/lib/pos-visual";
import TruncatedText from "@/components/ui/truncated-text";

/**
 * Las piezas con las que se arman las plantillas.
 *
 * Existen para que las seis disposiciones **no reinventen el carrito seis
 * veces**: lo que cambia entre ellas es dónde va cada bloque y cuánto pesa, no
 * cómo se ve una línea o cómo se dice un total. Sin esto, cambiar el tamaño del
 * botón de cobrar serían seis ediciones y la sexta se olvidaría.
 *
 * Todas respetan lo mismo, que es lo que un mostrador exige:
 *
 * - **Área de toque de 44 px como mínimo.** Se cobra de pie y con prisa; un
 *   botón de 32 px se falla y el fallo cuesta una línea de más en el carrito.
 * - **Cifras tabulares** (`.cifra`) en todo lo que sea plata o cantidad: sin
 *   ellas la columna de precios baila al cambiar un dígito.
 * - **Foco visible** en cada control: hay tiendas que operan con teclado y
 *   lector, sin tocar la pantalla.
 * - **Transiciones de 150 ms**, solo de color. Nada que mueva la caja de un
 *   elemento mientras el dedo va en camino.
 */

/**
 * El tema oscuro.
 *
 * Se resuelve después del montaje y no durante: en el servidor no hay tema, y
 * leerlo en el render daría una marca distinta a la del cliente. Va con
 * `useSyncExternalStore` y no con un `setState` dentro de un efecto, que es un
 * render en cascada y además lo que el linter señala con razón.
 */
export const useDarkTheme = (): boolean =>
  React.useSyncExternalStore(
    () => () => undefined,
    () => isDarkTheme(),
    () => false,
  );

// ─── Retrato ────────────────────────────────────────────────────────────────

/**
 * El retrato de un producto.
 *
 * No hay fotos en el catálogo, así que la inicial sobre un color estable por
 * categoría hace de ancla visual: el cajero aprende "lo verde es plomería"
 * mucho antes de aprenderse los nombres.
 */
export const Portrait = ({
  categoryName,
  isDark,
  size = 38,
  radius = "rounded-campo",
}: {
  categoryName: string;
  isDark: boolean;
  size?: number;
  radius?: string;
}) => {
  const { glyph, background, ink } = portraitOf(categoryName, isDark);

  // `glyph` es el atributo `d` de un `path`, no una letra: pintarlo como texto
  // vuelca la ruta del SVG encima del nombre del producto. Se vio en pantalla.
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, background, color: ink }}
      className={`grid shrink-0 place-items-center ${radius}`}
    >
      <svg
        width={Math.round(size * 0.58)}
        height={Math.round(size * 0.58)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={glyph} />
      </svg>
    </span>
  );
};

// ─── Buscador ───────────────────────────────────────────────────────────────

/**
 * El buscador, que en un mostrador es también el lector.
 *
 * El lector termina con Enter, así que Enter **no** envía un formulario: llama
 * a `onScan`, que resuelve el código exacto sin esperar al rebote de 300 ms.
 * Meterle ese retardo es metérselo a cada producto de la cola.
 */
export const SearchBar = ({
  value,
  onChange,
  onScan,
  inputRef,
  placeholder = "Buscar o escanear…",
  size = "md",
}: {
  value: string;
  onChange: (text: string) => void;
  onScan: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  placeholder?: string;
  size?: "md" | "lg";
}) => (
  <div className="relative min-w-0 flex-1">
    <Search
      size={18}
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
    />
    <input
      ref={inputRef}
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onScan();
        }
      }}
      autoComplete="off"
      placeholder={placeholder}
      aria-label="Buscar un producto o escanear su código"
      className={`w-full rounded-campo border border-borde bg-superficie pr-3 pl-11 text-texto shadow-sm placeholder:text-tenue-2 focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave ${
        size === "lg" ? "h-14 text-lg" : "h-12 text-base"
      }`}
    />
  </div>
);

// ─── Categorías ─────────────────────────────────────────────────────────────

export const CategoryChips = ({
  categories,
  value,
  onChange,
}: {
  categories: Array<{ uuid: string; name: string }>;
  value: string;
  onChange: (uuid: string) => void;
}) => {
  if (categories.length === 0) return null;

  return (
    <div
      className="scroll-shadow-x flex gap-1.5 overflow-x-auto pb-0.5"
      role="group"
      aria-label="Categorías"
    >
      {[{ uuid: "", name: "Todo" }, ...categories].map((c) => (
        <button
          key={c.uuid || "todas"}
          type="button"
          aria-pressed={value === c.uuid}
          onClick={() => onChange(c.uuid)}
          className={`h-12 shrink-0 rounded-campo border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
            value === c.uuid
              ? "border-violeta bg-violeta-suave text-violeta-texto"
              : "border-borde bg-superficie text-texto-2 shadow-sm hover:border-borde-3 hover:bg-superficie-2"
          }`}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
};

// ─── Línea del carrito ──────────────────────────────────────────────────────

/**
 * Una línea, en dos densidades.
 *
 * `compacta` para las plantillas que le dan poco alto al carrito; `holgada`
 * donde el carrito es el protagonista. El paso de cantidad mantiene 44 px de
 * toque en las dos: es el control que más se falla.
 */
export const CartLineRow = ({
  line,
  isDark,
  onQuantity,
  onRemove,
  allowsNegativeStock = false,
  density = "compacta",
}: {
  line: CartLine;
  isDark: boolean;
  onQuantity: (variantUuid: string, delta: number) => void;
  onRemove: (variantUuid: string) => void;
  /** Si la tienda deja vender lo que no tiene. */
  allowsNegativeStock?: boolean;
  density?: "compacta" | "holgada";
}) => {
  const holgada = density === "holgada";
  /**
   * Ya se llevan todas las que hay.
   *
   * El tope de verdad lo aplica `pos-view` para las seis disposiciones; esto
   * apaga el botón para que no se pueda pulsar algo que no va a hacer nada.
   */
  const sinMas = !allowsNegativeStock && line.quantity >= line.stock;

  const escalon = (
    <div className="flex w-fit items-center gap-px rounded-campo border border-borde-2 bg-superficie-2 p-0.5">
      <button
        type="button"
        onClick={() => onQuantity(line.variantUuid, -1)}
        aria-label={`Uno menos de ${line.productName}`}
        className="grid h-12 w-12 place-items-center rounded-campo text-texto-2 transition-colors hover:bg-violeta-suave hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta"
      >
        <Minus size={18} aria-hidden="true" />
      </button>
      <span className="cifra min-w-8 text-center text-base font-bold text-texto">
        {formatQuantity(line.quantity)}
      </span>
      <button
        type="button"
        onClick={() => onQuantity(line.variantUuid, 1)}
        disabled={sinMas}
        aria-label={
          sinMas
            ? `No queda más ${line.productName}`
            : `Uno más de ${line.productName}`
        }
        className="grid h-12 w-12 place-items-center rounded-campo text-texto-2 transition-colors hover:bg-violeta-suave hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );

  const quitar = (
    <button
      type="button"
      onClick={() => onRemove(line.variantUuid)}
      aria-label={`Quitar ${line.productName}`}
      className="grid h-12 w-12 shrink-0 place-items-center rounded-campo text-tenue transition-colors hover:bg-error-suave hover:text-error-texto focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta"
    >
      <Trash2 size={18} aria-hidden="true" />
    </button>
  );

  const nombre = (
    <>
      <TruncatedText className={` leading-tight font-medium text-texto ${
          holgada ? "text-[15px]" : "text-[13.5px]"
        }`}>
        {line.productName}
      </TruncatedText>
      <p className="cifra truncate text-xs text-tenue">
        <Money amount={line.price} /> / {line.unit}
      </p>
    </>
  );

  /*
   * En el carrito angosto el escalón va **debajo** del nombre.
   *
   * Con todo en una fila, un carrito de 360 px se reparte así: retrato 36 +
   * escalón 110 + importe 96 + papelera 44 + huecos, y al nombre le quedan
   * treinta píxeles. Se vio en pantalla: el producto desaparecía y solo se leía
   * «C$ / saco» partido en dos renglones.
   */
  if (!holgada) {
    return (
      <li className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-borde-2 px-3.5 py-2 transition-colors hover:bg-superficie-2">
        <Portrait categoryName={line.categoryName} isDark={isDark} size={36} />

        <div className="min-w-0">
          {nombre}
          <div className="mt-1">{escalon}</div>
        </div>

        <div className="flex flex-col items-end gap-1">
          {quitar}
          <span className="cifra text-[14.5px] font-bold whitespace-nowrap text-texto">
            <Money amount={line.price * line.quantity} />
          </span>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 border-b border-borde-2 px-4 py-3 transition-colors hover:bg-superficie-2">
      <Portrait categoryName={line.categoryName} isDark={isDark} size={44} />

      <div className="min-w-0 flex-1">{nombre}</div>

      {escalon}

      <span className="cifra w-28 shrink-0 text-right text-base font-bold text-texto">
        <Money amount={line.price * line.quantity} />
      </span>

      {quitar}
    </li>
  );
};

/** El carrito vacío, dicho con lo que hay que hacer y no con un dibujo. */
export const EmptyCart = ({ hint }: { hint: string }) => (
  <div className="px-6 py-12 text-center text-tenue">
    <span className="mx-auto mb-3 grid h-11.5 w-11.5 place-items-center rounded-full bg-superficie-2 text-tenue">
      <ShoppingCart size={22} strokeWidth={1.6} aria-hidden="true" />
    </span>
    <p className="mb-1 text-base font-semibold tracking-tight text-texto">
      El carrito está vacío
    </p>
    <p className="mx-auto max-w-[46ch] text-[13.3px] leading-relaxed">{hint}</p>
  </div>
);

// ─── Cliente ────────────────────────────────────────────────────────────────

export const CustomerPicker = ({
  customers,
  value,
  onChange,
  size = "md",
}: {
  customers: PosCustomer[];
  value: string;
  onChange: (uuid: string) => void;
  size?: "md" | "lg";
}) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Cliente de la venta"
      className={`w-full appearance-none rounded-campo border border-borde bg-superficie pr-9 pl-3.5 text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave ${
        size === "lg" ? "h-12 text-base" : "h-12 text-[15px]"
      }`}
    >
      <option value="">Consumidor final</option>
      {customers.map((c) => (
        <option key={c.uuid} value={c.uuid}>
          {customerName(c)}
          {/* Quién fía se ve **antes** de llegar al cobro: elegir al cliente y
              descubrir en el diálogo que no tiene crédito es rehacer la venta. */}
          {c.creditEnabled ? " · fía" : ""}
        </option>
      ))}
    </select>
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-tenue"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </div>
);

// ─── Totales ────────────────────────────────────────────────────────────────

/** Avisa, sin parpadeos, que el total aún no es el del carrito actual. */
export const TotalStatus = ({
  isCalculating,
  errorMessage,
  onRetry,
}: {
  isCalculating: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}) => {
  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-campo bg-error-suave py-1 pr-1 pl-3 text-[13px] font-medium text-error-texto"
      >
        <TriangleAlert size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1">{errorMessage}</span>
        <button
          type="button"
          onClick={onRetry}
          className="h-12 shrink-0 rounded-campo border border-error-texto/30 bg-superficie px-4 text-sm font-semibold whitespace-nowrap text-error-texto transition-colors hover:bg-error-suave focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violeta"
        >
          Reintentar
        </button>
      </div>
    );
  }
  if (!isCalculating) return null;
  return (
    <p
      role="status"
      className="flex items-center justify-end gap-1.5 text-[13px] font-medium text-info-texto"
    >
      <LoaderCircle
        size={14}
        aria-hidden="true"
        className="shrink-0 motion-safe:animate-spin"
      />
      Calculando…
    </p>
  );
};

/**
 * El bloque de totales.
 *
 * El total va grande y con cifras tabulares porque es lo que el cajero lee en
 * voz alta con el cliente enfrente, y es la única cifra que se lee de lejos.
 */
export const Totals = ({
  discount,
  discountTotal,
  taxTotal,
  note,
  pieces,
  total,
  isCalculating,
  errorMessage,
  onRetry,
  size = "md",
}: {
  discount: Discount | null;
  discountTotal: number;
  taxTotal: number;
  note: string;
  pieces: number;
  total: number;
  isCalculating: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  size?: "md" | "lg";
}) => {
  /*
   * `content-start`: en una celda más alta que su contenido, una rejilla
   * reparte el hueco entre sus filas y el total se va al borde de abajo. Se vio
   * en «Carrito primero», con el rótulo TOTAL medio cortado por el canto.
   */
  return (
    <div className="grid content-start gap-1.5">
      <div className="flex items-baseline justify-between text-[13px] text-tenue">
        <span>Artículos</span>
        <b className="cifra font-semibold text-texto">
          {formatQuantity(pieces)}
        </b>
      </div>

      {discount ? (
        <div className="flex items-baseline justify-between text-[13px] text-tenue">
          <span>
            Descuento
            {discount.discountType === "PERCENTAGE"
              ? ` ${discount.value} %`
              : ""}
          </span>
          <b className="cifra font-semibold text-exito-texto">
            − <Money amount={discountTotal} />
          </b>
        </div>
      ) : null}

      {taxTotal > 0 ? (
        <div className="flex items-baseline justify-between text-[13px] text-tenue">
          <span>Impuesto</span>
          <b className="cifra font-semibold text-texto">
            <Money amount={taxTotal} />
          </b>
        </div>
      ) : null}

      {note ? (
        <p className="rounded-campo bg-superficie-2 px-2.5 py-1.5 text-[12.5px] text-tenue">
          <b className="font-semibold text-texto">Nota:</b> {note}
        </p>
      ) : null}

      <div className="mt-0.5 flex items-center justify-between gap-3 border-t border-borde-2 pt-2.5">
        <span className="text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
          Total
        </span>
        <b
          className={`cifra font-bold tracking-[-0.034em] whitespace-nowrap text-texto ${
            size === "lg"
              ? "text-[40px] leading-none"
              : "text-[32px] leading-none"
          }`}
        >
          <Money amount={total} />
        </b>
      </div>

      <TotalStatus
        isCalculating={isCalculating}
        errorMessage={errorMessage}
        onRetry={onRetry}
      />
    </div>
  );
};

// ─── Acciones ───────────────────────────────────────────────────────────────

/**
 * Los botones del carrito.
 *
 * Un solo primario —**Cobrar**— y el resto subordinado: en una pantalla donde
 * se trabaja con prisa, dos botones que compiten es un cobro equivocado.
 */
export const CartActions = ({
  hasLines,
  isBusy,
  isChargeBlocked,
  discount,
  note,
  onDiscount,
  onNote,
  onCharge,
  onClear,
  chargeLabel = "Cobrar",
  size = "md",
}: {
  hasLines: boolean;
  isBusy: boolean;
  /** El total no corresponde al carrito actual: no se puede cobrar. */
  isChargeBlocked: boolean;
  discount: Discount | null;
  note: string;
  onDiscount: () => void;
  onNote: () => void;
  onCharge: () => void;
  onClear: () => void;
  chargeLabel?: string;
  size?: "md" | "lg";
}) => (
  <div className="grid gap-1.5">
    <div className="grid grid-cols-2 gap-1.5">
      <button
        type="button"
        onClick={onDiscount}
        disabled={!hasLines}
        aria-pressed={Boolean(discount)}
        className={`h-12 rounded-campo border text-sm font-semibold shadow-sm transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
          discount
            ? "border-violeta bg-violeta-suave text-violeta-texto"
            : "border-borde bg-superficie text-texto hover:border-borde-3 hover:bg-superficie-2"
        }`}
      >
        Descuento
      </button>
      <button
        type="button"
        onClick={onNote}
        disabled={!hasLines}
        aria-pressed={Boolean(note)}
        className={`h-12 rounded-campo border text-sm font-semibold shadow-sm transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
          note
            ? "border-violeta bg-violeta-suave text-violeta-texto"
            : "border-borde bg-superficie text-texto hover:border-borde-3 hover:bg-superficie-2"
        }`}
      >
        Nota
      </button>
    </div>

    <button
      type="button"
      onClick={onCharge}
      disabled={!hasLines || isBusy || isChargeBlocked}
      className={`grid place-items-center rounded-campo bg-violeta font-semibold shadow-sm text-sobre-violeta transition-colors hover:bg-violeta-hondo disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
        size === "lg" ? "h-16 text-xl" : "h-14 text-lg"
      }`}
    >
      {chargeLabel}
    </button>

    <button
      type="button"
      onClick={onClear}
      disabled={!hasLines || isBusy}
      className="h-11 rounded-campo text-[13px] font-medium text-tenue transition-colors hover:bg-error-suave hover:text-error-texto disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
    >
      Limpiar carrito
    </button>
  </div>
);

/** Pausar y retomar. Va donde quepa; en todas las plantillas está. */
export const ParkControls = ({
  hasLines,
  isBusy,
  parkedCount,
  onPark,
  onViewParked,
}: {
  hasLines: boolean;
  isBusy: boolean;
  parkedCount: number;
  onPark: () => void;
  onViewParked: () => void;
}) => (
  <div className="flex items-center gap-1.5">
    <button
      type="button"
      onClick={onPark}
      disabled={!hasLines || isBusy}
      title="Guardar esta venta y atender a otro cliente"
      className="flex h-12 items-center gap-1.5 rounded-campo border border-borde bg-superficie px-3.5 text-[13px] font-semibold whitespace-nowrap text-texto-2 shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
    >
      <Pause size={15} aria-hidden="true" />
      Pausar
    </button>

    {parkedCount > 0 ? (
      <button
        type="button"
        onClick={onViewParked}
        className="flex h-12 items-center gap-1.5 rounded-campo border border-borde bg-superficie px-3.5 text-[13px] font-semibold whitespace-nowrap text-texto-2 shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        Pausadas
        <b className="cifra grid h-5 min-w-5 place-items-center rounded-full bg-violeta px-1.5 text-xs text-sobre-violeta">
          {parkedCount}
        </b>
      </button>
    ) : null}
  </div>
);

// ─── Producto, en tarjeta y en fila ─────────────────────────────────────────

/** Cuánto queda, dicho como una decisión y no como un número suelto. */
export const stockNote = (
  stock: number,
): { text: string; tone: string } | null => {
  if (stock <= 0) return { text: "Agotado", tone: "text-error-texto" };
  if (stock <= 5) return { text: `Quedan ${stock}`, tone: "text-aviso-texto" };
  return null;
};

/** La fila de producto de las plantillas de lista. */
export const ProductRow = ({
  item,
  inCart,
  isDark,
  onAdd,
  allowsNegativeStock = false,
}: {
  item: CatalogItem;
  inCart: number;
  isDark: boolean;
  onAdd: (item: CatalogItem) => void;
  /** Si la tienda deja vender lo que no tiene. */
  allowsNegativeStock?: boolean;
}) => {
  const nota = stockNote(item.stock);
  /** Agotado, o ya se llevan todas las que hay. */
  const sinMas = !allowsNegativeStock && inCart >= item.stock;

  return (
    <li>
      <button
        type="button"
        onClick={() => onAdd(item)}
        disabled={sinMas}
        aria-label={
          sinMas ? `${item.productName}: no queda para agregar` : undefined
        }
        className={`flex min-h-14 w-full items-center gap-3 border-b border-borde-2 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta ${
          sinMas
            ? "cursor-not-allowed opacity-55"
            : "hover:bg-superficie-2 active:bg-violeta-suave"
        }`}
      >
        <Portrait categoryName={item.categoryName} isDark={isDark} size={36} />

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <TruncatedText className="text-[14.5px] font-medium text-texto">
              {item.productName}
            </TruncatedText>
            {inCart > 0 ? (
              <b className="cifra grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-violeta px-1.5 text-[11px] text-sobre-violeta">
                {inCart}
              </b>
            ) : null}
          </span>
          <span className="flex items-center gap-2 text-[12px] text-tenue">
            <span className="cifra truncate">{item.sku}</span>
            {nota ? (
              <span className={`font-semibold ${nota.tone}`}>{nota.text}</span>
            ) : null}
          </span>
        </span>

        <span className="cifra shrink-0 text-[15px] font-bold text-texto">
          <Money amount={item.price} />
        </span>
      </button>
    </li>
  );
};
