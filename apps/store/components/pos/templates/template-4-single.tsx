"use client";

import React from "react";
import { ChevronDown, ShoppingCart } from "lucide-react";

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
import Money from "@/components/ui/money";
import { formatQuantity } from "@/lib/pos-visual";

/**
 * Una columna — para tablet vertical o teléfono.
 *
 * Las otras cinco parten la pantalla en dos, y en vertical eso deja dos
 * columnas estrechas donde ninguna sirve. Esta usa **todo el ancho para el
 * catálogo** y guarda el carrito en una barra inferior que se despliega al
 * tocarla.
 *
 * La barra siempre enseña lo que importa sin abrirse —cuántos artículos y
 * cuánto van— porque un carrito escondido del que no se ve el total es un
 * carrito en el que nadie confía. Y el botón de cobrar vive en esa barra, al
 * alcance del pulgar, no arriba.
 */
const TemplateSingle = (pos: PosLayoutProps) => {
  const isDark = useDarkTheme();
  const hasLines = pos.lines.length > 0;
  const [wantsOpen, setWantsOpen] = React.useState<boolean>(false);

  /**
   * Con el carrito vacío no hay nada que desplegar.
   *
   * Se deriva en vez de apagarse en un efecto: un `setState` dentro de un
   * efecto es un render en cascada, y acá la respuesta ya está en los datos
   * —sin líneas, cerrada—.
   */
  const isOpen = wantsOpen && hasLines;
  const setIsOpen = setWantsOpen;

  return (
    <div className="relative flex min-h-0 flex-col bg-fondo">
      {/* ─── El catálogo, a todo lo ancho ───────────────────────────────── */}
      <div className="grid gap-2 border-b border-borde-2 bg-superficie px-3.5 py-2.5">
        <SearchBar
          value={pos.search}
          onChange={pos.onSearch}
          onScan={pos.onScan}
          inputRef={pos.searchRef}
          size="lg"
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
        // Deja sitio a la barra del carrito para que la última fila no quede
        // debajo de ella y sin poder tocarse. El número sigue al alto cerrado
        // de la hoja (`max-h-44`), no a un valor suelto.
        style={{ paddingBottom: hasLines ? 184 : 16 }}
      >
        {pos.items.length === 0 && !pos.isCatalogLoading ? (
          <p className="px-6 py-14 text-center text-sm text-tenue">
            No hay productos con esa búsqueda.
          </p>
        ) : (
          <ul className="bg-superficie">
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

      {/* ─── La hoja del carrito ────────────────────────────────────────── */}
      {hasLines ? (
        <>
          {/* El velo cierra tocando fuera, que es como se cierra una hoja. */}
          {isOpen ? (
            <button
              type="button"
              aria-label="Cerrar el carrito"
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 z-10 bg-velo"
            />
          ) : null}

          <section
            aria-label="Carrito"
            /*
             * `overflow-hidden` no es decorativo: sin él, lo que no cabe en el
             * alto de la hoja **se dibuja fuera de la pantalla** en vez de
             * recortarse, y el botón de cobrar terminaba a 57 px por debajo del
             * borde inferior, invisible e intocable.
             *
             * Y el alto cerrado tiene que caber de verdad: la cabecera mide
             * 96 px y el cobro otros 68, así que 176 y no 96.
             */
            className={`absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-tarjeta border-t border-borde-2 bg-superficie shadow-xl transition-[max-height] duration-200 ${
              isOpen ? "max-h-[78%]" : "max-h-44"
            }`}
          >
            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              aria-expanded={isOpen}
              className="flex h-24 shrink-0 items-center gap-3 px-4 text-left transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta"
            >
              <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violeta-suave text-violeta-texto">
                <ShoppingCart size={20} aria-hidden="true" />
                <b className="cifra absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-violeta px-1 text-[11px] text-sobre-violeta">
                  {formatQuantity(pos.pieces)}
                </b>
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-tenue">
                  {isOpen ? "Tocá para cerrar" : "Tocá para ver el carrito"}
                </span>
                <b className="cifra block text-[30px] leading-tight font-bold tracking-[-0.034em] whitespace-nowrap text-texto">
                  <Money amount={pos.total} />
                </b>
              </span>

              <ChevronDown
                size={22}
                aria-hidden="true"
                className={`shrink-0 text-tenue transition-transform duration-200 ${
                  isOpen ? "" : "rotate-180"
                }`}
              />
            </button>

            {isOpen ? (
              <>
                <div className="border-t border-borde-2 px-3.5 py-2.5">
                  <CustomerPicker
                    customers={pos.customers}
                    value={pos.customerUuid}
                    onChange={pos.onCustomer}
                    size="lg"
                  />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {pos.lines.length === 0 ? (
                    <EmptyCart hint="Tocá un producto de la lista." />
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

                <div className="grid gap-2 border-t border-borde-2 px-3.5 py-2.5">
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
                  <ParkControls
                    hasLines={hasLines}
                    isBusy={pos.isBusy}
                    parkedCount={pos.parkedCount}
                    onPark={pos.onPark}
                    onViewParked={pos.onViewParked}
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
              </>
            ) : (
              /* Cerrada, el cobro sigue a un toque: es el gesto más frecuente
                 y no debe costar abrir la hoja primero. */
              <div className="px-3.5 pb-3">
                <button
                  type="button"
                  onClick={pos.onCharge}
                  disabled={pos.isBusy || pos.isTotalPending}
                  className="grid h-14 w-full place-items-center rounded-campo bg-violeta text-lg font-semibold text-sobre-violeta shadow-sm transition-colors hover:bg-violeta-hondo disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  Cobrar
                </button>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
};

export default TemplateSingle;
