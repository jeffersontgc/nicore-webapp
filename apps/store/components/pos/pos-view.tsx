"use client";

import React from "react";
import Link from "next/link";
import {
  cancelSale,
  closeCashSession,
  createSale,
  discardParkedSale,
  fetchCashRegisters,
  fetchCashSession,
  fetchCashSummary,
  fetchCatalog,
  fetchCategories,
  fetchCustomers,
  fetchParkedSale,
  fetchParkedSales,
  fetchPosInvoicing,
  fetchPaymentMethods,
  fetchPosSettings,
  openCashSession,
  parkSale,
  registerCashMovement,
  type CashRegisterOption,
  type CashSession,
  type CashSessionSummary,
  type CatalogItem,
  type ParkedSale,
  type PaymentMethod,
  type PosCustomer,
  type PosInvoicing,
  type SaleReceipt,
} from "@nicore/data";
import { LogOut, TriangleAlert } from "lucide-react";

import {
  discountAmount,
  type CartLine,
  type Discount,
} from "@/components/pos/cart-panel";
import { templateById } from "@/components/pos/templates";
import type { PosLayoutProps } from "@/components/pos/templates/types";
import CheckoutDialog, {
  type ChargeChoice,
} from "@/components/pos/checkout-dialog";
import {
  DiscountDialog,
  NoteDialog,
  ParkedSalesDialog,
  ReceiptDialog,
} from "@/components/pos/extras-dialogs";
import {
  CashCountDialog,
  CashMovementDialog,
  ClosedRegisterWall,
  CloseShiftDialog,
  OpenRegisterDialog,
} from "@/components/pos/shift-dialogs";
import Logo from "@/components/layout/logo";
import SaleDocumentPrintPortal from "@/components/sale-document/sale-document-print-portal";
import { usePrintSaleDocument } from "@/hooks/use-print-sale-document";
import { useShell } from "@/components/layout/shell-provider";
import useDebounce from "@/hooks/useDebounce";
import { useSalePreview } from "@/hooks/use-sale-preview";
import { formatCordobas, formatQuantity, formatTime } from "@/lib/pos-visual";
import TruncatedText from "@/components/ui/truncated-text";

/** Qué diálogo está abierto. Uno a la vez, siempre. */
type Panel =
  | null
  | "checkout"
  | "openRegister"
  | "cashCount"
  | "movement"
  | "closeShift"
  | "discount"
  | "note"
  | "parked"
  | "receipt";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/**
 * El punto de venta.
 *
 * Va a pantalla completa y sin barra lateral: es donde se pasa el turno con el
 * cliente esperando, y cada píxel de cromo es un píxel menos de rejilla.
 * `AppShell` lo deja sin armazón; la salida la pone esta pantalla.
 *
 * **El estado del turno gobierna todo.** Sin caja abierta la pantalla se tapa
 * con una pared en vez de dejar intentarlo: una venta sin turno quedaría fuera
 * del arqueo y del corte del día.
 *
 * El total del carrito sale de `previewSale` (el mismo cálculo que `createSale`:
 * impuestos y descuento prorrateado). Mientras esa respuesta no corresponde al
 * carrito actual no se puede cobrar; el último total válido sigue a la vista.
 */
