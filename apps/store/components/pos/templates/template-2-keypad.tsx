"use client";

import React from "react";
import { Delete, ScanLine } from "lucide-react";

import {
  CartActions,
  CartLineRow,
  CustomerPicker,
  EmptyCart,
  ParkControls,
  ProductRow,
  SearchBar,
  Totals,
  useDarkTheme,
} from "@/components/pos/templates/parts";
import type { PosLayoutProps } from "@/components/pos/templates/types";

/** Las teclas, en el orden de una calculadora. */
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", ""];

/**
 * Teclado — para mostrador con lector y códigos de memoria.
 *
 * En una ferretería el cajero no busca "martillo": teclea `1042` o pasa el
 * lector. Esta plantilla pone el **código en el centro**, con teclas grandes
 * para marcarlo sin mirar y Enter para resolverlo. La lista de resultados va
 * debajo y solo aparece cuando el código no es exacto.
 *
 * El teclado en pantalla no compite con el lector: los dos escriben en el mismo
 * campo, y `Enter` —la tecla con la que termina cada lectura— resuelve. Quien
 * tiene lector no lo toca nunca; quien no lo tiene, no necesita teclado físico.
 *
 * A cambio, es la peor plantilla para descubrir productos: sin saber el código
 * no hay atajo, y hay que escribir el nombre igual.
 */
const TemplateKeypad = (pos: PosLayoutProps) => {
  const isDark = useDarkTheme();
  const hasLines = pos.lines.length > 0;

  /** Teclear en pantalla escribe en el mismo campo que el lector. */
  const press = React.useCallback(
    (key: string): void => {
      pos.onSearch(pos.search + key);
      pos.searchRef.current?.focus();
    },
    [pos],
  );

  const backspace = (): void => {
    pos.onSearch(pos.search.slice(0, -1));
    pos.searchRef.current?.focus();
  };

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      {/* ─── El teclado y el código ─────────────────────────────────────── */}
      <section
        className="flex min-h-0 flex-col gap-3 border-borde bg-superficie p-3.5 lg:border-r"
        aria-label="Marcar un código"
      >
        <div className="flex items-center gap-2">
          <SearchBar
            value={pos.search}
            onChange={pos.onSearch}
            onScan={pos.onScan}
            inputRef={pos.searchRef}
            size="lg"
            placeholder="Código o nombre"
          />
          <button
            type="button"
            onClick={pos.onScan}
            aria-label="Resolver el código marcado"
            className="grid h-14 w-14 shrink-0 place-items-center rounded-campo bg-violeta text-sobre-violeta shadow-sm transition-colors hover:bg-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <ScanLine size={22} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {KEYS.map((key, index) =>
            key === "" && index === 9 ? (
              <button
                key="borrar"
                type="button"
                onClick={backspace}
                aria-label="Borrar el último dígito"
                className="grid h-16 place-items-center rounded-campo border border-borde bg-superficie text-texto-2 shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 active:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <Delete size={22} aria-hidden="true" />
              </button>
            ) : key === "" ? (
              <button
                key="limpiar"
                type="button"
                onClick={() => {
                  pos.onSearch("");
                  pos.searchRef.current?.focus();
                }}
                className="grid h-16 place-items-center rounded-campo border border-borde bg-superficie text-sm font-semibold text-texto-2 shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 active:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                Limpiar
              </button>
            ) : (
              <button
                key={key}
                type="button"
                onClick={() => press(key)}
                className="cifra grid h-16 place-items-center rounded-campo border border-borde bg-superficie text-2xl font-bold text-texto shadow-sm transition-colors hover:border-borde-3 hover:bg-superficie-2 active:border-violeta active:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                {key}
              </button>
            ),
          )}
        </div>

        {/* Los resultados solo cuando hacen falta: con el código exacto, el
            producto entra al carrito y esta lista no llega a verse. */}
        {pos.search.trim() ? (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-tarjeta border border-borde shadow-sm">
            {pos.items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-tenue">
                Ningún producto con ese código.
              </p>
            ) : (
              <ul>
                {pos.items.slice(0, 12).map((item) => (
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
        ) : (
          <p className="mt-auto rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] leading-relaxed text-tenue">
            Marcá el código y tocá el botón, o pasá el lector: termina en Enter
            y el producto entra solo.
          </p>
        )}
      </section>

      {/* ─── El carrito, a lo ancho ─────────────────────────────────────── */}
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
        className="flex min-h-0 flex-col overflow-y-auto bg-fondo lg:overflow-visible"
        aria-label="Carrito"
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-borde-2 bg-superficie px-3.5 py-2">
          <h2 className="text-[15px] font-bold text-texto">Carrito</h2>
          <div className="ml-auto flex items-center gap-2">
            <div className="w-52">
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

        <div className="min-h-0 flex-1 bg-superficie lg:overflow-y-auto">
          {!hasLines ? (
            <EmptyCart hint="Marcá un código en el teclado, o pasá el lector." />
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

        <div className="grid gap-3 border-t border-borde-2 bg-superficie px-3.5 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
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
          />
        </div>
      </aside>
    </div>
  );
};

export default TemplateKeypad;
