"use client";

import React from "react";
import {
  addSupplierAddress,
  addSupplierContact,
  fetchSupplierAddresses,
  fetchSupplierContacts,
  fetchSupplierProducts,
  fetchSupplierProfile,
  fetchSupplierStatement,
  linkSupplierProduct,
  removeSupplierAddress,
  removeSupplierContact,
  unlinkSupplierProduct,
  updateSupplier,
  type SupplierAddress,
  type SupplierContact,
  type SupplierProductRow,
  type SupplierProfile,
  type SupplierStatementRow,
} from "@nicore/data";
import {
  BookOpenText,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  Star,
  Users,
} from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import AddressDialog from "@/components/suppliers/address-dialog";
import ContactDialog from "@/components/suppliers/contact-dialog";
import SuppliedProductDialog from "@/components/suppliers/supplied-product-dialog";
import SupplierForm from "@/components/suppliers/supplier-form";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import {
  costChange,
  debtState,
  formatDate,
  formatDateTime,
  formatQuantity,
  paymentHabit,
  SUPPLIER_STATUS,
  SUPPLIER_TYPE,
  timeAgo,
  TRANSACTION_TYPE,
} from "@/lib/supplier-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Tab = "statement" | "products" | "book";
type Panel = null | "edit" | "contact" | "address" | "product";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "statement", label: "Estado de cuenta" },
  { id: "products", label: "Qué surte" },
  { id: "book", label: "Contactos y direcciones" },
];

/**
 * La ficha de un proveedor.
 *
 * Contesta en este orden: **cuánto se le debe y desde cuándo**, **cómo se le ha
 * pagado**, **qué surte y a qué precio**, y **a quién se llama**.
 *
 * El saldo va arriba y no en una pestaña porque es la razón por la que se abre
 * esta pantalla. Debajo, el promedio de días que se tarda en pagarle contra el
 * plazo que dio: es la comparación que él hace de su lado antes de subir o bajar
 * el crédito, y conviene que la tienda la vea antes que él.
 *
 * **El estado de cuenta abre primero** y no la lista de productos, porque una
 * ficha de proveedor se consulta casi siempre con una discusión de plata
 * delante: cuánto se le debe, qué se le pagó y cuándo.
 */
