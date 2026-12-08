"use client";

import React from "react";
import {
  addCustomerAddress,
  adjustCustomerCredit,
  fetchCustomerAddresses,
  fetchCustomerProfile,
  fetchCustomerSales,
  fetchCustomerStatement,
  registerCreditPayment,
  removeCustomerAddress,
  setCreditDueDate,
  setCustomerCreditTerms,
  updateCustomer,
  type CustomerAddress,
  type CustomerProfile,
  type CustomerSaleRow,
  type CustomerStatementRow,
} from "@nicore/data";
import {
  BookOpenText,
  CalendarClock,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Scale,
  Wallet,
} from "lucide-react";

import AddressDialog from "@/components/customers/address-dialog";
import AdjustDialog from "@/components/customers/adjust-dialog";
import CreditTermsDialog from "@/components/customers/credit-terms-dialog";
import CustomerForm from "@/components/customers/customer-form";
import DueDateDialog from "@/components/customers/due-date-dialog";
import PaymentDialog from "@/components/customers/payment-dialog";
import { useShell } from "@/components/layout/shell-provider";
import { usePrintSaleDocument } from "@/hooks/use-print-sale-document";
import SaleDocumentPrintPortal from "@/components/sale-document/sale-document-print-portal";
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
  CREDIT_MOVEMENT,
  CUSTOMER_STATUS,
  CUSTOMER_TYPE,
  debtState,
  getSaleStatusChip,
  dueState,
  formatDate,
  formatDateTime,
  paymentHabit,
  timeAgo,
} from "@/lib/customer-labels";

const SaleStatusChip = ({ status }: { status: string }) => {
  const chip = getSaleStatusChip(status);
  return chip ? <StatusChip tone={chip.tone} label={chip.label} /> : null;
};

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

type Tab = "credit" | "sales" | "addresses";
type Panel =
  null | "edit" | "terms" | "payment" | "adjust" | "address" | "dueDate";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "credit", label: "Fiado" },
  { id: "sales", label: "Sus compras" },
  { id: "addresses", label: "Direcciones" },
];

/**
 * La ficha de un cliente.
 *
 * Contesta en este orden: **cuánto debe y cuánto le queda**, **qué se le fió y
 * qué abonó**, **qué compra** y **dónde vive**.
 *
 * El fiado va arriba y abre primero porque es la razón por la que se consulta
 * una ficha de cliente: casi siempre con la persona delante y una discusión de
 * plata en medio. Junto al saldo va el hábito de pago, que es lo único que
 * distingue al que debe mucho y paga puntual del que debe poco y no aparece.
 */
