"use client";

import React from "react";
import type {
  CatalogItem,
  PaymentMethod,
  PosCustomer,
  SaleReceipt,
} from "@nicore/data";
import { Info, X } from "lucide-react";

import type { CartLine, Discount } from "@/components/pos/cart-panel";
import CheckoutDialog, {
  type ChargeChoice,
} from "@/components/pos/checkout-dialog";
import { ReceiptDialog } from "@/components/pos/extras-dialogs";
import { POS_TEMPLATES, templateById } from "@/components/pos/templates";
import type { PosLayoutProps } from "@/components/pos/templates/types";

/**
 * Un catálogo de mentira, con cosas de ferretería de verdad.
 *
 * Precios y nombres plausibles a propósito: una vista previa con «Producto 1»
 * a C$100 no deja ver si la plantilla aguanta un nombre largo ni si la columna
 * de precios se lee bien con cifras distintas, que es justo lo que hay que
 * poder juzgar antes de elegir.
 */
const DEMO_ITEMS: CatalogItem[] = [
  ["Cemento Canal gris 42.5 kg", "CEM-425", "Construcción", 425, 60, "saco"],
  ["Varilla corrugada 3/8 × 6 m", "VAR-38", "Construcción", 268, 120, "unidad"],
  ["Martillo de uña 16 oz", "HER-M16", "Herramienta", 385, 8, "unidad"],
  ["Pintura blanca satinada 1 gal", "PIN-BL1", "Pintura", 690, 14, "galón"],
  ["Tubo PVC 1/2 × 6 m", "PVC-12", "Plomería", 145, 40, "unidad"],
  ["Cinta métrica 5 m", "HER-CM5", "Herramienta", 210, 3, "unidad"],
  ["Foco LED 9 W luz fría", "ELE-L9", "Eléctrico", 95, 200, "unidad"],
  ["Candado de bronce 40 mm", "SEG-C40", "Seguridad", 260, 22, "unidad"],
  ["Bisagra 3 × 3 acero", "HER-B33", "Herramienta", 48, 0, "par"],
  ["Silicón transparente 280 ml", "PIN-SIL", "Pintura", 175, 30, "unidad"],
  ["Alambre de amarre 1 lb", "CON-AA1", "Construcción", 38, 90, "libra"],
  ["Llave stillson 14″", "HER-LS14", "Herramienta", 940, 5, "unidad"],
].map(([productName, sku, categoryName, price, stock, unit]) => ({
  variantUuid: String(sku),
  productName: String(productName),
  variantName: null,
  sku: String(sku),
  categoryUuid: String(categoryName),
  categoryName: String(categoryName),
  price: Number(price),
  stock: Number(stock),
  unit: String(unit),
  isTaxed: true,
}));

const DEMO_CATEGORIES = [
  ...new Map(
    DEMO_ITEMS.map((i) => [i.categoryName, { uuid: i.categoryName, name: i.categoryName }]),
  ).values(),
];

/** Dos clientes: uno que fía y otro que no, para poder ver las dos ramas. */
const DEMO_CUSTOMERS: PosCustomer[] = [
  {
    uuid: "c1",
    firstname: "Ramón",
    lastname: "Pérez",
    businessName: null,
    phone: "8899-1010",
    identityDocument: null,
    taxId: null,
    creditEnabled: true,
  },
  {
    uuid: "c2",
    firstname: "Dora",
    lastname: "Ortega",
    businessName: null,
    phone: null,
    identityDocument: null,
    taxId: null,
    creditEnabled: false,
  },
];

/** El saldo que ya debe el que fía. No está en `PosCustomer`: es del ticket. */
const SALDO_PREVIO = 1250;

const DEMO_METHODS = [
  { uuid: "m1", name: "Efectivo", code: "EFECTIVO", type: "CASH" },
  { uuid: "m2", name: "Tarjeta", code: "TARJETA", type: "CARD" },
  { uuid: "m3", name: "Transferencia", code: "TRANSFER", type: "BANK_TRANSFER" },
] as unknown as PaymentMethod[];

const discountOf = (gross: number, discount: Discount | null): number => {
  if (!discount) return 0;
  const value =
    discount.discountType === "PERCENTAGE"
      ? (gross * discount.value) / 100
      : discount.value;
  return Math.min(Math.max(value, 0), gross);
};

interface Props {
  /** Con cuál abrir. Se puede cambiar sin salir. */
  initialId: string;
  onClose: () => void;
  /** Elegir desde la propia previsualización, que es donde se decide. */
  onChoose: (id: string) => void;
  selectedId: string;
}

