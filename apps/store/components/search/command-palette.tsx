"use client";

import React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { globalSearch, type SearchHit, type SearchKind } from "@nicore/data";
import {
  ArrowRight,
  Banknote,
  BookOpen,
  Building2,
  CornerDownLeft,
  Loader2,
  Package,
  Receipt,
  Search,
  ShoppingCart,
  Truck,
  Undo2,
  User,
  Users,
} from "lucide-react";

import Scroller from "@/components/ui/scroller";
import { type IconComponent } from "@/components/layout/nav";
import {
  ACTIONS,
  MODULES,
  normalize,
  SUBPAGES,
  type PaletteEntry,
} from "@/lib/command-palette-items";
import TruncatedText from "@/components/ui/truncated-text";

/** Una fila de la lista, venga del servidor o de la lista local. */
interface Row {
  id: string;
  group: string;
  label: string;
  detail?: string | null;
  extra?: string | null;
  href: string;
  icon: IconComponent;
}

/** El icono y el grupo de cada cosa que puede devolver el servidor. */
const HIT_STYLE: Record<
  SearchKind,
  { group: string; icon: IconComponent }
> = {
  PRODUCT: { group: "Productos", icon: Package },
  CUSTOMER: { group: "Clientes", icon: User },
  SALE: { group: "Ventas", icon: Receipt },
  SALE_RETURN: { group: "Devoluciones", icon: Undo2 },
  PURCHASE: { group: "Compras", icon: ShoppingCart },
  EXPENSE: { group: "Gastos", icon: Banknote },
  DELIVERY: { group: "Entregas", icon: Truck },
  SUPPLIER: { group: "Proveedores", icon: Truck },
  EMPLOYEE: { group: "Personal", icon: Users },
  JOURNAL_ENTRY: { group: "Contabilidad", icon: BookOpen },
  ACCOUNT: { group: "Cuentas contables", icon: Building2 },
};

/** El orden en que se pintan los grupos. Lo de la tienda primero. */
const GROUP_ORDER = [
  "Ir rápido",
  "Productos",
  "Clientes",
  "Ventas",
  "Devoluciones",
  "Compras",
  "Gastos",
  "Entregas",
  "Proveedores",
  "Personal",
  "Contabilidad",
  "Cuentas contables",
  "Pantallas",
];

const toRow = (entry: PaletteEntry, group: string): Row => ({
  id: entry.id,
  group,
  label: entry.label,
  detail: entry.hint,
  href: entry.href,
  icon: entry.icon,
});

/**
 * Búsqueda global de la aplicación: `Ctrl/⌘ + K`.
 *
 * ─── Lo que hace ────────────────────────────────────────────────────────────
 *
 * Tres cosas a la vez, y por eso es una paleta y no un buscador:
 *
 * 1. **Encuentra registros** —productos por nombre, SKU o código de barras;
 *    clientes por nombre, teléfono o cédula; ventas, devoluciones, compras,
 *    gastos, entregas, proveedores, personal, asientos y cuentas contables—
 *    con una sola consulta al servidor.
 * 2. **Lleva a cualquier pantalla**, incluidas las subpáginas: «comprobación»
 *    abre el balance sin pasar por dos menús.
 * 3. **Empieza tareas**: «Nueva venta», «Abrir la caja», «Anotar un gasto».
 *
 * ─── Cómo estaba antes ──────────────────────────────────────────────────────
 *
 * Con tres listas escritas a mano en este mismo archivo —dos clientes, tres
 * productos y dos ventas inventadas— y sin ninguna consulta. Buscaba de verdad
 * sobre datos falsos y, al elegir un resultado, no navegaba a ningún lado.
 *
 * ─── Cómo se pide ───────────────────────────────────────────────────────────
 *
 * Con **250 ms de espera** desde la última tecla y **cancelando la petición
 * anterior**: sin lo segundo, escribir «martillo» lanza ocho consultas y la
 * respuesta de «mar» puede llegar después que la de «martillo» y pisarla, así
 * que la lista enseñaría resultados de un texto que ya no está escrito.
 *
 * Lo local —pantallas y acciones— se filtra **sin esperar al servidor**: son
 * datos que ya están en memoria y hacerlos esperar a la red no tiene sentido.
 */