const CustomerDetailView = ({ uuid }: { uuid: string }) => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [profile, setProfile] = React.useState<CustomerProfile | null>(null);
  const [statement, setStatement] = React.useState<CustomerStatementRow[]>([]);
  const [statementTotals, setStatementTotals] = React.useState<{
    charged: number;
    paid: number;
  }>({ charged: 0, paid: 0 });
  const [sales, setSales] = React.useState<CustomerSaleRow[]>([]);
  const [salesTotals, setSalesTotals] = React.useState<{
    total: number;
    credit: number;
  }>({ total: 0, credit: 0 });
  const [addresses, setAddresses] = React.useState<CustomerAddress[]>([]);

  const [tab, setTab] = React.useState<Tab>("credit");
  const [openOnly, setOpenOnly] = React.useState<boolean>(false);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [activeCharge, setActiveCharge] =
    React.useState<CustomerStatementRow | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const reload = (): void => setReloadToken((token) => token + 1);
  const branchUuid = branches[0]?.uuid ?? "";

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    // Las cuatro consultas van juntas: la ficha se pinta entera y encadenarlas
    // dejaría la pantalla saltando cada vez que llega una.
    void Promise.all([
      fetchCustomerProfile({ storeUuid: store.uuid, uuid }),
      fetchCustomerStatement({
        storeUuid: store.uuid,
        customerUuid: uuid,
        openChargesOnly: openOnly || undefined,
        take: 100,
      }),
      fetchCustomerSales({
        storeUuid: store.uuid,
        customerUuid: uuid,
        take: 50,
      }),
      fetchCustomerAddresses({ storeUuid: store.uuid, customerUuid: uuid }),
    ])
      .then(([loadedProfile, account, salePage, loadedAddresses]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setStatement(account.data);
        setStatementTotals({
          charged: account.chargedTotal,
          paid: account.paidTotal,
        });
        setSales(salePage.data);
        setSalesTotals({
          total: salePage.filteredTotal,
          credit: salePage.filteredCredit,
        });
        setAddresses(loadedAddresses);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorText(error));
      })
      .finally(() => {
        if (active) setIsResolved(true);
      });

    return (): void => {
      active = false;
    };
  }, [store, uuid, openOnly, reloadToken]);

  const notify = (message: string | null): void => {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  };

  const {
    job: printJob,
    isLoading: isPrinting,
    printSale,
    clearJob: clearPrintJob,
  } = usePrintSaleDocument(store?.uuid ?? null, notify);

  const run = async (
    action: () => Promise<{ message: string | null }>,
  ): Promise<void> => {
    setIsBusy(true);
    setPanelError(null);
    try {
      const result = await action();
      setPanel(null);
      setActiveCharge(null);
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
        <span className="sr-only">Cargando la ficha del cliente…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  if (!profile) {
    return (
      <ErrorNote
        message={loadError ?? "Ese cliente no existe o no es de esta tienda."}
      />
    );
  }

  const storeUuid = store.uuid;
  const state = debtState(
    profile.balance,
    profile.overdue,
    profile.oldestDebtDays,
  );
  const habit = paymentHabit(profile.averageDaysToPay);
  const statusChip = CUSTOMER_STATUS[profile.status];

  // ─── Columnas ─────────────────────────────────────────────────────────────

  const statementColumns: Column<CustomerStatementRow>[] = [
    {
      key: "cuando",
      header: "Cuándo",
      render: (row) => (
        <div className="min-w-0">
          <p className="cifra whitespace-nowrap text-texto">
            {formatDateTime(row.createdAt)}
          </p>
          <p className="truncate text-xs text-tenue">
            {[row.branchName, row.createdByName].filter(Boolean).join(" · ") ||
              "—"}
          </p>
        </div>
      ),
    },
    {
      key: "que",
      header: "Qué pasó",
      render: (row) => (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusChip
            tone={CREDIT_MOVEMENT[row.transactionType].tone}
            label={CREDIT_MOVEMENT[row.transactionType].label}
          />
          {(row.saleNumber ?? row.reference) ? (
            <span className="cifra truncate text-xs text-tenue">
              {row.saleNumber ?? row.reference}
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
      key: "vence",
      header: "Cuándo lo paga",
      hideBelow: "md",
      render: (row) => {
        if (row.transactionType !== "CHARGE") {
          return <span className="text-tenue">—</span>;
        }
        const due = dueState(row.daysOverdue);
        return (
          <button
            type="button"
            onClick={() => {
              setActiveCharge(row);
              setPanelError(null);
              setPanel("dueDate");
            }}
            className="inline-flex items-center gap-1.5 rounded-campo px-1.5 py-1 text-left transition-colors hover:bg-superficie-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            <CalendarClock
              size={13}
              aria-hidden="true"
              className="text-tenue"
            />
            {due ? (
              <StatusChip tone={due.tone} label={due.label} />
            ) : (
              // Sin fecha no hay morosos, así que la ausencia se ofrece como
              // acción en vez de como un guion.
              <span className="text-xs font-medium text-violeta-texto">
                Poner fecha
              </span>
            )}
          </button>
        );
      },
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
      header: "Debía",
      align: "right",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          <Money amount={row.balanceAfter} />
        </span>
      ),
    },
  ];

  const saleColumns: Column<CustomerSaleRow>[] = [
    {
      key: "venta",
      header: "Venta",
      render: (row) => (
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="cifra font-medium text-texto">{row.saleNumber}</span>
            <SaleStatusChip status={row.status} />
          </p>
          <p className="truncate text-xs text-tenue">
            {[row.branchName, row.sellerName].filter(Boolean).join(" · ") ||
              "—"}
          </p>
        </div>
      ),
    },
    {
      key: "cuando",
      header: "Cuándo",
      hideBelow: "md",
      render: (row) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatDateTime(row.soldAt)}
        </span>
      ),
    },
    {
      key: "articulos",
      header: "Artículos",
      align: "right",
      hideBelow: "lg",
      render: (row) => (
        <span className="cifra text-tenue">{row.itemCount}</span>
      ),
    },
    {
      key: "fiado",
      header: "Se le fió",
      align: "right",
      render: (row) =>
        row.status === "CANCELLED" ? (
          <span className="text-xs text-tenue">—</span>
        ) : row.creditAmount > 0 ? (
          <b className="cifra font-semibold whitespace-nowrap text-aviso">
            <Money amount={row.creditAmount} />
          </b>
        ) : (
          <span className="text-xs text-tenue">pagó todo</span>
        ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (row) => (
        <b className="cifra font-semibold whitespace-nowrap text-texto">
          <Money amount={row.total} />
        </b>
      ),
    },
    {
      key: "reimprimir",
      header: "Comprobante",
      align: "right",
      render: (row) =>
        row.status === "DRAFT" ? null : (
          <Button
            size="md"
            variant="ghost"
            disabled={isPrinting}
            onClick={() => void printSale(row.uuid, "80mm")}
          >
            <Printer size={16} aria-hidden="true" />
            Reimprimir
          </Button>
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
            {CUSTOMER_TYPE[profile.type]}
            {profile.identityDocument ? ` · ${profile.identityDocument}` : ""}
            {profile.taxId ? ` · RUC ${profile.taxId}` : ""}
            {` · cliente desde ${formatDate(profile.createdAt)}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile.balance > 0 ? (
            <Button
              size="md"
              onClick={() => {
                setPanelError(null);
                setPanel("payment");
              }}
            >
              <Wallet size={16} aria-hidden="true" />
              Recibir abono
            </Button>
          ) : null}
          {isOwner ? (
            <>
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setPanelError(null);
                  setPanel("terms");
                }}
              >
                Fiado
              </Button>
              <Button
                size="md"
                variant="secondary"
                onClick={() => {
                  setPanelError(null);
                  setPanel("edit");
                }}
              >
                <Pencil size={16} aria-hidden="true" />
                Editar
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Debe"
          value={<Money amount={profile.balance} compact />}
          tone={profile.overdue > 0 ? "danger" : "neutral"}
          hint={
            profile.balance > 0
              ? `${profile.openChargeCount} ${profile.openChargeCount === 1 ? "fiado" : "fiados"} sin saldar`
              : "Nada pendiente"
          }
        />
        <StatCard
          label="Vencido"
          value={<Money amount={profile.overdue} compact />}
          tone={profile.overdue > 0 ? "danger" : "success"}
          hint={
            profile.oldestDebtDays
              ? `debe desde hace ${profile.oldestDebtDays} ${profile.oldestDebtDays === 1 ? "día" : "días"}`
              : "Al día"
          }
        />
        <StatCard
          label="Le queda de crédito"
          value={
            profile.creditEnabled ? (
              <Money amount={profile.available} compact />
            ) : (
              "—"
            )
          }
          tone={
            !profile.creditEnabled
              ? "neutral"
              : profile.available < 0
                ? "danger"
                : "neutral"
          }
          hint={
            profile.creditEnabled
              ? `de un límite de C$ ${profile.creditLimit.toFixed(2)}`
              : "No se le fía"
          }
        />
        <StatCard
          label="Comprado en 12 meses"
          value={<Money amount={profile.purchasedLastYear} compact />}
          hint={
            profile.purchaseCount > 0
              ? `${profile.purchaseCount} compras · ticket C$ ${profile.averageTicket.toFixed(2)}`
              : "Todavía no ha comprado"
          }
        />
      </div>

      {printJob ? (
        <SaleDocumentPrintPortal
          key={printJob.id}
          document={printJob.document}
          format={printJob.format}
          onDone={clearPrintJob}
        />
      ) : null}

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

      {/* ─── Datos y hábito ───────────────────────────────────────────── */}

      <Card>
        <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              term: "Cómo paga",
              detail: habit ? habit.label.split(" · ")[0] : "Sin historial",
              hint: habit
                ? (habit.label.split(" · ")[1] ?? "")
                : "Todavía no ha saldado ningún fiado",
              tone: habit?.tone,
            },
            {
              term: "Último abono",
              detail: timeAgo(profile.lastPaymentDate),
              hint: profile.lastPaymentDate
                ? formatDate(profile.lastPaymentDate)
                : "Nunca ha abonado",
            },
            {
              term: "Última compra",
              detail: timeAgo(profile.lastPurchaseDate),
              hint: profile.firstPurchaseDate
                ? `cliente desde ${formatDate(profile.firstPurchaseDate)}`
                : "Todavía no ha comprado",
            },
            {
              term: "Teléfono",
              detail: profile.phone ?? "—",
              hint: profile.email ?? "Sin correo",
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
        aria-label="Secciones del cliente"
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

      {tab === "credit" ? (
        <Section
          title="Estado de cuenta"
          description="Cada fiado sube la deuda; cada abono la baja. Los abonos saldan primero lo más viejo."
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={openOnly}
                onClick={() => setOpenOnly((value) => !value)}
                className={`h-10 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                  openOnly
                    ? "border-aviso bg-aviso/12 text-aviso"
                    : "border-borde bg-superficie-2 text-texto hover:border-violeta"
                }`}
              >
                Solo lo que debe
              </button>
              {isOwner && profile.balance > 0 ? (
                <Button
                  size="md"
                  variant="ghost"
                  onClick={() => {
                    setPanelError(null);
                    setPanel("adjust");
                  }}
                >
                  <Scale size={16} aria-hidden="true" />
                  Corregir saldo
                </Button>
              ) : null}
            </div>
          }
          flush
        >
          {statement.length === 0 ? (
            <EmptyState
              icon={BookOpenText}
              title={
                openOnly ? "No debe nada" : "Todavía no se le ha fiado nada"
              }
              description={
                openOnly
                  ? "No le queda ningún fiado sin saldar."
                  : "Cuando se le venda a crédito, aparece acá con su saldo."
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-4 border-b border-borde px-4 py-3 text-sm">
                <span className="text-tenue">
                  Fiado{" "}
                  <b className="cifra font-semibold text-texto">
                    <Money amount={statementTotals.charged} />
                  </b>
                </span>
                <span className="text-tenue">
                  Abonado{" "}
                  <b className="cifra font-semibold text-exito">
                    <Money amount={statementTotals.paid} />
                  </b>
                </span>
                <span className="text-tenue">
                  Debe{" "}
                  <b className="cifra font-bold text-texto">
                    <Money amount={profile.balance} />
                  </b>
                </span>
              </div>
              <Table
                columns={statementColumns}
                rows={statement}
                rowKey={(row) => row.uuid}
                caption="Movimientos del fiado con su saldo"
                minWidth="58rem"
              />
            </>
          )}
        </Section>
      ) : null}

      {tab === "sales" ? (
        <Section
          title="Sus compras"
          description="Qué se lleva y cuánto de eso quedó fiado."
          aside={
            <span className="text-sm text-tenue">
              {salesTotals.credit > 0 ? (
                <>
                  De{" "}
                  <b className="cifra font-semibold text-texto">
                    <Money amount={salesTotals.total} />
                  </b>{" "}
                  se le fiaron{" "}
                  <b className="cifra font-semibold text-aviso">
                    <Money amount={salesTotals.credit} />
                  </b>
                </>
              ) : (
                <>
                  Total{" "}
                  <b className="cifra font-semibold text-texto">
                    <Money amount={salesTotals.total} />
                  </b>
                </>
              )}
            </span>
          }
          flush
        >
          {sales.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Todavía no ha comprado"
              description="Sus compras aparecen acá en cuanto se le venda algo a su nombre."
            />
          ) : (
            <Table
              columns={saleColumns}
              rows={sales}
              rowKey={(row) => row.uuid}
              caption="Compras del cliente con lo que quedó fiado en cada una"
              minWidth="52rem"
            />
          )}
        </Section>
      ) : null}

      {tab === "addresses" ? (
        <Section
          title="Direcciones"
          description="A dónde se le lleva el pedido."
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
              description="Apuntá dónde vive para no preguntarlo cada vez que haya que llevarle algo."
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
                      {address.isDefault ? (
                        <StatusChip tone="info" label="La de siempre" />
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
                        removeCustomerAddress({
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
      ) : null}

      {/* ─── Diálogos ─────────────────────────────────────────────────── */}

      {panel === "edit" ? (
        <CustomerForm
          customer={profile}
          isOwner={isOwner}
          storeAllowsCredit={profile.storeAllowsCredit}
          defaultCreditLimit={profile.storeDefaultCreditLimit}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              updateCustomer({
                storeUuid,
                uuid,
                ...(profile.type === "BUSINESS"
                  ? { businessName: values.businessName }
                  : {
                      firstname: values.firstname,
                      lastname: values.lastname,
                    }),
                identityDocument: values.identityDocument,
                taxId: values.taxId,
                email: values.email,
                phone: values.phone,
                status: values.status,
                notes: values.notes,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "terms" ? (
        <CreditTermsDialog
          customer={profile}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              setCustomerCreditTerms({
                storeUuid,
                customerUuid: uuid,
                creditEnabled: values.creditEnabled,
                creditLimit: values.creditLimit,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "payment" ? (
        <PaymentDialog
          storeUuid={storeUuid}
          customerName={profile.name}
          balance={profile.balance}
          overdue={profile.overdue}
          branches={branches}
          branchUuid={branchUuid}
          onClose={() => setPanel(null)}
          onConfirm={(values) =>
            void run(() =>
              registerCreditPayment({
                storeUuid,
                customerUuid: uuid,
                branchUuid: values.branchUuid,
                amount: values.amount,
                ...(values.paymentMethodUuid && {
                  paymentMethodUuid: values.paymentMethodUuid,
                }),
                ...(values.reference && { reference: values.reference }),
                ...(values.notes && { notes: values.notes }),
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "adjust" ? (
        <AdjustDialog
          customerName={profile.name}
          balance={profile.balance}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              adjustCustomerCredit({
                storeUuid,
                customerUuid: uuid,
                amount: values.amount,
                reason: values.reason,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "address" ? (
        <AddressDialog
          customerName={profile.name}
          isFirst={addresses.length === 0}
          onClose={() => setPanel(null)}
          onSave={(values) =>
            void run(() =>
              addCustomerAddress({
                storeUuid,
                customerUuid: uuid,
                ...(values.label && { label: values.label }),
                address: values.address,
                ...(values.city && { city: values.city }),
                ...(values.state && { state: values.state }),
                isDefault: values.isDefault || addresses.length === 0,
              }),
            )
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "dueDate" && activeCharge ? (
        <DueDateDialog
          customerName={profile.name}
          charge={activeCharge}
          onClose={() => {
            setPanel(null);
            setActiveCharge(null);
          }}
          onSave={(values) =>
            void run(() =>
              setCreditDueDate({
                storeUuid,
                transactionUuid: activeCharge.uuid,
                ...(values.dueDate && { dueDate: values.dueDate }),
                ...(values.days !== undefined && { days: values.days }),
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

export default CustomerDetailView;
