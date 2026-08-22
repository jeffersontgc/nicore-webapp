"use client";

import React from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  CornerDownLeft,
  Package,
  Receipt,
  Search,
  User,
} from "lucide-react";

import Scroller from "@/components/ui/scroller";
import { ALL_NAV_ITEMS, type IconComponent } from "@/components/layout/nav";

type ResultKind = "client" | "product" | "sale" | "module";

interface Result {
  id: string;
  kind: ResultKind;
  label: string;
  /** Lo que hace falta saber sin abrir el resultado. */
  detail: string;
  /** Cifra a la derecha. Va con `tabular-nums`. */
  amount?: string;
  icon: IconComponent;
}

const GROUP_TITLE: Record<ResultKind, string> = {
  client: "Clientes",
  product: "Productos",
  sale: "Ventas",
  module: "Ir a",
};

/** Orden de lectura: primero lo que se busca, al final la navegación. */
const GROUP_ORDER: ResultKind[] = ["client", "product", "sale", "module"];

/**
 * Datos de ejemplo. **Pendiente**: sustituirlos por una consulta al backend con
 * `useDebounce`, como la del console. La forma del componente ya es la
 * definitiva; solo cambia de dónde salen las filas.
 */
const CLIENTS: Result[] = [
  {
    id: "c1",
    kind: "client",
    label: "Doña Marta S.",
    detail: "Fiado vencido hace 12 días",
    amount: "C$ 1,240.00",
    icon: User,
  },
  {
    id: "c2",
    kind: "client",
    label: "Ferretería El Sol",
    detail: "Al día · 18 compras",
    amount: "C$ 0.00",
    icon: User,
  },
  {
    id: "c3",
    kind: "client",
    label: "Chepita López",
    detail: "Fiado al día",
    amount: "C$ 380.00",
    icon: User,
  },
];

const PRODUCTS: Result[] = [
  {
    id: "p1",
    kind: "product",
    label: "Margarina La Perfecta 200 g",
    detail: "24 en existencia",
    amount: "C$ 38.00",
    icon: Package,
  },
  {
    id: "p2",
    kind: "product",
    label: "Arroz San Francisco lb",
    detail: "Se vende por peso",
    amount: "C$ 22.50",
    icon: Package,
  },
  {
    id: "p3",
    kind: "product",
    label: "Tornillo 3/8 galvanizado",
    detail: "Quedan 6 · bajo mínimo",
    amount: "C$ 4.00",
    icon: Package,
  },
];

const SALES: Result[] = [
  {
    id: "s1",
    kind: "sale",
    label: "Venta 0411",
    detail: "Doña Marta · hoy 14:18",
    amount: "C$ 380.50",
    icon: Receipt,
  },
  {
    id: "s2",
    kind: "sale",
    label: "Venta 0410",
    detail: "Ferretería El Sol · hoy 13:55",
    amount: "C$ 6,420.00",
    icon: Receipt,
  },
];

const MODULES: Result[] = ALL_NAV_ITEMS.map((item) => ({
  id: "m-" + item.href,
  kind: "module" as const,
  label: item.label,
  detail: "Módulo",
  icon: item.icon,
}));

const EVERYTHING: Result[] = [...CLIENTS, ...PRODUCTS, ...SALES, ...MODULES];

/** Sin acentos y en minúscula: nadie escribe "Doña" con la eñe al buscar. */
const normalize = (value: string): string =>
  value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Búsqueda global de la aplicación.
 *
 * Sustituye al campo de texto que vivía en la barra superior, que tenía tres
 * problemas: **desaparecía por debajo de 900 px** —o sea, no existía en la
 * tableta, que es el aparato del mostrador—, flotaba junto al timbre sin
 * anclarse a nada, y decía "producto o cliente" cuando en esta aplicación
 * también se busca una venta, un proveedor y el módulo al que ir.
 *
 * Una paleta lo arregla de raíz: **el disparador es un botón, no un campo**, así
 * que mide lo mismo en cualquier pantalla y cabe siempre; y la lista de
 * resultados tiene sitio para agrupar por tipo, que es lo que un campo de una
 * línea nunca pudo hacer.
 *
 * Se abre con `Ctrl/⌘ + K` y también con el botón, porque atajo sin botón es un
 * secreto: quien no lo sepa no lo descubre nunca.
 */
