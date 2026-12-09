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
 * Lista rápida — para catálogos largos.
 *
 * La rejilla de retratos se lee bien con veinte productos y estorba con
 * trescientos: obliga a desplazar para encontrar lo que un renglón de texto
 * habría mostrado de una. Esta plantilla cambia las tarjetas por **filas
 * densas** —nombre, código, existencia y precio en una línea— y sube el
 * buscador a lo ancho de la pantalla, que es por donde de verdad se llega al
 * producto cuando hay muchos.
 *
 * Cabe casi el triple de referencias por pantalla. A cambio se pierde el
 * reconocimiento visual: quien no se sabe el catálogo va más lento acá que con
 * la rejilla.
 */
const TemplateList = (pos: PosLayoutProps) => {
  const isDark = useDarkTheme();
  const hasLines = pos.lines.length > 0;

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* ─── El catálogo, en lista ──────────────────────────────────────── */}
      <section className="flex min-h-0 flex-col bg-fondo" aria-label="Catálogo">
        <div className="grid gap-2 border-b border-borde-2 bg-superficie px-3.5 py-2.5">
          <SearchBar
            value={pos.search}
            onChange={pos.onSearch}
            onScan={pos.onScan}
            inputRef={pos.searchRef}
            size="lg"
            placeholder="Buscar por nombre o código, o escanear…"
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
            <p className="px-6 py-14 text-center text-sm text-tenue">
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
      </section>

      {/* ─── El carrito ─────────────────────────────────────────────────── */}
      <aside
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
        className="flex min-h-0 flex-col overflow-y-auto border-borde bg-superficie lg:overflow-visible lg:border-l"
        aria-label="Carrito"
      >
        <div className="flex items-center gap-2 border-b border-borde-2 px-3.5 py-2">
          <h2 className="text-[15px] font-bold text-texto">Carrito</h2>
          <div className="ml-auto">
            <ParkControls
              hasLines={hasLines}
              isBusy={pos.isBusy}
              parkedCount={pos.parkedCount}
              onPark={pos.onPark}
              onViewParked={pos.onViewParked}
            />
          </div>
        </div>

        <div className="border-b border-borde-2 px-3.5 py-2.5">
          <CustomerPicker
            customers={pos.customers}
            value={pos.customerUuid}
            onChange={pos.onCustomer}
          />
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          {!hasLines ? (
            <EmptyCart hint="Buscá el producto por nombre o código y tocá la fila." />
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
                />
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-3 border-t border-borde-2 bg-superficie-2 px-3.5 py-3">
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
          />
        </div>
      </aside>
    </div>
  );
};

export default TemplateList;