/**
 * La vista previa a pantalla completa.
 *
 * **Es el mostrador de verdad con datos de mentira.** Las plantillas no saben
 * que están en una previsualización: reciben el mismo contrato que en el punto
 * de venta y el estado lo lleva este componente. Por eso se puede agregar al
 * carrito, descontar, cambiar de cliente, cobrar y fiar, y lo que se ve es
 * exactamente lo que va a pasar en el mostrador.
 *
 * El cobro y el ticket son **los diálogos reales**, no una imitación: si un día
 * cambia el flujo de fiado, la previsualización lo enseña sin que nadie tenga
 * que acordarse de actualizarla.
 *
 * Nada de lo que se toca acá sale del navegador. No hay turno, no hay venta y
 * no se mueve inventario.
 */
const PosPreview = ({ initialId, onClose, onChoose, selectedId }: Props) => {
  const [templateId, setTemplateId] = React.useState<string>(initialId);
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [search, setSearch] = React.useState<string>("");
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [customerUuid, setCustomerUuid] = React.useState<string>("");
  const [discount, setDiscount] = React.useState<Discount | null>(null);
  const [note, setNote] = React.useState<string>("");
  const [panel, setPanel] = React.useState<null | "checkout" | "receipt">(null);
  const [receipt, setReceipt] = React.useState<SaleReceipt | null>(null);
  const searchRef = React.useRef<HTMLInputElement | null>(null);

  // Escape cierra, como cualquier pantalla completa.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && panel === null) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, panel]);

  /**
   * El fondo no se desplaza mientras esto está abierto.
   *
   * Sin esto, rodar dentro de la previsualización arrastra la página de atrás:
   * se cierra la previa y el selector aparece a media altura, o peor, en un
   * teléfono el gesto se va al documento y la previa parece trabada. Es la
   * misma razón por la que un diálogo bloquea el fondo.
   */
  React.useEffect(() => {
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previo;
    };
  }, []);

  const entry = templateById(templateId);

  const items = DEMO_ITEMS.filter((item) => {
    const porCategoria = !categoryUuid || item.categoryUuid === categoryUuid;
    const texto = search.trim().toLowerCase();
    const porTexto =
      !texto ||
      item.productName.toLowerCase().includes(texto) ||
      item.sku.toLowerCase().includes(texto);
    return porCategoria && porTexto;
  });

  /**
   * La vista previa respeta la existencia igual que el mostrador de verdad.
   *
   * Los productos de mentira traen existencias reales —hay uno agotado y dos
   * con tres o cinco— porque el dueño está juzgando cómo se ve trabajar con la
   * plantilla, y una que deja pasar de la existencia no se parece a la suya.
   */
  const add = (item: CatalogItem): void => {
    setLines((current) => {
      const existe = current.find((l) => l.variantUuid === item.variantUuid);
      if ((existe?.quantity ?? 0) + 1 > item.stock) return current;
      if (existe) {
        return current.map((l) =>
          l.variantUuid === item.variantUuid
            ? { ...l, quantity: l.quantity + 1 }
            : l,
        );
      }
      return [
        ...current,
        {
          variantUuid: item.variantUuid,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          categoryName: item.categoryName,
          unit: item.unit,
          price: item.price,
          quantity: 1,
          stock: item.stock,
        },
      ];
    });
    searchRef.current?.focus();
  };

  const gross = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const total = gross - discountOf(gross, discount);
  const pieces = lines.reduce((a, l) => a + l.quantity, 0);
  const customer = DEMO_CUSTOMERS.find((c) => c.uuid === customerUuid) ?? null;

  /** El cobro de mentira: arma un ticket creíble y lo enseña. */
  const charge = (choice: ChargeChoice): void => {
    const pagado = choice.amount;
    const fiado = choice.creditAmount;
    setReceipt({
      uuid: "demo",
      saleNumber: "V-000128",
      status: "COMPLETED",
      subtotal: gross,
      discountTotal: discountOf(gross, discount),
      taxTotal: 0,
      total,
      paidTotal: pagado,
      creditAmount: fiado,
      changeTotal: Math.max(0, pagado - (total - fiado)),
      itemCount: pieces,
      completedAt: new Date().toISOString(),
      cashSessionUuid: null,
      documentType: "RECEIPT",
      customerName: null,
      customerTaxId: null,
      // El saldo que se enseña al fiar es el de después: es lo que el cajero
      // le dice al cliente.
      customerBalance:
        fiado > 0 && customer ? SALDO_PREVIO + fiado : null,
    });
    setPanel("receipt");
  };

  const reset = (): void => {
    setLines([]);
    setDiscount(null);
    setNote("");
    setCustomerUuid("");
    setReceipt(null);
    setPanel(null);
  };

  const pos: PosLayoutProps = {
    items,
    inCart: Object.fromEntries(lines.map((l) => [l.variantUuid, l.quantity])),
    // Como cualquier tienda: ninguna trae activada la venta sin existencia.
    allowsNegativeStock: false,
    categories: DEMO_CATEGORIES,
    categoryUuid,
    onCategory: setCategoryUuid,
    search,
    onSearch: setSearch,
    onScan: () => {
      const exacto = items.find(
        (i) => i.sku.toLowerCase() === search.trim().toLowerCase(),
      );
      if (exacto) {
        add(exacto);
        setSearch("");
      }
    },
    onAdd: add,
    isCatalogLoading: false,
    searchRef,

    lines,
    onQuantity: (uuid, delta) =>
      setLines((current) =>
        current.flatMap((l) => {
          if (l.variantUuid !== uuid) return [l];
          const siguiente = l.quantity + delta;
          if (siguiente > l.stock && siguiente > l.quantity) return [l];
          return siguiente > 0 ? [{ ...l, quantity: siguiente }] : [];
        }),
      ),
    onRemove: (uuid) =>
      setLines((current) => current.filter((l) => l.variantUuid !== uuid)),
    onClear: reset,

    customers: DEMO_CUSTOMERS,
    customerUuid,
    onCustomer: setCustomerUuid,
    customer,

    discount,
    note,

    total,
    taxTotal: 0,
    discountTotal: discountOf(gross, discount),
    isTotalPending: false,
    isTotalCalculating: false,
    totalError: null,
    onRetryTotal: () => undefined,
    pieces,

    onCharge: () => setPanel("checkout"),
    // En la previsualización, pausar y las notas se explican en vez de
    // simularse: son diálogos con su propio estado y aquí solo distraerían de
    // lo que se está juzgando, que es la disposición.
    onPark: () => undefined,
    onViewParked: () => undefined,
    parkedCount: 0,
    onDiscount: () =>
      setDiscount((d) =>
        d ? null : { discountType: "PERCENTAGE", value: 10 },
      ),
    onNote: () =>
      setNote((n) => (n ? "" : "Entregar en la obra el jueves.")),

    isBusy: false,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-fondo"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista previa de la plantilla ${entry.name}`}
    >
      {/* ─── La barra de la previsualización ────────────────────────────── */}
      <header className="flex flex-wrap items-center gap-2 border-b border-borde bg-superficie px-3.5 py-2">
        <span className="rounded-full bg-aviso-suave px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] text-aviso-texto uppercase">
          Vista previa
        </span>

        <div
          className="flex flex-1 gap-1.5 overflow-x-auto"
          role="group"
          aria-label="Cambiar de plantilla"
        >
          {POS_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === templateId}
              onClick={() => setTemplateId(t.id)}
              className={`h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                t.id === templateId
                  ? "border-violeta bg-violeta text-sobre-violeta"
                  : "border-borde text-tenue hover:border-violeta/50 hover:text-texto"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>

        {templateId === selectedId ? (
          <span className="flex h-11 items-center rounded-campo bg-exito-suave px-3.5 text-sm font-semibold text-exito-texto">
            En uso
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onChoose(templateId)}
            className="h-11 rounded-campo bg-violeta px-4 text-sm font-semibold text-sobre-violeta transition-colors hover:bg-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            Usar esta
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar la vista previa"
          className="grid h-11 w-11 place-items-center rounded-campo text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <p className="flex items-start gap-2 border-b border-borde bg-superficie-2 px-3.5 py-2 text-[12.5px] text-tenue">
        <Info size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>
          Productos y clientes de mentira. Podés agregar al carrito, poner un
          descuento, elegir a <b className="font-semibold text-texto">Ramón
          Pérez</b> —que fía— y cobrar para ver el flujo completo.{" "}
          <b className="font-semibold text-texto">No se registra ninguna
          venta.</b>
        </span>
      </p>

      {/* ─── El mostrador ───────────────────────────────────────────────── */}
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] overflow-hidden">
        <entry.Component {...pos} />
      </div>

      {panel === "checkout" ? (
        <CheckoutDialog
          total={total}
          itemCount={pieces}
          methods={DEMO_METHODS}
          customer={customer}
          onClose={() => setPanel(null)}
          onCharge={charge}
          isBusy={false}
          error={null}
        />
      ) : null}

      {panel === "receipt" && receipt ? (
        <ReceiptDialog
          receipt={receipt}
          onClose={reset}
          onCancelSale={reset}
          isBusy={false}
        />
      ) : null}
    </div>
  );
};

export default PosPreview;