const PosView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branch = context?.branches[0] ?? null;

  // ─── Catálogo ───────────────────────────────────────────────────────────
  const [items, setItems] = React.useState<CatalogItem[]>([]);
  const [categories, setCategories] = React.useState<
    Array<{ uuid: string; name: string }>
  >([]);
  const [categoryUuid, setCategoryUuid] = React.useState<string>("");
  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebounce(search, 300);

  /**
   * La rejilla no lleva un `isLoading` propio: lleva la clave de filtro que ya
   * tiene pintada. Encender una bandera dentro del efecto sería un `setState`
   * síncrono en el cuerpo del efecto —un render en cascada—, y comparar dos
   * cadenas da exactamente la misma respuesta sin ese coste.
   */
  const catalogKey = `${debouncedSearch}|${categoryUuid}`;
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isCatalogLoading = loadedKey !== catalogKey;

  // ─── Venta en curso ─────────────────────────────────────────────────────
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [customerUuid, setCustomerUuid] = React.useState<string>("");
  const [discount, setDiscount] = React.useState<Discount | null>(null);
  const [note, setNote] = React.useState<string>("");

  // ─── Catálogos de apoyo ─────────────────────────────────────────────────
  const [methods, setMethods] = React.useState<PaymentMethod[]>([]);
  const [customers, setCustomers] = React.useState<PosCustomer[]>([]);
  const [registers, setRegisters] = React.useState<CashRegisterOption[]>([]);

  // ─── Turno ──────────────────────────────────────────────────────────────
  const [session, setSession] = React.useState<CashSession | null>(null);
  const [invoicing, setInvoicing] = React.useState<PosInvoicing | null>(null);
  const [isShiftResolved, setIsShiftResolved] = React.useState<boolean>(false);
  const [summary, setSummary] = React.useState<CashSessionSummary | null>(null);

  // ─── Pausadas y resultado ───────────────────────────────────────────────
  const [parked, setParked] = React.useState<ParkedSale[]>([]);
  const [receipt, setReceipt] = React.useState<SaleReceipt | null>(null);

  /**
   * La disposición elegida por la tienda.
   *
   * Arranca en la de siempre y no en `null`: así el mostrador pinta algo desde
   * el primer fotograma en vez de esperar a una consulta para saber **cómo**
   * dibujar lo que ya tiene. Si la tienda eligió otra, entra al llegar.
   */
  const [templateId, setTemplateId] =
    React.useState<string>("default_template");
  /**
   * Si la tienda deja vender lo que no tiene.
   *
   * Arranca en `false` a propósito: es lo que tienen todas las tiendas y el
   * lado seguro mientras carga.
   */
  const [allowsNegativeStock, setAllowsNegativeStock] =
    React.useState<boolean>(false);

  // ─── Interfaz ───────────────────────────────────────────────────────────
  const [panel, setPanel] = React.useState<Panel>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);

  const searchRef = React.useRef<HTMLInputElement | null>(null);

  /**
   * El campo de escaneo recupera el foco después de cada acción.
   *
   * Si lo pierde, el siguiente escaneo se escribe en la nada y el cajero lo
   * descubre tarde: con el cliente ya pagando y una línea de menos.
   */
  const focusSearch = React.useCallback((): void => {
    window.setTimeout(() => searchRef.current?.focus(), 0);
  }, []);

  /** Un aviso corto que se va solo. Los errores que exigen decisión no van aquí. */
  const notify = React.useCallback((text: string): void => {
    setToast(text);
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  // ─── Carga inicial ──────────────────────────────────────────────────────

  React.useEffect((): (() => void) => {
    if (!store || !branch) return () => undefined;
    let active = true;

    void (async () => {
      const [
        loadedCategories,
        loadedMethods,
        loadedCustomers,
        loadedRegisters,
        openShift,
        parkedSales,
        loadedInvoicing,
      ] = await Promise.all([
        fetchCategories(store.uuid).catch(() => []),
        fetchPaymentMethods(store.uuid).catch(() => []),
        fetchCustomers(store.uuid).catch(() => []),
        fetchCashRegisters(store.uuid).catch(() => []),
        fetchCashSession(store.uuid, branch.uuid).catch(() => null),
        fetchParkedSales(store.uuid).catch(() => []),
        // Si falla, la factura queda deshabilitada; el ticket sigue funcionando.
        fetchPosInvoicing(store.uuid, branch.uuid).catch(() => null),
      ]);
      if (!active) return;
      setCategories(loadedCategories);
      setMethods(loadedMethods);
      setCustomers(loadedCustomers);
      setRegisters(loadedRegisters);
      setSession(openShift);
      setParked(parkedSales);
      setInvoicing(loadedInvoicing);
      setIsShiftResolved(true);
    })();

    return (): void => {
      active = false;
    };
    // Solo al resolverse la tienda: los catálogos no cambian mientras se vende.
  }, [store, branch]);

  // La rejilla se vuelve a pedir con cada filtro. El texto va con retraso; el
  // escaneo no pasa por aquí, resuelve por su cuenta con Enter.
  React.useEffect((): (() => void) => {
    if (!store || !branch) return () => undefined;
    let active = true;

    fetchCatalog({
      storeUuid: store.uuid,
      branchUuid: branch.uuid,
      search: debouncedSearch || undefined,
      categoryUuid: categoryUuid || undefined,
      take: 60,
    })
      .then((page) => {
        if (active) setItems(page.data);
      })
      .catch((error: unknown) => {
        if (active) notify(errorText(error));
      })
      .finally(() => {
        if (active) setLoadedKey(catalogKey);
      });

    return (): void => {
      active = false;
    };
  }, [store, branch, debouncedSearch, categoryUuid, catalogKey, notify]);

  // ─── Carrito ────────────────────────────────────────────────────────────

  /**
   * La plantilla y el permiso de vender sin existencia, en paralelo con todo.
   *
   * Su propio efecto y no dentro del de arranque: si un día falla esta consulta
   * —una tienda vieja, un despliegue a medias— el mostrador tiene que abrir
   * igual con la disposición de siempre, no quedarse sin catálogo. Si falla, se
   * queda en «no permite negativo», que es lo que tienen todas las tiendas y el
   * lado seguro: como mucho limita de más y el cajero lo ve al instante, en vez
   * de dejar armar una venta que el servidor va a rechazar al cobrar.
   */
  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let alive = true;

    void fetchPosSettings(store.uuid)
      .then((cfg) => {
        if (!alive) return;
        setTemplateId(cfg.selectedTemplate);
        setAllowsNegativeStock(cfg.allowsNegativeStock);
      })
      .catch(() => {
        // Silencio a propósito: no hay nada que el cajero pueda hacer con este
        // error, y la de siempre ya está puesta.
      });

    return (): void => {
      alive = false;
    };
  }, [store]);

  /**
   * Hasta dónde se puede subir una línea.
   *
   * `null` es «sin tope»: la tienda dejó activada la venta sin existencia, y
   * limitar ahí la dejaría sin vender. Con el ajuste apagado —que es lo que
   * tienen todas— el tope es lo que hay en la sucursal.
   *
   * El tope vive **acá y no en cada plantilla**: las seis disposiciones del
   * mostrador llaman a `addItem` y a `changeQuantity`, así que poner la regla
   * en el estado la aplica a todas y no se puede olvidar en la próxima.
   */
  const capFor = React.useCallback(
    (stock: number): number | null => (allowsNegativeStock ? null : stock),
    [allowsNegativeStock],
  );

  /** El aviso de que no hay más, contando lo que sí hay. */
  const warnOutOfStock = React.useCallback(
    (name: string, stock: number, unit: string): void => {
      notify(
        stock > 0
          ? `Solo quedan ${formatQuantity(stock)} ${unit} de ${name}.`
          : `No queda ${name} en esta sucursal.`,
      );
    },
    [notify],
  );

  const addItem = React.useCallback(
    (item: CatalogItem): void => {
      const cap = capFor(item.stock);

      const inCart =
        lines.find((l) => l.variantUuid === item.variantUuid)?.quantity ?? 0;
      if (cap !== null && inCart + 1 > cap) {
        warnOutOfStock(item.productName, item.stock, item.unit);
        focusSearch();
        return;
      }

      setLines((current) => {
        const existing = current.find(
          (l) => l.variantUuid === item.variantUuid,
        );
        if (existing) {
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

      focusSearch();
    },
    [focusSearch, lines, warnOutOfStock, capFor],
  );

  const changeQuantity = (variantUuid: string, delta: number): void => {
    const line = lines.find((l) => l.variantUuid === variantUuid);
    if (line) {
      const cap = capFor(line.stock);
      const next = line.quantity + delta;
      if (cap !== null && next > cap && next > line.quantity) {
        warnOutOfStock(line.productName, line.stock, line.unit);
        focusSearch();
        return;
      }
    }

    setLines((current) =>
      current.flatMap((l) => {
        if (l.variantUuid !== variantUuid) return [l];
        const next = l.quantity + delta;
        return next > 0 ? [{ ...l, quantity: next }] : [];
      }),
    );
    focusSearch();
  };

  const removeLine = (variantUuid: string): void => {
    setLines((current) => current.filter((l) => l.variantUuid !== variantUuid));
    focusSearch();
  };

  const clearCart = React.useCallback((): void => {
    setLines([]);
    setDiscount(null);
    setNote("");
    setCustomerUuid("");
    focusSearch();
  }, [focusSearch]);

  /**
   * El Enter del lector.
   *
   * Resuelve exacto contra lo que la rejilla ya tiene cargado y, si no está,
   * pide el código al servidor. Sin retardo: el lector termina con Enter y
   * meterle 300 ms es metérselos a cada producto de la cola.
   */
  const scan = async (): Promise<void> => {
    const text = search.trim();
    if (!text || !store || !branch) return;

    const onScreen =
      items.find((i) => i.sku.toLowerCase() === text.toLowerCase()) ??
      (items.length === 1 ? items[0] : undefined);

    if (onScreen) {
      addItem(onScreen);
      setSearch("");
      return;
    }

    try {
      const page = await fetchCatalog({
        storeUuid: store.uuid,
        branchUuid: branch.uuid,
        search: text,
        take: 2,
      });
      if (page.data.length === 1) {
        addItem(page.data[0]);
        setSearch("");
        return;
      }
      if (page.data.length === 0) {
        notify("Ese código no está registrado. Buscá el producto por nombre.");
        return;
      }
      // Con varias coincidencias no se adivina: se dejan a la vista.
      setItems(page.data);
    } catch (error: unknown) {
      notify(errorText(error));
    }
  };

  // ─── Totales previstos ──────────────────────────────────────────────────

  const gross = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const localDiscount = discountAmount(gross, discount);
  const pieces = lines.reduce((a, l) => a + l.quantity, 0);
  const inCart = Object.fromEntries(
    lines.map((l) => [l.variantUuid, l.quantity]),
  );
  const customer = customers.find((c) => c.uuid === customerUuid) ?? null;

  const {
    job: printJob,
    isLoading: isPrinting,
    printSale,
    clearJob: clearPrintJob,
  } = usePrintSaleDocument(store?.uuid ?? null, notify);

  const salePreview = useSalePreview(
    store && branch && lines.length > 0
      ? {
          storeUuid: store.uuid,
          branchUuid: branch.uuid,
          items: lines.map((l) => ({
            variantUuid: l.variantUuid,
            quantity: l.quantity,
            unitPrice: l.price,
          })),
          discount: discount ?? undefined,
        }
      : null,
  );
  // Sin respuesta del servidor todavía, la cifra local solo es una previsión.
  const total = salePreview.preview?.total ?? gross - localDiscount;
  const taxTotal = salePreview.preview?.taxTotal ?? 0;
  const discountTotal = salePreview.preview?.discountTotal ?? localDiscount;

  const saleInput = () => ({
    storeUuid: store?.uuid ?? "",
    branchUuid: branch?.uuid ?? "",
    customerUuid: customerUuid || undefined,
    items: lines.map((l) => ({
      variantUuid: l.variantUuid,
      quantity: l.quantity,
      unitPrice: l.price,
    })),
    discount: discount ?? undefined,
    notes: note || undefined,
  });

  /** Tras cobrar cambian las existencias y el arqueo. */
  const refreshAfterSale = async (): Promise<void> => {
    if (!store || !branch) return;
    const page = await fetchCatalog({
      storeUuid: store.uuid,
      branchUuid: branch.uuid,
      search: debouncedSearch || undefined,
      categoryUuid: categoryUuid || undefined,
      take: 60,
    }).catch(() => null);
    if (page) setItems(page.data);
    setSummary(null);
  };

  // ─── Cobrar ─────────────────────────────────────────────────────────────

  const charge = async (choice: ChargeChoice): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const issued = await createSale({
        ...saleInput(),
        payments:
          choice.paymentMethodUuid && choice.amount > 0
            ? [
                {
                  paymentMethodUuid: choice.paymentMethodUuid,
                  amount: choice.amount,
                  reference: choice.reference,
                },
              ]
            : [],
        creditAmount: choice.creditAmount > 0 ? choice.creditAmount : undefined,
        overLimitApproved: choice.overLimitApproved || undefined,
        issueInvoice: choice.invoice ? true : undefined,
        customerTaxId: choice.invoice?.customerTaxId,
        customerName: choice.invoice?.customerName,
      });

      setReceipt(issued);
      setPanel("receipt");
      clearCart();
      await refreshAfterSale();
    } catch (error: unknown) {
      // El error se queda dentro del diálogo: el carrito sigue intacto y el
      // cajero puede corregir sin rehacer la venta.
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  // ─── Pausar y retomar ───────────────────────────────────────────────────

  const park = async (): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    try {
      await parkSale(saleInput());
      clearCart();
      setParked(await fetchParkedSales(store.uuid));
      notify("Venta pausada. El carrito quedó libre.");
    } catch (error: unknown) {
      notify(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const resume = async (uuid: string): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    try {
      // Lo que hay en el carrito se pausa antes de cargar la otra: perder la
      // venta en curso por atender a quien volvió sería el peor error posible.
      if (lines.length > 0) await parkSale(saleInput());

      const saved = await fetchParkedSale(store.uuid, uuid);
      setLines(
        saved.items
          .filter((i) => i.productVariant)
          .map((i) => {
            const known = items.find(
              (c) => c.variantUuid === i.productVariant?.uuid,
            );
            return {
              variantUuid: i.productVariant?.uuid ?? "",
              productName: i.productName,
              variantName: known?.variantName ?? null,
              sku: known?.sku ?? "",
              categoryName: known?.categoryName ?? "",
              unit: known?.unit ?? "u",
              price: Number(i.unitPrice),
              quantity: Number(i.quantity),
              stock: known?.stock ?? 0,
            };
          }),
      );
      setCustomerUuid(saved.customer?.uuid ?? "");
      setNote(saved.notes ?? "");
      setDiscount(null);

      await discardParkedSale(store.uuid, uuid);
      setParked(await fetchParkedSales(store.uuid));
      setPanel(null);
      focusSearch();
    } catch (error: unknown) {
      notify(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const discard = async (uuid: string): Promise<void> => {
    if (!store) return;
    if (!confirm("¿Descartar esta venta pausada?")) return;
    setIsBusy(true);
    try {
      await discardParkedSale(store.uuid, uuid);
      const remaining = await fetchParkedSales(store.uuid);
      setParked(remaining);
      if (remaining.length === 0) setPanel(null);
    } catch (error: unknown) {
      notify(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  // ─── Turno ──────────────────────────────────────────────────────────────

  const openCashCount = async (): Promise<void> => {
    if (!store || !session) return;
    setPanel("cashCount");
    setSummary(null);
    try {
      setSummary(await fetchCashSummary(store.uuid, session.uuid));
    } catch (error: unknown) {
      notify(errorText(error));
    }
  };

  const openRegister = async (
    cashRegisterUuid: string,
    openingAmount: number,
  ): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      setSession(
        await openCashSession({
          storeUuid: store.uuid,
          cashRegisterUuid,
          openingAmount,
        }),
      );
      setPanel(null);
      focusSearch();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const saveMovement = async (
    movementType: "WITHDRAWAL" | "DEPOSIT",
    amount: number,
    reason: string,
  ): Promise<void> => {
    if (!store || !session) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      await registerCashMovement({
        storeUuid: store.uuid,
        cashSessionUuid: session.uuid,
        movementType,
        amount,
        reason,
      });
      await openCashCount();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const closeShift = async (
    countedAmount: number,
    notes: string,
  ): Promise<void> => {
    if (!store || !session) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      const closed = await closeCashSession({
        storeUuid: store.uuid,
        cashSessionUuid: session.uuid,
        countedAmount,
        notes: notes || undefined,
      });
      setSession(null);
      setSummary(null);
      setPanel(null);
      clearCart();
      notify(
        closed.differenceAmount === 0
          ? "Turno cerrado. La caja cuadró."
          : `Turno cerrado con ${closed.differenceAmount < 0 ? "faltante" : "sobrante"} de ${formatCordobas(Math.abs(closed.differenceAmount))}.`,
      );
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  // ─── Anular la última ───────────────────────────────────────────────────

  /**
   * Anular en caliente, desde el mismo ticket.
   *
   * Solo desde aquí y solo mientras el ticket sigue en pantalla: el error que
   * se corrige así es el de hace diez segundos —el producto equivocado, la
   * cantidad de más—, y el servidor solo lo permite dentro del turno abierto.
   */
  const cancelLast = async (): Promise<void> => {
    if (!store || !receipt) return;
    const reason = prompt(
      `¿Por qué se anula la venta ${receipt.saleNumber}?\nEl motivo queda en el historial.`,
    );
    if (!reason || reason.trim().length < 5) return;
    setIsBusy(true);
    try {
      await cancelSale({
        storeUuid: store.uuid,
        uuid: receipt.uuid,
        reason,
      });
      setPanel(null);
      setReceipt(null);
      await refreshAfterSale();
      notify("Venta anulada. La mercadería volvió al estante.");
    } catch (error: unknown) {
      notify(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  // ─── Pintado ────────────────────────────────────────────────────────────

  if (isShellLoading || !isShiftResolved) {
    return (
      <div
        className="grid min-h-dvh place-items-center bg-fondo"
        role="status"
        aria-live="polite"
      >
        <div className="w-full max-w-sm space-y-3 px-6">
          <div className="h-12 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        </div>
        <span className="sr-only">Abriendo el punto de venta…</span>
      </div>
    );
  }

  if (!store || !branch) {
    return (
      <div className="grid min-h-dvh place-items-center bg-fondo p-6 text-center">
        <div className="max-w-sm">
          <p className="text-lg font-semibold text-texto">
            Todavía no hay una tienda asignada
          </p>
          <p className="mt-1.5 text-sm text-tenue">
            El punto de venta necesita una tienda con al menos una sucursal.
          </p>
        </div>
      </div>
    );
  }

  /**
   * El contrato con la plantilla.
   *
   * Se arma acá, una sola vez, y las seis disposiciones lo consumen igual. Es
   * lo que evita que la lógica de cobrar y fiar viva seis veces —y que la sexta
   * copia se quede sin el arreglo de la quinta—.
   */
  const layoutProps: PosLayoutProps = {
    items,
    inCart,
    allowsNegativeStock,
    categories,
    categoryUuid,
    onCategory: setCategoryUuid,
    search,
    onSearch: setSearch,
    onScan: () => void scan(),
    onAdd: addItem,
    isCatalogLoading,
    searchRef,

    lines,
    onQuantity: changeQuantity,
    onRemove: removeLine,
    onClear: () => {
      if (confirm(`¿Vaciar el carrito? Son ${pieces} artículos.`)) {
        clearCart();
      }
    },

    customers,
    customerUuid,
    onCustomer: setCustomerUuid,
    customer,

    discount,
    note,

    total,
    taxTotal,
    discountTotal,
    isTotalPending: !salePreview.isCurrent,
    isTotalCalculating: salePreview.isCalculating,
    totalError: salePreview.errorMessage,
    onRetryTotal: salePreview.retry,
    pieces,

    onCharge: () => {
      setPanelError(null);
      setPanel("checkout");
    },
    onPark: () => void park(),
    onViewParked: () => setPanel("parked"),
    parkedCount: parked.length,
    onDiscount: () => setPanel("discount"),
    onNote: () => setPanel("note"),

    isBusy,
  };

  const { Component: Layout } = templateById(templateId);

  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
      <header className="flex h-14 items-center gap-3 bg-indigo px-3.5 text-[#ECEEFA]">
        <Logo tone="dark" variant="mark" size={21} />
        <span className="hidden min-w-0 text-sm font-medium text-[#ECEEFA]/80 sm:block">
          <TruncatedText>{`${store.name} · ${branch.name}`}</TruncatedText>
        </span>

        <button
          type="button"
          onClick={() =>
            session ? void openCashCount() : setPanel("openRegister")
          }
          className="ml-auto flex h-11 min-w-0 items-center gap-2 rounded-full border border-[#ECEEFA]/20 px-3.5 text-[13px] font-semibold whitespace-nowrap text-[#ECEEFA]/85 transition-colors hover:bg-[#ECEEFA]/12 hover:text-[#ECEEFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${session ? "bg-exito" : "bg-error"}`}
          />
          {session ? (
            <>
              {session.cashRegister?.name ?? "Caja"} abierta
              <span className="hidden sm:inline">
                {" "}
                · desde las {formatTime(session.openedAt)}
              </span>
            </>
          ) : (
            "Caja cerrada"
          )}
        </button>

        {/* `Link` y no `<a>`: un ancla suelta recarga la aplicación entera
            —vuelve a pedir el JavaScript, el contexto y la sesión— cuando
            bastaba con cambiar de ruta. Se nota justo al salir del mostrador,
            que es cuando alguien tiene prisa. */}
        <Link
          href="/dashboard"
          className="flex h-11 shrink-0 items-center gap-2 rounded-campo px-3 text-sm font-semibold text-[#ECEEFA]/85 transition-colors hover:bg-[#ECEEFA]/12 hover:text-[#ECEEFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <LogOut size={16} aria-hidden="true" />
          Salir
        </Link>
      </header>

      <Layout {...layoutProps} />

      {!session ? (
        <ClosedRegisterWall onOpen={() => setPanel("openRegister")} />
      ) : null}

      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-60 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-full bg-indigo px-4 py-3 text-sm font-medium text-[#ECEEFA] shadow-xl"
        >
          <TriangleAlert size={15} aria-hidden="true" className="shrink-0" />
          {toast}
        </p>
      ) : null}

      {panel === "checkout" ? (
        <CheckoutDialog
          total={total}
          isTotalPending={!salePreview.isCurrent}
          totalError={salePreview.errorMessage}
          onRetryTotal={salePreview.retry}
          itemCount={pieces}
          methods={methods}
          customer={customer}
          invoicing={invoicing}
          onClose={() => setPanel(null)}
          onCharge={(choice) => void charge(choice)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {printJob ? (
        <SaleDocumentPrintPortal
          key={printJob.id}
          document={printJob.document}
          format={printJob.format}
          onDone={clearPrintJob}
        />
      ) : null}

      {panel === "receipt" && receipt ? (
        <ReceiptDialog
          receipt={receipt}
          onCancelSale={() => void cancelLast()}
          onPrint={(format) => void printSale(receipt.uuid, format)}
          isBusy={isBusy}
          isPrinting={isPrinting}
          onClose={() => {
            setPanel(null);
            setReceipt(null);
            focusSearch();
          }}
        />
      ) : null}

      {panel === "discount" ? (
        <DiscountDialog
          gross={gross}
          current={discount}
          onClose={() => setPanel(null)}
          onApply={(applied) => {
            setDiscount(applied);
            setPanel(null);
            focusSearch();
          }}
        />
      ) : null}

      {panel === "note" ? (
        <NoteDialog
          current={note}
          onClose={() => setPanel(null)}
          onSave={(saved) => {
            setNote(saved);
            setPanel(null);
            focusSearch();
          }}
        />
      ) : null}

      {panel === "parked" ? (
        <ParkedSalesDialog
          sales={parked}
          onClose={() => setPanel(null)}
          onResume={(uuid) => void resume(uuid)}
          onDiscard={(uuid) => void discard(uuid)}
          isBusy={isBusy}
        />
      ) : null}

      {panel === "openRegister" ? (
        <OpenRegisterDialog
          registers={registers}
          onClose={() => setPanel(null)}
          onOpen={(uuid, amount) => void openRegister(uuid, amount)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "cashCount" ? (
        <CashCountDialog
          summary={summary}
          onClose={() => setPanel(null)}
          onMovement={() => {
            setPanelError(null);
            setPanel("movement");
          }}
          onCloseShift={() => {
            setPanelError(null);
            setPanel("closeShift");
          }}
        />
      ) : null}

      {panel === "movement" ? (
        <CashMovementDialog
          onClose={() => void openCashCount()}
          onSave={(type, amount, reason) =>
            void saveMovement(type, amount, reason)
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "closeShift" && summary ? (
        <CloseShiftDialog
          expected={summary.expectedAmount}
          onClose={() => setPanel("cashCount")}
          onConfirm={(counted, notes) => void closeShift(counted, notes)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default PosView;
