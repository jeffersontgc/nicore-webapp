"use client";

import React from "react";
import { fetchStock, type InventoryStockRow as StockRow } from "@nicore/data";
import { PackageSearch, Search } from "lucide-react";

import useDebounce from "@/hooks/useDebounce";
import { formatQuantity } from "@/lib/inventory-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  storeUuid: string;
  /** Sucursal cuyo saldo se enseña junto a cada resultado. */
  branchUuid: string;
  /** Variantes que ya están en el documento: no se ofrecen dos veces. */
  chosen: string[];
  onPick: (row: StockRow) => void;
  /** Etiqueta del campo. Cambia según se esté contando o trasladando. */
  label: string;
  placeholder: string;
}

/**
 * El buscador de productos de los documentos de inventario.
 *
 * **Enseña el saldo junto a cada resultado**, y esa columna es la razón de que
 * el buscador exista en vez de un desplegable con el catálogo entero: quien
 * está armando un traslado necesita saber si hay treinta antes de escribir
 * treinta, y quien cuenta necesita ver contra qué está contando.
 *
 * Acepta el lector de códigos igual que el punto de venta: es un campo de texto
 * y el lector es un teclado. Con una sola coincidencia, el Enter la elige.
 */
const VariantPicker = ({
  storeUuid,
  branchUuid,
  chosen,
  onPick,
  label,
  placeholder,
}: Props) => {
  const [search, setSearch] = React.useState<string>("");
  const debounced = useDebounce(search, 300);
  const [results, setResults] = React.useState<StockRow[]>([]);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const term = debounced.trim();

  React.useEffect((): (() => void) => {
    // Sin término no se pide nada **y tampoco se limpia el estado**: vaciarlo
    // aquí sería escribir estado en el cuerpo del efecto. Lo que se ve depende
    // del término, así que con el campo vacío la lista no se pinta aunque el
    // resultado anterior siga en memoria.
    if (!term || !branchUuid) return () => undefined;
    let active = true;

    fetchStock({ storeUuid, branchUuid, search: term, take: 8 })
      .then((page) => {
        if (active) setResults(page.data);
      })
      .catch(() => {
        if (active) setResults([]);
      });

    return (): void => {
      active = false;
    };
  }, [storeUuid, branchUuid, term]);

  const available = term
    ? results.filter((row) => !chosen.includes(row.variantUuid))
    : [];

  const pick = (row: StockRow): void => {
    onPick(row);
    setSearch("");
    setResults([]);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-2">
      <label
        htmlFor="variant-picker"
        className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
      >
        {label}
      </label>

      <div className="relative">
        <Search
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
        />
        <input
          ref={inputRef}
          id="variant-picker"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // Con una sola coincidencia el Enter la agrega: es lo que hace que
            // pasar el lector treinta veces seguidas funcione.
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (available.length === 1) pick(available[0]);
          }}
          placeholder={placeholder}
          className="h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie pr-3 pl-11 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
        />
      </div>

      {term && available.length === 0 ? (
        <p className="flex items-center gap-2 rounded-campo bg-superficie-2 px-3.5 py-3 text-[13px] text-tenue">
          <PackageSearch size={16} aria-hidden="true" />
          No hay nada con eso, o ya está en la lista.
        </p>
      ) : null}

      {available.length > 0 ? (
        <ul className="grid gap-1.5">
          {available.map((row) => (
            <li key={row.variantUuid}>
              <button
                type="button"
                onClick={() => pick(row)}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-campo border border-borde bg-superficie px-3.5 py-2.5 text-left transition-colors hover:border-violeta hover:bg-violeta-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <div className="min-w-0">
                  <TruncatedText className="text-[14.5px] font-medium text-texto">
                    {row.productName}
                    {row.variantName ? (
                      <span className="text-tenue"> · {row.variantName}</span>
                    ) : null}
                  </TruncatedText>
                  <p className="cifra truncate text-xs text-tenue">{row.sku}</p>
                </div>
                <span className="cifra shrink-0 text-sm text-tenue">
                  hay{" "}
                  <b className="font-semibold text-texto">
                    {formatQuantity(row.quantity)}
                  </b>{" "}
                  {row.unit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default VariantPicker;