const CommandPalette = () => {
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [query, setQuery] = React.useState<string>("");
  const [highlighted, setHighlighted] = React.useState<number>(0);

  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const listRef = React.useRef<HTMLDivElement | null>(null);

  /**
   * Sin texto se enseña un arranque útil en vez de una lista vacía: lo que un
   * dueño abre a media mañana, más los módulos.
   */
  const results: Result[] = React.useMemo(() => {
    const term = normalize(query.trim());

    if (!term) {
      return [CLIENTS[0], PRODUCTS[2], ...MODULES.slice(0, 4)];
    }

    return EVERYTHING.filter(
      (item) =>
        normalize(item.label).includes(term) ||
        normalize(item.detail).includes(term),
    ).slice(0, 12);
  }, [query]);

  // Agrupado para pintar, pero el recorrido con flechas es sobre la lista
  // plana: si no, bajar de un grupo a otro exigiría dos pulsaciones.
  const groups = GROUP_ORDER.map((kind) => ({
    kind,
    items: results.filter((r) => r.kind === kind),
  })).filter((g) => g.items.length > 0);

  const close = React.useCallback((): void => {
    setIsOpen(false);
    setQuery("");
    setHighlighted(0);
  }, []);

  /** `Ctrl/⌘ + K` en cualquier parte de la aplicación. */
  React.useEffect((): (() => void) => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // El foco entra al campo al abrir; sin esto habría que tocarlo, que es
  // justo el gesto que la paleta ahorra.
  React.useEffect((): void => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((index) => {
        const next = (index + step + results.length) % results.length;
        listRef.current
          ?.querySelectorAll("[data-row]")
          [next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
      return;
    }

    if (event.key === "Enter" && results[highlighted]) {
      event.preventDefault();
      close();
    }
  };

  let flatIndex = -1;

  return (
    <>
      {/* Disparador. Es un botón y no un campo: mide lo mismo en cualquier
          pantalla, así que no hay que esconderlo en la tableta. */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex h-10 min-w-0 items-center gap-2 rounded-campo border border-borde-armazon bg-armazon-2 px-3 text-sm text-armazon-tenue transition-colors hover:border-sobre-armazon/40 hover:text-sobre-armazon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sobre-armazon sm:w-56 md:w-64"
      >
        <Search size={16} aria-hidden="true" className="shrink-0" />
        <span className="truncate">Buscar</span>
        {/* El atajo solo donde hay teclado. En una tableta sería ruido. */}
        <kbd className="ml-auto hidden shrink-0 rounded border border-borde-armazon px-1.5 py-0.5 font-sans text-[11px] font-semibold text-armazon-tenue lg:inline">
          Ctrl K
        </kbd>
      </button>

      {/* La capa se monta en `document.body`, no donde vive el botón.
          Es obligatorio: el botón está dentro de una cabecera con
          `backdrop-blur`, y `backdrop-filter` **crea bloque contenedor para los
          descendientes `fixed`**. Sin el portal, `inset-0` se resolvía contra la
          cabecera y el fondo oscurecido cubría solo esa franja de 52 px: se veía
          casi bien, pero pulsar fuera no cerraba nada. Lo mismo haría un
          `transform` o un `filter` en cualquier ancestro.

          No hace falta un indicador de "ya montó": la capa solo aparece cuando
          `isOpen` pasa a true, y eso solo ocurre desde un clic o una tecla. En
          el servidor siempre sale `null`, así que la hidratación cuadra sola. */}
      {!isOpen
        ? null
        : createPortal(
            <div
              className="fixed inset-0 z-50 flex items-start justify-center bg-indigo/50 p-4 backdrop-blur-sm sm:p-8"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) close();
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Buscar en la tienda"
                onKeyDown={handleKeyDown}
                className="w-full max-w-xl overflow-hidden rounded-modal border border-borde bg-superficie shadow-xl motion-safe:animate-[auth-in_180ms_ease-out]"
              >
                <div className="flex items-center gap-3 border-b border-borde px-4">
                  <Search
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-tenue"
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setHighlighted(0);
                    }}
                    placeholder="Cliente, producto, número de venta…"
                    aria-label="Qué buscás"
                    className="h-14 flex-1 bg-transparent text-base text-texto placeholder:text-tenue/70 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={close}
                    className="shrink-0 rounded border border-borde px-1.5 py-0.5 text-[11px] font-semibold text-tenue transition-colors hover:text-texto"
                  >
                    Esc
                  </button>
                </div>

                <Scroller tone="light" className="max-h-[22rem]">
                  <div ref={listRef} className="p-2">
                    {results.length === 0 ? (
                      <p className="px-3 py-8 text-center text-sm text-tenue">
                        Nada con «{query.trim()}». Probá con parte del nombre o
                        el código.
                      </p>
                    ) : (
                      groups.map((group) => (
                        <div key={group.kind} className="mb-1 last:mb-0">
                          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.07em] text-tenue uppercase">
                            {GROUP_TITLE[group.kind]}
                          </p>

                          {group.items.map((item) => {
                            flatIndex += 1;
                            const index = flatIndex;
                            const isOn = index === highlighted;
                            const Icon = item.icon;

                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-row
                                onMouseMove={() => setHighlighted(index)}
                                onClick={close}
                                className={`flex h-12 w-full items-center gap-3 rounded-campo px-3 text-left transition-colors ${
                                  isOn ? "bg-violeta-suave" : ""
                                }`}
                              >
                                <Icon
                                  size={17}
                                  aria-hidden="true"
                                  className={`shrink-0 ${isOn ? "text-violeta-texto" : "text-tenue"}`}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-texto">
                                    {item.label}
                                  </span>
                                  <span className="block truncate text-xs text-tenue">
                                    {item.detail}
                                  </span>
                                </span>

                                {item.amount ? (
                                  <span className="cifra shrink-0 text-sm font-semibold text-texto">
                                    {item.amount}
                                  </span>
                                ) : (
                                  <ArrowRight
                                    size={15}
                                    aria-hidden="true"
                                    className="shrink-0 text-tenue"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))
                    )}
                  </div>
                </Scroller>

                <div className="flex items-center gap-4 border-t border-borde bg-superficie-2 px-4 py-2.5 text-[11px] text-tenue">
                  <span className="flex items-center gap-1.5">
                    <CornerDownLeft size={13} aria-hidden="true" />
                    abrir
                  </span>
                  <span>↑ ↓ moverse</span>
                  <span className="ml-auto hidden sm:inline">
                    También acepta el código del lector
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )}
    </>
  );
};

export default CommandPalette;
