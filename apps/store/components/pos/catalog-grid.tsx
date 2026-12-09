"use client";

import React from "react";
import type { CatalogItem } from "@nicore/data";
import { PackageSearch, Plus, Search } from "lucide-react";

import useDarkTheme from "@/hooks/useDarkTheme";
import { formatCordobas, formatQuantity, portraitOf } from "@/lib/pos-visual";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  items: CatalogItem[];
  /** Cuántas unidades de cada variante hay ya en el carrito. */
  inCart: Record<string, number>;
  /** Si la tienda deja vender lo que no tiene. */
  allowsNegativeStock: boolean;
  categories: Array<{ uuid: string; name: string }>;
  categoryUuid: string;
  onCategory: (uuid: string) => void;
  search: string;
  onSearch: (text: string) => void;
  /** El Enter del lector: resuelve exacto y al instante. */
  onScan: () => void;
  onAdd: (item: CatalogItem) => void;
  isLoading: boolean;
  searchRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * Retrato de la variante: glifo de su familia sobre su tinte.
 *
 * El tema llega por prop en vez de leerse aquí: en la rejilla hay decenas de
 * retratos y no hacen falta decenas de suscripciones al mismo `matchMedia`.
 */
const Portrait = ({
  categoryName,
  isDark,
}: {
  categoryName: string;
  isDark: boolean;
}) => {
  const { glyph, background, ink } = portraitOf(categoryName, isDark);

  return (
    <span
      aria-hidden="true"
      className="grid aspect-[5/4] place-items-center rounded-campo"
      style={{ background, color: ink }}
    >
      <svg
        width="34"
        height="34"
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

/**
 * La rejilla de productos.
 *
 * **El buscador y el lector comparten campo pero no comportamiento.** El lector
 * escribe trece caracteres en milisegundos y termina con Enter: ahí se resuelve
 * exacto y se agrega sin pasar por la rejilla. Escribir un nombre a mano filtra
 * mientras se teclea. Meterle retardo al escaneo es metérselo a cada producto
 * de la cola.
 */
const CatalogGrid = ({
  items,
  inCart,
  allowsNegativeStock,
  categories,
  categoryUuid,
  onCategory,
  search,
  onSearch,
  onScan,
  onAdd,
  isLoading,
  searchRef,
}: Props) => {
  const isDark = useDarkTheme();

  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label="Catálogo">
      <div className="grid gap-2.5 border-b border-borde-2 bg-superficie p-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative min-w-0">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
          />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              onScan();
            }}
            autoComplete="off"
            spellCheck={false}
            placeholder="Buscar producto, SKU o código de barras…"
            aria-label="Buscar producto, SKU o código de barras"
            className="h-12 w-full rounded-campo border border-borde bg-superficie pr-3 pl-11 text-base text-texto shadow-sm placeholder:text-tenue-2 focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          />
        </div>

        <div className="relative">
          <select
            value={categoryUuid}
            onChange={(e) => onCategory(e.target.value)}
            aria-label="Filtrar por categoría"
            className="h-12 w-full appearance-none rounded-campo border border-borde bg-superficie pr-9 pl-3.5 text-[15px] text-texto shadow-sm focus:border-violeta focus:outline-none focus:ring-3 focus:ring-violeta-suave"
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.uuid} value={c.uuid}>
                {c.name}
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
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-tenue"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>

      <div
        className={`grid min-h-0 flex-1 auto-rows-min gap-2.5 overflow-y-auto bg-fondo p-3.5 pb-32 transition-opacity sm:pb-6 ${
          isLoading ? "opacity-60" : ""
        }`}
        style={{ gridTemplateColumns: "repeat(auto-fill,minmax(148px,1fr))" }}
        aria-busy={isLoading}
      >
        {items.length === 0 && !isLoading ? (
          <div className="col-span-full px-4 py-14 text-center text-tenue">
            <span className="mx-auto mb-3 grid h-11.5 w-11.5 place-items-center rounded-full bg-superficie-2 text-tenue">
              <PackageSearch size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="text-base font-semibold tracking-tight text-texto">
              No hay nada con eso
            </p>
            <p className="mx-auto mt-1 max-w-[46ch] text-[13.3px]">
              Probá con otra palabra, o volvé a “Todas las categorías”.
            </p>
          </div>
        ) : null}

        {items.map((item) => {
          const inCartQty = inCart[item.variantUuid] ?? 0;
          const isOut = item.stock <= 0;
          /**
           * Ya no cabe ni una más.
           *
           * `isOut` estaba calculado y solo servía para pintar la etiqueta
           * «Agotado»: la baldosa seguía siendo un botón y un producto sin
           * existencia se podía agregar igual. Ahora apaga el botón, y lo mismo
           * cuando en el carrito ya está todo lo que hay.
           */
          const sinMas = !allowsNegativeStock && inCartQty >= item.stock;

          return (
            <button
              key={item.variantUuid}
              type="button"
              onClick={() => onAdd(item)}
              disabled={sinMas}
              aria-label={
                sinMas
                  ? `${item.productName}: no queda para agregar`
                  : `Agregar ${item.productName}, ${formatCordobas(item.price)}`
              }
              className={`group relative flex flex-col gap-2 min-h-[148px] rounded-tarjeta border border-borde bg-superficie p-2.5 text-left shadow-sm transition-[border-color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                sinMas
                  ? "cursor-not-allowed opacity-55"
                  : "hover:border-violeta-linea hover:shadow-md active:scale-[.985] active:border-violeta"
              }`}
            >
              {inCartQty > 0 ? (
                <span className="cifra absolute top-2 right-2 z-10 grid h-6.5 min-w-6.5 place-items-center rounded-full bg-violeta px-2 text-[13px] font-bold text-sobre-violeta shadow-md">
                  {formatQuantity(inCartQty)}
                </span>
              ) : null}

              <Portrait categoryName={item.categoryName} isDark={isDark} />

              <TruncatedText
                lines={2}
                isFocusable={false}
                className="min-h-[2.6em] text-[13.5px] leading-tight font-semibold text-texto"
              >
                {item.productName}
                {item.variantName ? (
                  <span className="text-tenue"> · {item.variantName}</span>
                ) : null}
              </TruncatedText>

              <span className="flex items-center justify-between gap-2">
                <span className="cifra text-base font-bold tracking-[-0.02em] text-texto">
                  {formatCordobas(item.price)}
                </span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-campo bg-violeta-suave text-violeta-texto group-hover:bg-violeta group-hover:text-sobre-violeta">
                  <Plus size={18} aria-hidden="true" />
                </span>
              </span>

              {/* La existencia solo aparece cuando importa. Un "quedan 87" en
                  cada baldosa es ruido; un "quedan 2" cambia la venta. */}
              {isOut ? (
                <span className="text-[11px] font-bold text-error-texto">
                  Agotado
                </span>
              ) : sinMas ? (
                <span className="text-[11px] font-bold text-aviso-texto">
                  Ya llevás todo lo que hay
                </span>
              ) : item.stock <= 5 ? (
                <span className="cifra text-[11px] font-bold text-aviso-texto">
                  Quedan {formatQuantity(item.stock)} {item.unit}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default CatalogGrid;
