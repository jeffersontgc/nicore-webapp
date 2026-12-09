"use client";

import React from "react";
import type { CatalogItem } from "@nicore/data";

import {
  CartActions,
  CartLineRow,
  CustomerPicker,
  EmptyCart,
  ParkControls,
  Portrait,
  SearchBar,
  Totals,
  stockNote,
  useDarkTheme,
} from "@/components/pos/templates/parts";
import type { PosLayoutProps } from "@/components/pos/templates/types";
import Money from "@/components/ui/money";
import TruncatedText from "@/components/ui/truncated-text";

/** Cuántos favoritos caben sin obligar a desplazar en una tablet. */
const FAVORITES = 12;

/**
 * Mostrador — para pulpería y venta repetida.
 *
 * En un negocio de barrio el ochenta por ciento de las ventas son los mismos
 * veinte productos, y buscarlos uno por uno es trabajo inventado. Esta
 * plantilla los pone **fijos y grandes en la pantalla**: botones de 96 px con
 * el precio encima, que se tocan sin mirar.
 *
 * Los favoritos son, hoy, los primeros del catálogo tal como llegan ordenados.
 * No hay todavía forma de fijarlos a mano —haría falta guardarlos por tienda—,
 * y decirlo es mejor que dar a entender que el orden lo eligió alguien.
 *
 * El buscador sigue arriba para lo que no está en la lista, y el cobro es un
 * botón enorme al pie: en un mostrador con cola, lo que se optimiza es el
 * gesto que se repite doscientas veces al día.
 */
const TemplateCounter = (pos: PosLayoutProps) => {
  const isDark = useDarkTheme();
  const hasLines = pos.lines.length > 0;

  /** Con búsqueda activa mandan los resultados; sin ella, los favoritos. */
  const buscando = pos.search.trim().length > 0;
  const visibles: CatalogItem[] = buscando
    ? pos.items
    : pos.items.slice(0, FAVORITES);

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* ─── Los favoritos ──────────────────────────────────────────────── */}
      <section
        className="flex min-h-0 flex-col bg-fondo"
        aria-label="Productos"
      >
        <div className="border-b border-borde-2 bg-superficie px-3.5 py-2.5">
          <SearchBar
            value={pos.search}
            onChange={pos.onSearch}
            onScan={pos.onScan}
            inputRef={pos.searchRef}
            size="lg"
            placeholder="Buscar lo que no está a la vista…"
          />
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto p-3 ${
            pos.isCatalogLoading ? "opacity-60 transition-opacity" : ""
          }`}
          aria-busy={pos.isCatalogLoading}
        >
          {!buscando ? (
            <h2 className="mb-2.5 px-1 text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
              Lo que más se vende
            </h2>
          ) : null}

          {visibles.length === 0 && !pos.isCatalogLoading ? (
            <p className="px-6 py-14 text-center text-sm text-tenue">
              No hay productos con esa búsqueda.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {visibles.map((item) => {
                const nota = stockNote(item.stock);
                const enCarrito = pos.inCart[item.variantUuid] ?? 0;
                const sinMas =
                  !pos.allowsNegativeStock && enCarrito >= item.stock;

                return (
                  <button
                    key={item.variantUuid}
                    type="button"
                    onClick={() => pos.onAdd(item)}
                    disabled={sinMas}
                    aria-label={
                      sinMas
                        ? `${item.productName}: no queda para agregar`
                        : undefined
                    }
                    className={`relative flex h-24 flex-col justify-between rounded-tarjeta border border-borde bg-superficie p-3 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      sinMas
                        ? "cursor-not-allowed opacity-55"
                        : "hover:border-violeta-linea hover:shadow-md active:border-violeta active:bg-violeta-suave"
                    }`}
                  >
                    {enCarrito > 0 ? (
                      <b className="cifra absolute top-2 right-2 grid h-6 min-w-6 place-items-center rounded-full bg-violeta px-1.5 text-xs text-sobre-violeta">
                        {enCarrito}
                      </b>
                    ) : null}

                    <span className="flex items-start gap-2">
                      <Portrait
                        categoryName={item.categoryName}
                        isDark={isDark}
                        size={26}
                        radius="rounded-r1"
                      />
                      <span className="min-w-0 pr-6">
                        <TruncatedText
                          lines={2}
                          isFocusable={false}
                          className="text-[13.5px] leading-tight font-medium text-texto"
                        >
                          {item.productName}
                        </TruncatedText>
                      </span>
                    </span>

                    <span className="flex items-baseline justify-between gap-2">
                      <b className="cifra text-[17px] font-bold text-texto">
                        <Money amount={item.price} />
                      </b>
                      {nota ? (
                        <span className={`text-[11px] font-bold ${nota.tone}`}>
                          {nota.text}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!buscando && pos.items.length > FAVORITES ? (
            <p className="mt-3 px-1 text-[12.5px] text-tenue">
              Estos son los primeros del catálogo. Para el resto, usá el
              buscador de arriba.
            </p>
          ) : null}
        </div>
      </section>

      {/* ─── El carrito, con el cobro enorme ────────────────────────────── */}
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
            size="lg"
          />
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          {!hasLines ? (
            <EmptyCart hint="Tocá uno de los productos grandes de la izquierda." />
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

        <div className="grid gap-2 border-t border-borde-2 px-3.5 py-3">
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
      </aside>
    </div>
  );
};

export default TemplateCounter;
