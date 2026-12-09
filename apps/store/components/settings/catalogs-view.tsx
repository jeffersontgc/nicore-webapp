"use client";

import React from "react";
import Link from "next/link";
import {
  createPaymentMethod,
  createPriceList,
  createTax,
  fetchStoreCatalogs,
  setPaymentMethodActive,
  setPriceListActive,
  setTaxActive,
  updatePaymentMethod,
  updatePriceList,
  updateStoreSettings,
  updateTax,
  type PaymentMethodKind,
  type StoreCatalogPaymentMethod,
  type StoreCatalogPriceList,
  type StoreCatalogTax,
  type StoreCatalogs,
  type TaxClassification,
} from "@nicore/data";
import { Switch } from "@nicore/ui";
import {
  ChevronLeft,
  Info,
  Lock,
  Percent,
  Plus,
  Star,
  Tags,
  Wallet,
} from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Section from "@/components/ui/section";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import TextField from "@/components/ui/text-field";
import TaxClassificationFields from "@/components/settings/tax-classification-fields";
import {
  asPercent,
  fromPercent,
  isTaxRateValid,
  PAYMENT_KIND,
  PAYMENT_KINDS,
  percentForClassification,
  plural,
} from "@/lib/config-catalog-labels";
import { TAX_CLASSIFICATION_LABEL } from "@/lib/fiscal-labels";

type Tab = "impuestos" | "listas" | "cobros";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "impuestos", label: "Impuestos" },
  { id: "listas", label: "Listas de precios" },
  { id: "cobros", label: "Formas de cobro" },
];

/** El alta abierta, si hay alguna. */
type Panel = { kind: Tab } | null;

/**
 * Los catálogos de la tienda: impuestos, listas de precios y formas de cobro.
 *
 * **Nada se borra, se retira.** Ocho tablas apuntan a cada uno de los tres: una
 * venta de hace tres meses sabe con qué impuesto se cobró, con qué lista se le
 * puso precio y con qué se pagó. Retirar saca del mostrador sin tocar lo
 * registrado, y por eso cada fila enseña **cuánto se usa**: es lo único que
 * contesta si retirar algo va a doler.
 */