const SupplierDetailView = ({ uuid }: { uuid: string }) => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [profile, setProfile] = React.useState<SupplierProfile | null>(null);
  const [contacts, setContacts] = React.useState<SupplierContact[]>([]);
  const [addresses, setAddresses] = React.useState<SupplierAddress[]>([]);
  const [statement, setStatement] = React.useState<SupplierStatementRow[]>([]);
  const [statementTotals, setStatementTotals] = React.useState<{
    closing: number;
    charged: number;
    paid: number;
    returned: number;
  }>({ closing: 0, charged: 0, paid: 0, returned: 0 });
  const [products, setProducts] = React.useState<SupplierProductRow[]>([]);

  const [tab, setTab] = React.useState<Tab>("statement");
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [editingProduct, setEditingProduct] =
    React.useState<SupplierProductRow | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  const branchUuid = branches[0]?.uuid ?? "";

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    // Las cinco consultas van juntas: la ficha se pinta entera y esperar cinco
    // viajes en cadena dejaría la pantalla saltando cada vez que llega una.
    void Promise.all([
      fetchSupplierProfile({ storeUuid: store.uuid, uuid }),
      fetchSupplierContacts({ storeUuid: store.uuid, supplierUuid: uuid }),
      fetchSupplierAddresses({ storeUuid: store.uuid, supplierUuid: uuid }),
      fetchSupplierStatement({
        storeUuid: store.uuid,
        supplierUuid: uuid,
        take: 100,
      }),
      fetchSupplierProducts({
        storeUuid: store.uuid,
        supplierUuid: uuid,
        ...(branchUuid && { branchUuid }),
        take: 100,
      }),
    ])
      .then(
        ([loadedProfile, loadedContacts, loadedAddresses, account, list]) => {
          if (!active) return;
          setProfile(loadedProfile);
          setContacts(loadedContacts);
          setAddresses(loadedAddresses);
          setStatement(account.data);
          setStatementTotals({
            closing: account.closingBalance,
            charged: account.chargedTotal,
            paid: account.paidTotal,
            returned: account.returnedTotal,
          });
          setProducts(list.data);
          setLoadError(null);
        },
      )
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (active) setIsResolved(true);
      });

    return (): void => {
      active = false;
    };
  }, [store, uuid, branchUuid, reloadToken]);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  const run = async (
    action: () => Promise<{ message: string | null }>,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setEditingProduct(null);
      notify(result.message);
      reload();
    } catch (error: unknown) {
      const message = errorText(error);
      setPanelError(message);
      // Las acciones de fila no tienen diálogo donde enseñar el error.
      if (panel === null) setLoadError(message);
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-28 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la ficha del proveedor…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  if (!profile) {
    return (
      <ErrorNote
        message={loadError ?? "Ese proveedor no existe o no es de esta tienda."}
      />
    );
  }

  const storeUuid = store.uuid;
  const state = debtState(
    profile.balance,
    profile.overdue,
    profile.worstDaysOverdue,
  );
  const habit = paymentHabit(
    profile.averageDaysToPay,
    profile.paymentTermsDays,
  );
  const statusChip = SUPPLIER_STATUS[profile.status];

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const statementColumns: Column<SupplierStatementRow>[] = [
    {
      key: "cuando",
      header: "Cuándo",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {formatDateTime(row.createdAt)}
          </p>
          {row.createdByName ? (
            <p className="truncate text-xs text-tenue">{row.createdByName}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "que",
      header: "Qué pasó",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={TRANSACTION_TYPE[row.transactionType].tone}
            label={TRANSACTION_TYPE[row.transactionType].label}
          />
          {(row.documentNumber ?? row.reference) ? (
            <span className="cifra truncate text-xs text-tenue">
              {row.documentNumber ?? row.reference}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "nota",
      header: "Nota",
      hideBelow: "lg",
      render: (row) => (
        <span className="truncate text-tenue">{row.notes ?? "—"}</span>
      ),
    },
    {
      key: "monto",
      header: "Movimiento",
      align: "right",
      render: (row) => (
        <b
          className={`cifra font-semibold whitespace-nowrap ${
            row.signedAmount > 0 ? "text-texto" : "text-exito"
          }`}
        >
          {row.signedAmount > 0 ? "+" : "−"}{" "}
          <Money amount={Math.abs(row.signedAmount)} />
        </b>
      ),
    },
    {
      key: "saldo",
      header: "Saldo después",
      align: "right",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={row.balanceAfter} />
        </span>
      ),
    },
  ];

  const productColumns: Column<SupplierProductRow>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (row) => (
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate font-medium text-texto">
            {row.isPreferred ? (
              <Star
                size={14}
                aria-label="Proveedor preferido para este producto"
                className="shrink-0 fill-violeta text-violeta"
              />
            ) : null}
            {row.productName}
            {row.variantName ? (
              <span className="text-tenue"> · {row.variantName}</span>
            ) : null}
          </p>
          <p className="cifra truncate text-xs text-tenue">
            {row.sku ?? ""}
            {row.supplierSku ? ` · él lo llama ${row.supplierSku}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "costo",
      header: "A cómo lo deja",
      align: "right",
      render: (row) => {
        const change = costChange(row.currentCost, row.lastCost);
        return row.currentCost ? (
          <div className="flex flex-col items-end">
            <b className="cifra font-semibold whitespace-nowrap text-texto">
              <Money amount={row.currentCost} />
            </b>
            {change ? (
              <span
                className={`text-[11px] font-semibold ${
                  change.tone === "error"
                    ? "text-error"
                    : change.tone === "exito"
                      ? "text-exito"
                      : "text-tenue"
                }`}
              >
                {change.label} vs. antes
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-tenue">sin precio</span>
        );
      },
    },
    {
      key: "nuestro",
      header: "Costo nuestro",
      align: "right",
      hideBelow: "md",
      render: (row) =>
        row.averageCost ? (
          <span className="cifra whitespace-nowrap text-tenue">
            <Money amount={row.averageCost} />
          </span>
        ) : (
          <span className="text-tenue">—</span>
        ),
    },
    {
      key: "condiciones",
      header: "Cómo se le pide",
      hideBelow: "lg",
      render: (row) => (
        <span className="text-xs text-tenue">
          {row.minimumOrderQuantity
            ? `mín. ${formatQuantity(row.minimumOrderQuantity)}`
            : "sin mínimo"}
          {row.leadTimeDays !== null
            ? ` · entrega en ${row.leadTimeDays} ${row.leadTimeDays === 1 ? "día" : "días"}`
            : ""}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Hay",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span
          className={`cifra whitespace-nowrap ${
            row.stock <= 0 ? "font-semibold text-error" : "text-tenue"
          }`}
        >
          {formatQuantity(row.stock)}
        </span>
      ),
    },
    {
      key: "otros",
      header: "Otros",
      align: "right",
      hideBelow: "lg",
      render: (row) =>
        row.otherSuppliers > 0 ? (
          // Saber que hay con quién comparar es la mitad de poder negociar.
          <span className="text-xs text-tenue">
            {row.otherSuppliers} más lo surte
            {row.otherSuppliers === 1 ? "" : "n"}
          </span>
        ) : (
          <span className="text-xs text-aviso">único</span>
        ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <Button
            size="md"
            variant="ghost"
            onClick={() => {
              setEditingProduct(row);
              setPanelError(null);
              setPanel("product");
            }}
          >
            Precio
          </Button>
          <Button
            size="md"
            variant="ghost"
            disabled={isBusy}
            onClick={() => {
              if (
                !confirm(
                  `¿Quitar ${row.productName} de lo que surte ${profile.name}? No borra el producto del catálogo.`,
                )
              ) {
                return;
              }
              void run(() =>
                unlinkSupplierProduct({
                  storeUuid,
                  supplierUuid: uuid,
                  variantUuid: row.variantUuid,
                }),
              );
            }}
          >
            Quitar
          </Button>
        </span>
      ),
    },
  ];

  // ─── Pintado ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-texto">
              {profile.name}
            </h1>
            <StatusChip tone={statusChip.tone} label={statusChip.label} />
            {profile.status === "ACTIVE" && profile.balance > 0 ? (
              <StatusChip tone={state.tone} label={state.label} />
            ) : null}
          </div>
          <p className="text-sm text-tenue">
            {SUPPLIER_TYPE[profile.type]}
            {profile.supplierCode ? ` · ${profile.supplierCode}` : ""}
            {profile.taxId ? ` · RUC ${profile.taxId}` : ""}
            {` · cliente suyo desde ${formatDate(profile.createdAt)}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="md"
            variant="secondary"
            href={`/purchases?proveedor=${profile.uuid}`}
          >
            Ver sus compras
          </Button>
          {isOwner ? (
            <Button
              size="md"
              onClick={() => {
                setPanelError(null);
                setPanel("edit");
              }}
            >
              <Pencil size={16} aria-hidden="true" />
              Editar
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Se le debe"
          value={<Money amount={profile.balance} compact />}
          tone={profile.overdue > 0 ? "danger" : "neutral"}
          hint={
            profile.balance > 0
              ? `${profile.openInvoiceCount} ${profile.openInvoiceCount === 1 ? "factura" : "facturas"} sin pagar`
              : "Nada pendiente"
          }
        />
        <StatCard
          label="Vencido"
          value={<Money amount={profile.overdue} compact />}
          tone={profile.overdue > 0 ? "danger" : "success"}
          hint={
            profile.worstDaysOverdue
              ? `hasta ${profile.worstDaysOverdue} ${profile.worstDaysOverdue === 1 ? "día" : "días"} de atraso`
              : "Al día"
          }
        />
        <StatCard
          label="Comprado en 12 meses"
          value={<Money amount={profile.purchasedLastYear} compact />}
          hint={`${profile.purchaseCount} ${profile.purchaseCount === 1 ? "factura" : "facturas"} en total`}
        />
        <StatCard
          label="Cuánto nos fía"
          value={<Money amount={profile.creditLimit} compact />}
          tone={profile.available < 0 ? "warning" : "neutral"}
          hint={
            profile.creditLimit > 0
              ? profile.available < 0
                ? `Pasado por C$ ${Math.abs(profile.available).toFixed(2)}`
                : `Quedan C$ ${profile.available.toFixed(2)}`
              : "Sin límite acordado"
          }
        />
      </div>

      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-tarjeta border border-exito/30 bg-exito/10 px-4 py-3 text-sm font-medium text-exito"
        >
          {toast}
        </p>
      ) : null}

      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* ─── Condiciones y contacto ───────────────────────────────────── */}

      <Card>
        <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              term: "Plazo que da",
              detail:
                profile.paymentTermsDays > 0
                  ? `${profile.paymentTermsDays} días`
                  : "De contado",
              hint: habit?.label ?? "Todavía no se le ha pagado ninguna",
              tone: habit?.tone,
            },
            {
              term: "Última compra",
              detail: timeAgo(profile.lastPurchaseDate),
              hint: profile.lastPurchaseDate
                ? formatDate(profile.lastPurchaseDate)
                : "Nunca se le ha comprado",
            },
            {
              term: "Teléfono",
              detail: profile.phone ?? "—",
              hint: profile.email ?? "Sin correo",
            },
            {
              term: "Pendiente de papeleo",
              detail:
                profile.pendingOrderCount + profile.uninvoicedReceiptCount === 0
                  ? "Nada"
                  : `${profile.pendingOrderCount + profile.uninvoicedReceiptCount} cosas`,
              // Lo que llegó sin factura es lo que hay que reclamarle, y es lo
              // que evita pagar dos veces la misma entrega.
              hint:
                profile.uninvoicedReceiptCount > 0
                  ? `${profile.uninvoicedReceiptCount} entrada${profile.uninvoicedReceiptCount === 1 ? "" : "s"} sin factura`
                  : profile.pendingOrderCount > 0
                    ? `${profile.pendingOrderCount} pedido${profile.pendingOrderCount === 1 ? "" : "s"} por llegar`
                    : "Todo facturado",
              tone:
                profile.uninvoicedReceiptCount > 0
                  ? ("aviso" as const)
                  : undefined,
            },
          ].map((item) => (
            <div key={item.term} className="min-w-0">
              <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
                {item.term}
              </dt>
              <dd className="mt-1 truncate text-[15px] font-semibold text-texto">
                {item.detail}
              </dd>
              <dd
                className={`truncate text-xs ${
                  item.tone === "aviso"
                    ? "font-medium text-aviso"
                    : item.tone === "exito"
                      ? "font-medium text-exito"
                      : "text-tenue"
                }`}
              >
                {item.hint}
              </dd>
            </div>
          ))}
        </dl>

        {profile.notes ? (
          <p className="border-t border-borde px-4 py-3 text-sm text-tenue">
            {profile.notes}
          </p>
        ) : null}
      </Card>

      {/* ─── Pestañas ─────────────────────────────────────────────────── */}

      <div
        role="tablist"
        aria-label="Secciones del proveedor"
        className="flex flex-wrap gap-1.5 border-b border-borde"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`-mb-px h-11 rounded-t-campo border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              tab === item.id
                ? "border-violeta text-violeta-texto"
                : "border-transparent text-tenue hover:text-texto"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "statement" ? (
        <Section
          title="Estado de cuenta"
          description="Cada factura suma a la deuda; cada pago y cada devolución la bajan."
          aside={
            <span className="text-sm text-tenue">
              Saldo{" "}
              <b className="cifra font-bold text-texto">
                <Money amount={statementTotals.closing} />
              </b>
            </span>
          }
          flush
        >
          {statement.length === 0 ? (
            <EmptyState
              icon={BookOpenText}
              title="Todavía no hay movimientos"
              description="Cuando se le registre una factura de compra, aparece acá con su saldo."
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
                <span className="text-tenue">
                  Facturado{" "}
                  <b className="cifra font-semibold text-texto">
                    <Money amount={statementTotals.charged} />
                  </b>
                </span>
                <span className="text-tenue">
                  Pagado{" "}
                  <b className="cifra font-semibold text-exito">
                    <Money amount={statementTotals.paid} />
                  </b>
                </span>
                {statementTotals.returned > 0 ? (
                  <span className="text-tenue">
                    Devuelto{" "}
                    <b className="cifra font-semibold text-texto">
                      <Money amount={statementTotals.returned} />
                    </b>
                  </span>
                ) : null}
              </div>
              <Table
                columns={statementColumns}
                rows={statement}
                rowKey={(row) => row.uuid}
                caption="Movimientos de la cuenta del proveedor con su saldo"
                minWidth="52rem"
              />
            </>
          )}
        </Section>
      ) : null}

      {tab === "products" ? (
        <Section
          title="Qué surte"
          description="Su precio contra el costo de la tienda, y qué hace falta para pedirle."
          aside={
            <Button
              size="md"
              variant="secondary"
              onClick={() => {
                setEditingProduct(null);
                setPanelError(null);
                setPanel("product");
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Vincular producto
            </Button>
          }
          flush
        >
          {products.length === 0 ? (
            <EmptyState
              icon={Package}
              title="Todavía no surte nada"
              description="Vinculá los productos que trae para llevar sus precios y saber a quién pedirle cuando falte algo."
            />
          ) : (
            <Table
              columns={productColumns}
              rows={products}
              rowKey={(row) => row.variantUuid}
              caption="Productos que surte este proveedor con su precio y sus condiciones"
              minWidth="66rem"
            />
          )}
        </Section>
      ) : null}

      {tab === "book" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section
            title="Contactos"
            description="A quién se llama y para qué."
            aside={
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setPanelError(null);
                  setPanel("contact");
                }}
              >
                <Plus size={16} aria-hidden="true" />
                Agregar
              </Button>
            }
            flush
          >
            {contacts.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Sin contactos"
                description="Apuntá a quién se le llama para pedir y a quién para pagar."
              />
            ) : (
              <ul className="divide-y divide-borde">
                {contacts.map((contact) => (
                  <li
                    key={contact.uuid}
                    className="flex items-start justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-texto">
                        {contact.name}
                        {contact.isPrimary ? (
                          <StatusChip tone="info" label="Principal" />
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-tenue">
                        {contact.position ?? "Sin cargo"}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                        {contact.phone ? (
                          <a
                            href={`tel:${contact.phone.replace(/\s/g, "")}`}
                            className="cifra inline-flex items-center gap-1 text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                          >
                            <Phone size={13} aria-hidden="true" />
                            {contact.phone}
                          </a>
                        ) : null}
                        {contact.email ? (
                          <a
                            href={`mailto:${contact.email}`}
                            className="truncate text-tenue transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                          >
                            {contact.email}
                          </a>
                        ) : null}
                      </p>
                    </div>

                    <Button
                      size="md"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => {
                        if (
                          !confirm(`¿Quitar a ${contact.name} de la agenda?`)
                        ) {
                          return;
                        }
                        void run(() =>
                          removeSupplierContact({
                            storeUuid,
                            uuid: contact.uuid,
                          }),
                        );
                      }}
                    >
                      Quitar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title="Direcciones"
            description="De dónde sale la factura y de dónde sale la mercadería."
            aside={
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setPanelError(null);
                  setPanel("address");
                }}
              >
                <Plus size={16} aria-hidden="true" />
                Agregar
              </Button>
            }
            flush
          >
            {addresses.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="Sin direcciones"
                description="Apuntá dónde retirar la mercadería y a dónde mandar el papeleo."
              />
            ) : (
              <ul className="divide-y divide-borde">
                {addresses.map((address) => (
                  <li
                    key={address.uuid}
                    className="flex items-start justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-texto">
                        {address.label ?? "Dirección"}
                        {address.isBilling ? (
                          <StatusChip tone="neutro" label="Factura" />
                        ) : null}
                        {address.isShipping ? (
                          <StatusChip tone="info" label="Despacho" />
                        ) : null}
                      </p>
                      <p className="text-sm text-tenue">{address.address}</p>
                      {(address.city ?? address.state) ? (
                        <p className="text-xs text-tenue">
                          {[address.city, address.state]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      ) : null}
                    </div>

                    <Button
                      size="md"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => {
                        if (!confirm("¿Quitar esta dirección?")) return;
                        void run(() =>
                          removeSupplierAddress({
                            storeUuid,
                            uuid: address.uuid,
                          }),
                        );
                      }}
                    >
                      Quitar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      ) : null}

      {/* ─── Diálogos ─────────────────────────────────────────────────── */}

      {panel === "edit" ? (
        <SupplierForm
          storeUuid={storeUuid}
          supplier={profile}
          isOwner={isOwner}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              updateSupplier({
                storeUuid,
                uuid,
                ...(profile.type === "BUSINESS"
                  ? { businessName: values.businessName }
                  : {
                      firstname: values.firstname,
                      lastname: values.lastname,
                    }),
                taxId: values.taxId,
                // Omitido = sin cambio: el servidor no deja volver a "sin declarar".
                ...(values.fiscalRegime && {
                  fiscalRegime: values.fiscalRegime,
                }),
                // `null` = volver a automático.
                irWithholdingCode: values.irWithholdingCode || null,
                isIrWithholdingExempt: values.isIrWithholdingExempt,
                email: values.email,
                phone: values.phone,
                paymentTermsDays: values.paymentTermsDays,
                creditLimit: values.creditLimit,
                status: values.status,
                notes: values.notes,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "contact" ? (
        <ContactDialog
          supplierName={profile.name}
          isFirst={contacts.length === 0}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              addSupplierContact({
                storeUuid,
                supplierUuid: uuid,
                firstname: values.firstname,
                ...(values.lastname && { lastname: values.lastname }),
                ...(values.position && { position: values.position }),
                ...(values.email && { email: values.email }),
                ...(values.phone && { phone: values.phone }),
                isPrimary: values.isPrimary || contacts.length === 0,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "address" ? (
        <AddressDialog
          supplierName={profile.name}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              addSupplierAddress({
                storeUuid,
                supplierUuid: uuid,
                ...(values.label && { label: values.label }),
                address: values.address,
                ...(values.city && { city: values.city }),
                ...(values.state && { state: values.state }),
                isBilling: values.isBilling,
                isShipping: values.isShipping,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "product" ? (
        <SuppliedProductDialog
          storeUuid={storeUuid}
          branchUuid={branchUuid}
          supplierName={profile.name}
          product={editingProduct}
          linked={products.map((row) => row.variantUuid)}
          onClose={() => {
            setPanel(null);
            setEditingProduct(null);
          }}
          onSave={(values) =>
            void run(() =>
              linkSupplierProduct({
                storeUuid,
                supplierUuid: uuid,
                variantUuid: values.variantUuid,
                ...(values.supplierSku && { supplierSku: values.supplierSku }),
                ...(values.currentCost > 0 && {
                  currentCost: values.currentCost,
                }),
                ...(values.minimumOrderQuantity > 0 && {
                  minimumOrderQuantity: values.minimumOrderQuantity,
                }),
                ...(values.leadTimeDays > 0 && {
                  leadTimeDays: values.leadTimeDays,
                }),
                isPreferred: values.isPreferred,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}
    </div>
  );
};

export default SupplierDetailView;