const CommandPalette = () => {
  const router = useRouter();

  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const [query, setQuery] = React.useState<string>("");
  const [highlighted, setHighlighted] = React.useState<number>(0);
  /**
   * Lo que devolvió el servidor, **junto al texto que lo pidió**.
   *
   * Guardado así y no en tres estados sueltos: al cambiar el texto no hay que
   * limpiar nada dentro del efecto —un `setState` síncrono ahí encadena
   * renders— y además desaparece un fallo sutil, el de enseñar los resultados
   * de «mar» debajo de la palabra «martillo» mientras llega la respuesta buena.
   */
  const [remote, setRemote] = React.useState<{
    term: string;
    hits: SearchHit[];
    tookMs: number;
  } | null>(null);

  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const listRef = React.useRef<HTMLDivElement | null>(null);

  const term = query.trim();

  /** Lo local: pantallas y acciones. Sin red, sin espera. */
  const localRows: Row[] = React.useMemo(() => {
    const text = normalize(term);

    if (!text) {
      // Sin texto, un arranque útil: lo que se abre a media mañana.
      return ACTIONS.slice(0, 4).map((a) => toRow(a, "Ir rápido"));
    }

    const matches = (entry: PaletteEntry): boolean =>
      normalize(entry.label).includes(text) ||
      normalize(entry.keywords).includes(text);

    return [
      ...ACTIONS.filter(matches).map((a) => toRow(a, "Ir rápido")),
      ...SUBPAGES.filter(matches).map((p) => toRow(p, "Pantallas")),
      ...MODULES.filter(matches).map((m) => toRow(m, "Pantallas")),
    ].slice(0, 8);
  }, [term]);

  /**
   * Lo del servidor.
   *
   * El `AbortController` no es un detalle: cancela la petición en vuelo cada
   * vez que cambia el texto, y sin él las respuestas pueden llegar
   * desordenadas y pisar la buena con una vieja.
   */
  React.useEffect((): (() => void) => {
    if (!isOpen || term.length < 2) return () => undefined;

    const controller = new AbortController();
    let alive = true;

    const timer = window.setTimeout(() => {
      void globalSearch(term, controller.signal)
        .then((result) => {
          if (alive) {
            setRemote({ term, hits: result.hits, tookMs: result.tookMs });
          }
        })
        .catch(() => {
          // En silencio: lo local sigue funcionando, y un error rojo dentro de
          // un buscador mientras se teclea molesta más de lo que informa.
          if (alive) setRemote({ term, hits: [], tookMs: 0 });
        });
    }, 250);

    return () => {
      alive = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [isOpen, term]);

  /** Lo cargado solo cuenta si es de este mismo texto. */
  const fresh = remote?.term === term ? remote : null;
  const tookMs = fresh?.tookMs ?? null;
  const isSearching = term.length >= 2 && fresh === null;

  const remoteRows: Row[] = React.useMemo(
    () =>
      (fresh?.hits ?? []).map((hit) => ({
        id: `${hit.kind}-${hit.uuid}`,
        group: HIT_STYLE[hit.kind].group,
        label: hit.label,
        detail: hit.detail,
        extra: hit.extra,
        href: hit.href,
        icon: HIT_STYLE[hit.kind].icon,
      })),
    [fresh],
  );

  const rows: Row[] = React.useMemo(
    () => [...localRows, ...remoteRows],
    [localRows, remoteRows],
  );

  /*
   * El resaltado vuelve al principio cuando cambia la lista.
   *
   * Se deriva de una clave en vez de limpiarse en un efecto: con un `setState`
   * dentro de un efecto, cada respuesta del servidor movería la selección
   * mientras alguien está bajando con las flechas.
   */
  const rowsKey = rows.map((r) => r.id).join("|");
  const [seenKey, setSeenKey] = React.useState<string>("");
  if (rowsKey !== seenKey) {
    setSeenKey(rowsKey);
    setHighlighted(0);
  }

  // Agrupado para pintar, pero el recorrido con flechas es sobre la lista
  // plana: si no, bajar de un grupo a otro exigiría dos pulsaciones.
  const groups = GROUP_ORDER.map((group) => ({
    group,
    items: rows.filter((r) => r.group === group),
  })).filter((g) => g.items.length > 0);

  const close = React.useCallback((): void => {
    setIsOpen(false);
    setQuery("");
    setHighlighted(0);
  }, []);

  const go = React.useCallback(
    (row: Row): void => {
      close();
      router.push(row.href);
    },
    [close, router],
  );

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
      if (rows.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted((index) => {
        const next = (index + step + rows.length) % rows.length;
        listRef.current
          ?.querySelectorAll("[data-row]")
          [next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
      return;
    }

    if (event.key === "Enter" && rows[highlighted]) {
      event.preventDefault();
      go(rows[highlighted]);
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
        aria-label="Buscar"
        className="flex h-9 min-w-0 shrink-0 items-center justify-center gap-2 rounded-campo border border-borde bg-superficie px-0 text-[13px] text-tenue transition-colors hover:border-borde-3 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 sm:w-56 sm:justify-start sm:px-3 md:w-64"
      >
        <Search size={15} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
        <span className="hidden truncate sm:inline">Buscar</span>
        {/* El atajo solo donde hay teclado. En una tableta sería ruido. */}
        <kbd className="ml-auto hidden shrink-0 rounded-r1 border border-borde bg-superficie-2 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-tenue lg:inline">
          Ctrl K
        </kbd>
      </button>

      {/* La capa se monta en `document.body`, no donde vive el botón.
          Es obligatorio: el botón está dentro de una cabecera, y un
          `backdrop-filter`, un `transform` o un `filter` en cualquier ancestro
          **crea bloque contenedor para los descendientes `fixed`**. Sin el
          portal, `inset-0` se resolvería contra la cabecera y el fondo
          oscurecido cubriría solo esa franja: se ve casi bien, pero pulsar
          fuera no cierra nada. */}
      {isOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Buscar en la aplicación"
              onClick={close}
              className="fixed inset-0 z-50 flex items-start justify-center bg-velo p-3 sm:p-8"
            >
              <div
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-xl overflow-hidden rounded-modal border border-borde bg-superficie shadow-lg motion-safe:animate-[auth-in_180ms_ease-out]"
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
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Buscá un producto, un cliente, una venta… o escribí lo que querés hacer"
                    aria-label="Buscar"
                    className="h-14 flex-1 bg-transparent text-base text-texto placeholder:text-tenue/70 focus:outline-none"
                  />
                  {isSearching ? (
                    <Loader2
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 animate-spin text-tenue"
                    />
                  ) : null}
                  <button
                    type="button"
                    onClick={close}
                    className="shrink-0 rounded border border-borde px-1.5 py-0.5 text-[11px] font-semibold text-tenue transition-colors hover:text-texto"
                  >
                    Esc
                  </button>
                </div>

                {/* La referencia va en el div de dentro y no en `Scroller`:
                    ese componente no la reenvía, y es donde se buscan las
                    filas para desplazar la selección con las flechas. */}
                <Scroller className="max-h-[60vh]">
                  <div ref={listRef} className="p-1.5">
                    {rows.length === 0 ? (
                      <p className="px-3 py-8 text-center text-sm text-tenue">
                        {term.length === 0
                          ? "Escribí para buscar."
                          : term.length < 2
                            ? "Escribí al menos dos letras."
                            : isSearching
                              ? "Buscando…"
                              : `Nada con «${term}». Probá con parte del nombre, el código de barras o el número del documento.`}
                      </p>
                    ) : (
                      groups.map((group) => (
                        <div key={group.group} className="mb-1 last:mb-0">
                          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
                            {group.group}
                          </p>
                          {group.items.map((row) => {
                            flatIndex += 1;
                            const index = flatIndex;
                            const Icon = row.icon;
                            const isOn = index === highlighted;

                            return (
                              <button
                                key={row.id}
                                data-row
                                type="button"
                                onMouseEnter={() => setHighlighted(index)}
                                onClick={() => go(row)}
                                className={`flex w-full items-center gap-3 rounded-campo px-3 py-2.5 text-left transition-colors ${
                                  isOn ? "bg-violeta-suave" : ""
                                }`}
                              >
                                <Icon
                                  size={16}
                                  aria-hidden="true"
                                  className={`shrink-0 ${isOn ? "text-violeta-texto" : "text-tenue"}`}
                                />
                                <span className="min-w-0 flex-1">
                                  <TruncatedText className="text-sm font-medium text-texto">
                                    {row.label}
                                  </TruncatedText>
                                  {row.detail ? (
                                    <TruncatedText className="text-[12.5px] text-tenue">
                                      {row.detail}
                                    </TruncatedText>
                                  ) : null}
                                </span>
                                {row.extra ? (
                                  <span className="cifra shrink-0 text-sm font-semibold text-texto tabular-nums">
                                    C$ {row.extra}
                                  </span>
                                ) : null}
                                {isOn ? (
                                  <CornerDownLeft
                                    size={14}
                                    aria-hidden="true"
                                    className="shrink-0 text-violeta-texto"
                                  />
                                ) : (
                                  <ArrowRight
                                    size={14}
                                    aria-hidden="true"
                                    className="shrink-0 text-tenue/40"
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

                <div className="flex items-center justify-between gap-3 border-t border-borde px-4 py-2 text-[11.5px] text-tenue">
                  <span>
                    <b className="font-semibold">↑↓</b> moverse ·{" "}
                    <b className="font-semibold">Enter</b> abrir ·{" "}
                    <b className="font-semibold">Esc</b> cerrar
                  </span>
                  {/* El tiempo de la consulta a la vista: si un día se pone
                      lento, se ve acá antes de que alguien lo reporte. */}
                  {tookMs !== null ? (
                    <span className="cifra">{tookMs} ms</span>
                  ) : null}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
};

export default CommandPalette;