const CatalogsView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [tab, setTab] = React.useState<Tab>("impuestos");
  const [data, setData] = React.useState<StoreCatalogs | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStoreCatalogs(storeUuid)
      .then((res) => {
        if (!alive) return;
        setData(res);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLoadError(
          error instanceof Error ? error.message : "No se pudo cargar.",
        );
      });

    return () => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const reload = (): void => setReloadToken((t) => t + 1);

  /** Ejecuta, cuenta lo que pasó y recarga. El error se dice, no se traga. */
  const run = async (
    key: string,
    accion: () => Promise<{ message?: string | null }>,
  ): Promise<void> => {
    setBusy(key);
    setToast(null);
    try {
      const res = await accion();
      setToast(res.message ?? "Listo.");
      reload();
    } catch (error: unknown) {
      setToast(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  };

  if (isShellLoading) {
    return (
      <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
    );
  }
  if (!store) {
    return (
      <ErrorNote message="No hay una tienda elegida. Volvé a entrar y elegí una." />
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm font-medium text-tenue transition-colors hover:text-texto"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Configuración
        </Link>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-texto">
              Catálogos
            </h1>
            <p className="text-[15px] text-tenue">
              Con qué se cobra, con qué impuesto y con qué precios.
            </p>
          </div>
          <Button onClick={() => setPanel({ kind: tab })}>
            <Plus size={17} aria-hidden="true" />
            {tab === "impuestos"
              ? "Nuevo impuesto"
              : tab === "listas"
                ? "Nueva lista"
                : "Nueva forma de cobro"}
          </Button>
        </header>
      </div>

      {loadError ? <ErrorNote message={loadError} onRetry={reload} /> : null}

      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}

      <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>
          Nada de acá se borra: se{" "}
          <b className="font-semibold text-texto">retira</b>. Lo retirado deja de
          ofrecerse en el mostrador y lo ya registrado con ello no cambia — una
          venta de hace tres meses sigue sabiendo cómo se cobró.
        </span>
      </p>

      {/* Las pestañas. */}
      <div
        role="tablist"
        aria-label="Los catálogos"
        className="flex flex-wrap gap-1.5 border-b border-borde"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`-mb-px border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              tab === item.id
                ? "border-violeta text-texto"
                : "border-transparent text-tenue hover:text-texto"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {!data ? (
        loadError ? null : (
          <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
        )
      ) : tab === "impuestos" ? (
        <TaxesTab
          data={data}
          storeUuid={storeUuid}
          busy={busy}
          onRun={run}
        />
      ) : tab === "listas" ? (
        <PriceListsTab
          data={data}
          storeUuid={storeUuid}
          busy={busy}
          onRun={run}
        />
      ) : (
        <PaymentsTab data={data} storeUuid={storeUuid} busy={busy} onRun={run} />
      )}

      {panel ? (
        <NewCatalogItem
          kind={panel.kind}
          storeUuid={storeUuid}
          onClose={() => setPanel(null)}
          onDone={(message) => {
            setPanel(null);
            setToast(message);
            reload();
          }}
        />
      ) : null}
    </div>
  );
};

// ─── Piezas comunes ─────────────────────────────────────────────────────────

interface TabProps {
  data: StoreCatalogs;
  storeUuid: string;
  busy: string | null;
  onRun: (
    key: string,
    accion: () => Promise<{ message?: string | null }>,
  ) => Promise<void>;
}

/**
 * Una fila de catálogo.
 *
 * El uso va debajo del nombre y no en una columna aparte porque es lo que se
 * lee **antes** de decidir retirar, y en una tabla ancha esa columna es la
 * primera que se oculta en un teléfono.
 */
const Fila = ({
  titulo,
  chips,
  uso,
  acciones,
  atenuada,
}: {
  titulo: React.ReactNode;
  chips?: React.ReactNode;
  uso: string;
  acciones: React.ReactNode;
  atenuada: boolean;
}) => (
  <li
    className={`flex flex-wrap items-center gap-3 px-4 py-3.5 ${
      atenuada ? "opacity-60" : ""
    }`}
  >
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-texto">{titulo}</span>
        {chips}
      </div>
      <p className="mt-0.5 text-xs text-tenue">{uso}</p>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-2">{acciones}</div>
  </li>
);

// ─── Impuestos ──────────────────────────────────────────────────────────────

const TaxesTab = ({ data, storeUuid, busy, onRun }: TabProps) => {
  const [editando, setEditando] = React.useState<StoreCatalogTax | null>(null);

  if (!data.taxEnabled) {
    return (
      <Section title="Impuestos">
        <div className="p-4">
          <EmptyState
            icon={Percent}
            title="Esta tienda no traslada impuesto"
            description="Se vende con el precio tal cual. Si el negocio empieza a facturar con IVA, Nicore lo activa y esta lista pasa a usarse."
          />
        </div>
      </Section>
    );
  }

  return (
    <>
      <Section title="Impuestos" description="Lo que se le suma a la venta." flush>
        {data.taxes.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Percent}
              title="Todavía no hay ninguno"
              description="Creá el IVA para poder ponérselo a los productos."
            />
          </div>
        ) : (
          <ul className="divide-y divide-borde">
            {data.taxes.map((tax) => (
              <Fila
                key={tax.uuid}
                atenuada={!tax.isActive}
                titulo={
                  <>
                    {tax.name}{" "}
                    <span className="cifra text-tenue">{asPercent(tax.rate)}</span>
                  </>
                }
                chips={
                  <>
                    {tax.classification === "GRAVADO" ? null : (
                      <StatusChip
                        label={TAX_CLASSIFICATION_LABEL[tax.classification]}
                        tone="info"
                      />
                    )}
                    {tax.isDefault ? (
                      <StatusChip label="Se lo llevan los nuevos" tone="info" />
                    ) : null}
                    {tax.isInclusive ? (
                      <StatusChip label="Ya incluido en el precio" tone="neutro" />
                    ) : (
                      <StatusChip label="Se suma al final" tone="neutro" />
                    )}
                    {tax.isActive ? null : (
                      <StatusChip label="Retirado" tone="error" />
                    )}
                  </>
                }
                uso={`${plural(tax.variantCount, "variante lo lleva", "variantes lo llevan")} · ${plural(
                  tax.soldLineCount,
                  "línea vendida",
                  "líneas vendidas",
                )}`}
                acciones={
                  <>
                    <Button variant="ghost" onClick={() => setEditando(tax)}>
                      Cambiar
                    </Button>
                    {!tax.isDefault && tax.isActive ? (
                      <Button
                        variant="ghost"
                        loading={busy === `tax-def:${tax.uuid}`}
                        onClick={() =>
                          void onRun(`tax-def:${tax.uuid}`, () =>
                            updateStoreSettings({
                              storeUuid,
                              defaultTaxUuid: tax.uuid,
                            }),
                          )
                        }
                      >
                        <Star size={15} aria-hidden="true" />
                        Ponérselo a los nuevos
                      </Button>
                    ) : null}
                    {tax.isDefault ? (
                      <span
                        title="Es el impuesto por defecto de la tienda"
                        className="flex items-center gap-1 text-xs text-tenue"
                      >
                        <Lock size={12} aria-hidden="true" />
                        No se retira
                      </span>
                    ) : (
                      <Button
                        variant={tax.isActive ? "ghost" : "primary"}
                        loading={busy === `tax:${tax.uuid}`}
                        onClick={() =>
                          void onRun(`tax:${tax.uuid}`, () =>
                            setTaxActive({
                              storeUuid,
                              uuid: tax.uuid,
                              active: !tax.isActive,
                            }),
                          )
                        }
                      >
                        {tax.isActive ? "Retirar" : "Volver a usar"}
                      </Button>
                    )}
                  </>
                }
              />
            ))}
          </ul>
        )}
      </Section>

      {editando ? (
        <EditTax
          tax={editando}
          storeUuid={storeUuid}
          onClose={() => setEditando(null)}
          onDone={(message) => {
            setEditando(null);
            void onRun("noop", () => Promise.resolve({ message }));
          }}
        />
      ) : null}
    </>
  );
};

const EditTax = ({
  tax,
  storeUuid,
  onClose,
  onDone,
}: {
  tax: StoreCatalogTax;
  storeUuid: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) => {
  const [name, setName] = React.useState<string>(tax.name);
  const [code, setCode] = React.useState<string>(tax.code);
  const [percent, setPercent] = React.useState<string>(
    String(Math.round(tax.rate * 10000) / 100),
  );
  const [inclusive, setInclusive] = React.useState<boolean>(tax.isInclusive);
  const [classification, setClassification] = React.useState<TaxClassification>(
    tax.classification,
  );
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const rate = fromPercent(percent);

  const handleClassificationChange = (next: TaxClassification): void => {
    setClassification(next);
    setPercent(percentForClassification(next, percent));
  };
  const cambiaLaTasa = Math.round(rate * 10000) !== Math.round(tax.rate * 10000);

  const submit = async (): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      const res = await updateTax({
        storeUuid,
        uuid: tax.uuid,
        name: name.trim(),
        code: code.trim(),
        rate,
        isInclusive: inclusive,
        classification,
      });
      onDone(res.message ?? "Guardado.");
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "No se pudo guardar.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title={`Cambiar ${tax.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={() => void submit()}
            loading={isBusy}
            loadingText="Guardando…"
            disabled={name.trim().length < 1 || !isTaxRateValid(classification, rate)}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/40 bg-error/10 px-3.5 py-2.5 text-sm text-texto"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Código"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="cifra"
          />
          <TaxClassificationFields
            classification={classification}
            percent={percent}
            onClassificationChange={handleClassificationChange}
            onPercentChange={setPercent}
          />
        </div>

        <Switch
          label="El precio del estante ya lo lleva dentro"
          helper="Encendido, el impuesto se saca hacia atrás del precio; apagado, se suma al final. Es la diferencia entre que el cliente pague los C$100 que leyó o que le cobren C$115."
          checked={inclusive}
          onChange={(e) => setInclusive(e.target.checked)}
        />

        {cambiaLaTasa && tax.soldLineCount > 0 ? (
          <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
            <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>
              Este impuesto ya se cobró en{" "}
              <b className="font-semibold text-texto">
                {plural(tax.soldLineCount, "línea", "líneas")}
              </b>
              . Cambiar la tasa <b className="font-semibold text-texto">no las
              toca</b>: cada venta guarda la tasa con la que se cobró. Lo nuevo
              se cobra al {asPercent(rate)}.
            </span>
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

// ─── Listas de precios ──────────────────────────────────────────────────────

const PriceListsTab = ({ data, storeUuid, busy, onRun }: TabProps) => (
  <Section
    title="Listas de precios"
    description="La de siempre y, si hacen falta, las de mayoreo o para un cliente grande."
    flush
  >
    {data.priceLists.length === 0 ? (
      <div className="p-4">
        <EmptyState
          icon={Tags}
          title="No hay ninguna lista"
          description="La tienda vende con el precio que tiene cada producto. Una lista sirve para tener un segundo juego de precios: mayoreo, un cliente grande, una temporada."
        />
      </div>
    ) : (
      <ul className="divide-y divide-borde">
        {data.priceLists.map((lista: StoreCatalogPriceList) => (
          <Fila
            key={lista.uuid}
            atenuada={!lista.isActive}
            titulo={
              <>
                {lista.name}
                {lista.code ? (
                  <span className="cifra ml-2 text-xs text-tenue">
                    {lista.code}
                  </span>
                ) : null}
              </>
            }
            chips={
              <>
                {lista.isDefault ? (
                  <StatusChip label="La de siempre" tone="info" />
                ) : null}
                {lista.currencyCode !== "NIO" ? (
                  <StatusChip label={lista.currencyCode} tone="neutro" />
                ) : null}
                {lista.isActive ? null : (
                  <StatusChip label="Retirada" tone="error" />
                )}
              </>
            }
            uso={`${plural(lista.itemCount, "precio guardado", "precios guardados")} · ${plural(
              lista.customerCount,
              "cliente la usa",
              "clientes la usan",
            )} · ${plural(lista.saleCount, "venta", "ventas")}`}
            acciones={
              <>
                {lista.isDefault ? (
                  <span
                    title="Es la lista de siempre de la tienda"
                    className="flex items-center gap-1 text-xs text-tenue"
                  >
                    <Lock size={12} aria-hidden="true" />
                    No se retira
                  </span>
                ) : (
                  <>
                    {lista.isActive ? (
                      <Button
                        variant="ghost"
                        loading={busy === `pl-def:${lista.uuid}`}
                        onClick={() =>
                          void onRun(`pl-def:${lista.uuid}`, () =>
                            updatePriceList({
                              storeUuid,
                              uuid: lista.uuid,
                              isDefault: true,
                            }),
                          )
                        }
                      >
                        <Star size={15} aria-hidden="true" />
                        Hacerla la de siempre
                      </Button>
                    ) : null}
                    <Button
                      variant={lista.isActive ? "ghost" : "primary"}
                      loading={busy === `pl:${lista.uuid}`}
                      onClick={() =>
                        void onRun(`pl:${lista.uuid}`, () =>
                          setPriceListActive({
                            storeUuid,
                            uuid: lista.uuid,
                            active: !lista.isActive,
                          }),
                        )
                      }
                    >
                      {lista.isActive ? "Retirar" : "Volver a usar"}
                    </Button>
                  </>
                )}
              </>
            }
          />
        ))}
      </ul>
    )}
  </Section>
);

// ─── Formas de cobro ────────────────────────────────────────────────────────

const PaymentsTab = ({ data, storeUuid, busy, onRun }: TabProps) => {
  const activas = data.paymentMethods.filter((m) => m.isActive).length;

  return (
    <Section
      title="Formas de cobro"
      description="Lo que el vendedor puede elegir al cobrar."
      flush
    >
      <ul className="divide-y divide-borde">
        {data.paymentMethods.map((m: StoreCatalogPaymentMethod) => (
          <Fila
            key={m.uuid}
            atenuada={!m.isActive}
            titulo={m.name}
            chips={
              <>
                <StatusChip label={PAYMENT_KIND[m.type].label} tone="neutro" />
                {m.allowsChange ? (
                  <StatusChip label="Da vuelto" tone="info" />
                ) : null}
                {m.requiresReference ? (
                  <StatusChip label="Pide número" tone="aviso" />
                ) : null}
                {m.isActive ? null : (
                  <StatusChip label="Retirada" tone="error" />
                )}
              </>
            }
            uso={`${PAYMENT_KIND[m.type].hint} · ${plural(m.paymentCount, "cobro", "cobros")}`}
            acciones={
              <>
                <Switch
                  label={`Pedir el número de la operación en ${m.name}`}
                  hideLabel
                  checked={m.requiresReference}
                  disabled={busy === `pm-ref:${m.uuid}` || !m.isActive}
                  onChange={(e) =>
                    void onRun(`pm-ref:${m.uuid}`, () =>
                      updatePaymentMethod({
                        storeUuid,
                        uuid: m.uuid,
                        requiresReference: e.target.checked,
                      }),
                    )
                  }
                />
                {m.isActive && activas <= 1 ? (
                  <span
                    title="Sin ninguna activa la tienda no puede cobrar"
                    className="flex items-center gap-1 text-xs text-tenue"
                  >
                    <Lock size={12} aria-hidden="true" />
                    No se retira
                  </span>
                ) : (
                  <Button
                    variant={m.isActive ? "ghost" : "primary"}
                    loading={busy === `pm:${m.uuid}`}
                    onClick={() =>
                      void onRun(`pm:${m.uuid}`, () =>
                        setPaymentMethodActive({
                          storeUuid,
                          uuid: m.uuid,
                          active: !m.isActive,
                        }),
                      )
                    }
                  >
                    {m.isActive ? "Retirar" : "Volver a usar"}
                  </Button>
                )}
              </>
            }
          />
        ))}
      </ul>

      <p className="border-t border-borde px-4 py-3 text-xs text-tenue">
        El interruptor de cada fila es{" "}
        <b className="font-semibold text-texto">pedir el número de la
        operación</b>: encendido, el punto de venta no deja cerrar la venta sin
        él. El tipo —efectivo, tarjeta, transferencia— no se puede cambiar
        después de crear: el arqueo de un turno ya cerrado se calcula con él, y
        cambiarlo reescribiría cuentas de hace meses.
      </p>
    </Section>
  );
};

// ─── El alta, una para los tres ─────────────────────────────────────────────

const NewCatalogItem = ({
  kind,
  storeUuid,
  onClose,
  onDone,
}: {
  kind: Tab;
  storeUuid: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) => {
  const [name, setName] = React.useState<string>("");
  const [code, setCode] = React.useState<string>("");
  const [percent, setPercent] = React.useState<string>("15");
  const [inclusive, setInclusive] = React.useState<boolean>(false);
  const [classification, setClassification] =
    React.useState<TaxClassification>("GRAVADO");
  const [type, setType] = React.useState<PaymentMethodKind>("CASH");
  const [requiresReference, setRequiresReference] =
    React.useState<boolean>(false);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const rate = fromPercent(percent);
  const listo =
    name.trim().length >= 2 &&
    (kind !== "impuestos" || isTaxRateValid(classification, rate)) &&
    (kind === "impuestos" ? code.trim().length >= 1 : true) &&
    (kind !== "cobros" || code.trim().length >= 1) &&
    (kind !== "listas" || code.trim().length >= 1);

  const handleClassificationChange = (next: TaxClassification): void => {
    setClassification(next);
    setPercent(percentForClassification(next, percent));
  };

  const titulos: Record<Tab, string> = {
    impuestos: "Nuevo impuesto",
    listas: "Nueva lista de precios",
    cobros: "Nueva forma de cobro",
  };

  const submit = async (): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      const comun = {
        storeUuid,
        name: name.trim(),
        code: code.trim().toUpperCase(),
      };
      const res =
        kind === "impuestos"
          ? await createTax({ ...comun, rate, isInclusive: inclusive, classification })
          : kind === "listas"
            ? await createPriceList(comun)
            : await createPaymentMethod({ ...comun, type, requiresReference });
      onDone(res.message ?? "Creado.");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo crear.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title={titulos[kind]}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={() => void submit()}
            loading={isBusy}
            loadingText="Creando…"
            disabled={!listo}
          >
            Crear
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/40 bg-error/10 px-3.5 py-2.5 text-sm text-texto"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <TextField
            label="Código"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="cifra"
            helper="Corto y sin espacios. No se repite."
          />
        </div>

        {kind === "impuestos" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TaxClassificationFields
                classification={classification}
                percent={percent}
                onClassificationChange={handleClassificationChange}
                onPercentChange={setPercent}
              />
            </div>
            <Switch
              label="El precio del estante ya lo lleva dentro"
              helper="Encendido, el impuesto se saca hacia atrás del precio; apagado, se suma al final."
              checked={inclusive}
              onChange={(e) => setInclusive(e.target.checked)}
            />
          </>
        ) : null}

        {kind === "cobros" ? (
          <>
            <Select
              label="Qué clase de cobro es"
              value={type}
              onChange={(value) => setType(value as PaymentMethodKind)}
              options={PAYMENT_KINDS.map((k) => ({
                value: k,
                label: PAYMENT_KIND[k].label,
              }))}
            />
            <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
              <Wallet size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                {PAYMENT_KIND[type].hint}{" "}
                <b className="font-semibold text-texto">
                  Esto no se puede cambiar después
                </b>
                : el arqueo de los turnos ya cerrados se calcula con el tipo.
              </span>
            </p>
            <Switch
              label="Pedir el número de la operación"
              helper="El punto de venta no deja cerrar la venta sin él. Es lo que permite encontrar después el depósito en el estado del banco."
              checked={requiresReference}
              onChange={(e) => setRequiresReference(e.target.checked)}
            />
          </>
        ) : null}

        {kind === "listas" ? (
          <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
            <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>
              Queda en la moneda de la tienda. Si es la primera lista, pasa a ser
              la de siempre.
            </span>
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default CatalogsView;
