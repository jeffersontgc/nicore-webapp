"use client";

import {
  CartActions,
  CartLineRow,
  CategoryChips,
  CustomerPicker,
  EmptyCart,
  ParkControls,
  ProductRow,
  SearchBar,
  Totals,
  useDarkTheme,
} from "@/components/pos/templates/parts";
import type { PosLayoutProps } from "@/components/pos/templates/types";

/**
 * El carrito primero — para pedidos largos.
 *
 * Cuando una venta lleva veinte líneas, lo que hay que revisar no es el
 * catálogo: es lo que se lleva el cliente. Esta plantilla **invierte el peso**
 * —el carrito ocupa la izquierda y la mayor parte del ancho, con las líneas
 * holgadas y los precios alineados— y deja el catálogo como una columna
 * estrecha de búsqueda a la derecha.
 *
 * Leer un pedido de veinte renglones y corregir el sexto se vuelve cómodo. Para
 * una venta de dos productos es al revés: sobra carrito y falta catálogo.
 */
const TemplateCartFirst = (pos: PosLayoutProps) => {
  const isDark = useDarkTheme();
  const hasLines = pos.lines.length > 0;

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* ─── El carrito, protagonista ───────────────────────────────────── */}
      <section
        /*
         * En pantalla chica rueda **el carrito entero**, no solo su lista.
         *
         * Los controles miden 44 px por accesibilidad, así que el pie —totales,
         * descuento, nota, cobrar y limpiar— pasa de 300 px. En un teléfono, con
         * la columna partida en dos, al carrito le tocan 346 px y el pie no cabe:
         * «Cobrar» y «Limpiar carrito» quedaban dibujados por debajo del borde,
         * sin forma de alcanzarlos. Se midió: 16 y 49 px fuera.
         *
         * De `lg` para arriba vuelve a lo de siempre —solo la lista rueda y el
         * pie queda fijo—, que es lo correcto cuando hay alto de sobra.
         */
        className="flex min-h-0 flex-col overflow-y-auto bg-superficie lg:overflow-visible"
        aria-label="Carrito"
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-borde-2 px-4 py-2.5">
          <h2 className="text-lg font-bold tracking-tight text-texto">
            El pedido
          </h2>
          <span className="cifra rounded-full bg-superficie-2 px-2.5 py-1 text-[12.5px] font-semibold text-tenue">
            {pos.lines.length}{" "}
            {pos.lines.length === 1 ? "renglón" : "renglones"}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="w-56">
              <CustomerPicker
                customers={pos.customers}
                value={pos.customerUuid}
                onChange={pos.onCustomer}
              />
            </div>
            <ParkControls
              hasLines={hasLines}
              isBusy={pos.isBusy}
              parkedCount={pos.parkedCount}
              onPark={pos.onPark}
              onViewParked={pos.onViewParked}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          {!hasLines ? (
            <EmptyCart hint="Buscá el producto en la columna de la derecha y tocalo." />
          ) : (
            <ul>
              {pos.lines.map((line) => (
                <CartLineRow
                  key={line.variantUuid}
                  line={line}
                  isDark={isDark}
                  onQuantity={pos.onQuantity}
                  allowsNegativeStock={pos.allowsNegativeStock}
                  onRemove={pos.onRemove}
                  density="holgada"
                />
              ))}
            </ul>
          )}
        </div>

        {/* El pie de un pedido largo es lo que más se mira: total grande y el
            cobro a la derecha, donde cae el pulgar en una tablet apaisada. */}
        <div className="grid gap-3 border-t border-borde-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
          <Totals
            discountTotal={pos.discountTotal}
            taxTotal={pos.taxTotal}
            discount={pos.discount}
            note={pos.note}
            pieces={pos.pieces}
            total={pos.total}
            isCalculating={pos.isTotalCalculating}
            errorMessage={pos.totalError}
            onRetry={pos.onRetryTotal}
            size="lg"
          />
          <CartActions
            hasLines={hasLines}
            isBusy={pos.isBusy}
            isChargeBlocked={pos.isTotalPending}
            discount={pos.discount}
            note={pos.note}
            onDiscount={pos.onDiscount}
            onNote={pos.onNote}
            onCharge={pos.onCharge}
            onClear={pos.onClear}
            size="lg"
          />
        </div>
      </section>

      {/* ─── El catálogo, en columna estrecha ───────────────────────────── */}
      <aside
        className="flex min-h-0 flex-col border-borde bg-fondo lg:border-l"
        aria-label="Catálogo"
      >
        <div className="grid gap-2 border-b border-borde-2 bg-superficie px-3 py-2.5">
          <SearchBar
            value={pos.search}
            onChange={pos.onSearch}
            onScan={pos.onScan}
            inputRef={pos.searchRef}
          />
          <CategoryChips
            categories={pos.categories}
            value={pos.categoryUuid}
            onChange={pos.onCategory}
          />
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto ${
            pos.isCatalogLoading ? "opacity-60 transition-opacity" : ""
          }`}
          aria-busy={pos.isCatalogLoading}
        >
          {pos.items.length === 0 && !pos.isCatalogLoading ? (
            <p className="px-4 py-10 text-center text-sm text-tenue">
              No hay productos con esa búsqueda.
            </p>
          ) : (
            <ul>
              {pos.items.map((item) => (
                <ProductRow
                  allowsNegativeStock={pos.allowsNegativeStock}
                  key={item.variantUuid}
                  item={item}
                  inCart={pos.inCart[item.variantUuid] ?? 0}
                  isDark={isDark}
                  onAdd={pos.onAdd}
                />
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
};

export default TemplateCartFirst;
