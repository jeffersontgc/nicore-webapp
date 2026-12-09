"use client";

import React from "react";
import Link from "next/link";
import {
  fetchStoreConfig,
  getRucError,
  normalizeRuc,
  updateStoreProfile,
  updateStoreSettings,
  type StoreConfig,
} from "@nicore/data";
import { Switch } from "@nicore/ui";
import { ChevronLeft, Info, Lock } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import PageHeader from "@/components/ui/page-header";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import TextField from "@/components/ui/text-field";

/** Los campos del negocio, en el orden en que están en el papel del RUC. */
interface ProfileForm {
  name: string;
  legalName: string;
  taxId: string;
  email: string;
  phone: string;
  address: string;
}

const toForm = (config: StoreConfig): ProfileForm => ({
  name: config.name,
  legalName: config.legalName ?? "",
  taxId: config.taxId ?? "",
  email: config.email ?? "",
  phone: config.phone ?? "",
  address: config.address ?? "",
});

const fecha = (value: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));

/**
 * Los datos de la tienda y cómo opera.
 *
 * Existe porque el dueño no podía cambiar **nada** de su propia tienda: el
 * nombre, el RUC, si se fía y con qué límite quedaban como los dejó el alta de
 * Nicore, y corregir un teléfono mal escrito pasaba por pedirlo por teléfono.
 *
 * Se parte en dos tarjetas porque son dos decisiones distintas y se guardan por
 * separado: los datos los corrige quien los tiene mal; la operación la cambia
 * quien decide cómo se vende. Un solo botón obligaría a mandar las dos cosas
 * para tocar una, y a explicar dos veces qué se guardó.
 */
const StoreDataView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [config, setConfig] = React.useState<StoreConfig | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [form, setForm] = React.useState<ProfileForm | null>(null);
  /**
   * El límite se teclea, así que lleva su propio borrador.
   *
   * Sin él habría que escribir sobre `config`, y entonces cada vez que el campo
   * pierde el foco se mandaría una petición aunque el número sea el mismo.
   */
  const [limitDraft, setLimitDraft] = React.useState<string>("");
  const [savingProfile, setSavingProfile] = React.useState<boolean>(false);
  const [savingSettings, setSavingSettings] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStoreConfig(storeUuid)
      .then((data) => {
        if (!alive) return;
        setConfig(data);
        setForm(toForm(data));
        setLimitDraft(String(data.defaultCreditLimit));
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

  const reload = (): void => setReloadToken((token) => token + 1);

  const taxIdError =
    form && config ? getRucError(form.taxId, config.taxId) : null;

  /**
   * Manda **solo lo que cambió**.
   *
   * Enviar el formulario entero borraría con una cadena vacía un dato que nadie
   * tocó, y el dueño no tiene por qué saber que abrir la pantalla y guardar le
   * puede costar la razón social.
   */
  const saveProfile = async (): Promise<void> => {
    if (!config || !form) return;
    const before = toForm(config);
    const changed: Record<string, string> = {};
    for (const key of Object.keys(form) as Array<keyof ProfileForm>) {
      if (key === "taxId") continue;
      if (form[key].trim() !== before[key].trim()) {
        changed[key] = form[key].trim();
      }
    }
    // El RUC se compara y se manda normalizado: uno viejo con guiones que no se
    // tocó no se reescribe.
    if (normalizeRuc(form.taxId) !== normalizeRuc(before.taxId)) {
      changed.taxId = normalizeRuc(form.taxId);
    }

    if (taxIdError) return;

    if (Object.keys(changed).length === 0) {
      setToast("No cambiaste nada.");
      return;
    }

    setSavingProfile(true);
    setSaveError(null);
    try {
      const result = await updateStoreProfile({ storeUuid, ...changed });
      setToast(result.message ?? "Datos guardados.");
      reload();
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : "No se pudo guardar.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  /** Los interruptores guardan solos: un interruptor con botón de guardar miente. */
  const saveSetting = async (
    patch: Parameters<typeof updateStoreSettings>[0],
  ): Promise<void> => {
    setSavingSettings(true);
    setSaveError(null);
    try {
      const result = await updateStoreSettings(patch);
      setToast(result.message ?? "Guardado.");
      reload();
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : "No se pudo guardar.",
      );
      reload();
    } finally {
      setSavingSettings(false);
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
        <PageHeader
          title="Datos de la tienda"
          description="Cómo se llama el negocio, con qué factura y cómo vende."
        />
      </div>

      {loadError ? <ErrorNote message={loadError} onRetry={reload} /> : null}
      {saveError ? <ErrorNote message={saveError} /> : null}

      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-exito/40 bg-exito-suave px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}

      {config && form ? (
        <>
          {/* ─── Lo que el dueño corrige ───────────────────────────────── */}
          <Section
            title="El negocio"
            description="Lo que sale en el ticket y en la factura."
          >
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <TextField
                label="Nombre"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                helper="Como lo conoce la gente. Es lo que va en el ticket."
              />
              <TextField
                label="Razón social"
                value={form.legalName}
                onChange={(e) =>
                  setForm({ ...form, legalName: e.target.value })
                }
                helper="El nombre legal, si es distinto del comercial."
              />
              <TextField
                label="RUC"
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                error={taxIdError ?? undefined}
                helper="14 caracteres: una letra y 13 números si es empresa, o 13 números y la letra si es persona. Los guiones se quitan solos."
                className="cifra"
              />
              <TextField
                label="Teléfono"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="cifra"
              />
              <TextField
                label="Correo"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                helper="A dónde llegan los avisos de la tienda."
              />
              <TextField
                label="Dirección"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-borde p-4">
              <Button
                variant="ghost"
                onClick={() => setForm(toForm(config))}
                disabled={savingProfile}
              >
                Deshacer
              </Button>
              <Button
                onClick={() => void saveProfile()}
                loading={savingProfile}
                loadingText="Guardando…"
                disabled={form.name.trim().length < 2 || taxIdError !== null}
              >
                Guardar los datos
              </Button>
            </div>
          </Section>

          {/* ─── La operación ──────────────────────────────────────────── */}
          <Section
            title="Cómo vende la tienda"
            description="Cada interruptor guarda solo. No hay botón que confirmar."
          >
            <div className="divide-y divide-borde">
              <div className="p-4">
                <Switch
                  label="Vender al fiado"
                  helper="Apagarlo no borra la cartera: deja de crecer. Lo que ya se debe se sigue cobrando."
                  checked={config.allowCreditSales}
                  disabled={savingSettings}
                  onChange={(e) =>
                    void saveSetting({
                      storeUuid,
                      allowCreditSales: e.target.checked,
                    })
                  }
                />
              </div>

              <div className="space-y-3 p-4">
                <TextField
                  label="Límite de fiado para un cliente nuevo"
                  value={limitDraft}
                  inputMode="decimal"
                  className="cifra text-right sm:max-w-[16rem]"
                  helper="Es el que se le pone a quien no tiene uno propio. Se puede cambiar cliente por cliente."
                  onChange={(e) =>
                    setLimitDraft(e.target.value.replace(/[^0-9.]/g, ""))
                  }
                  onBlur={() => {
                    const next = Number(limitDraft || 0);
                    if (
                      Math.round(next * 100) ===
                      Math.round(config.defaultCreditLimit * 100)
                    ) {
                      return;
                    }
                    void saveSetting({ storeUuid, defaultCreditLimit: next });
                  }}
                  disabled={savingSettings || !config.allowCreditSales}
                />
                {config.allowCreditSales ? null : (
                  <p className="text-xs text-tenue">
                    Con el fiado apagado este límite no se usa.
                  </p>
                )}
              </div>

              <div className="p-4">
                <Switch
                  label="Pagar comisiones"
                  helper="Con esto apagado no se devenga nada, aunque haya planes asignados."
                  checked={config.commissionEnabled}
                  disabled={savingSettings}
                  onChange={(e) =>
                    void saveSetting({
                      storeUuid,
                      commissionEnabled: e.target.checked,
                    })
                  }
                />
              </div>

              <div className="p-4">
                <Switch
                  label="Dejar vender sin existencia"
                  helper="Encendido, el punto de venta no frena aunque el sistema diga que no hay. Útil si la bodega va por detrás del mostrador."
                  checked={config.allowNegativeStock}
                  disabled={savingSettings}
                  onChange={(e) =>
                    void saveSetting({
                      storeUuid,
                      allowNegativeStock: e.target.checked,
                    })
                  }
                />
              </div>
            </div>
          </Section>

          {/* ─── Lo que ajusta Nicore ──────────────────────────────────── */}
          <Section
            title="Lo que ajusta Nicore"
            description="Se puede ver, no cambiar desde acá."
          >
            <div className="space-y-3 p-4">
              <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
                <Info
                  size={16}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />
                <span>
                  Estos tres{" "}
                  <b className="font-semibold text-texto">
                    cambian cómo se lee lo que ya pasó
                  </b>
                  , no solo lo que viene. Con{" "}
                  <span className="cifra">{config.salesCount}</span> ventas
                  registradas, mover la zona horaria reagruparía por día
                  informes ya cerrados, y apagar el impuesto cambiaría cómo se
                  leen totales ya cobrados. Pedilo a Nicore y se ajusta avisando
                  antes.
                </span>
              </p>

              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: "Zona horaria", value: config.timezone },
                  { label: "Moneda", value: config.currencyCode },
                  {
                    label: "Cobra impuesto",
                    value: config.taxEnabled ? "Sí" : "No",
                  },
                  { label: "Giro", value: config.businessTypeName },
                  {
                    label: "País fiscal",
                    value: config.fiscalCountryCode ?? "—",
                  },
                  { label: "Abrió", value: fecha(config.createdAt) },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-campo border border-borde px-3.5 py-3"
                  >
                    <dt className="flex items-center gap-1.5 text-xs font-semibold text-tenue">
                      <Lock size={11} aria-hidden="true" />
                      {item.label}
                    </dt>
                    <dd className="mt-1 text-[15px] font-medium text-texto">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <dl className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    label: "Ventas registradas",
                    value: String(config.salesCount),
                  },
                  { label: "Sucursales", value: String(config.branchCount) },
                  {
                    label: "Usuarios con acceso",
                    value: String(config.userCount),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-campo bg-superficie-2 px-3.5 py-3"
                  >
                    <dt className="text-xs font-semibold text-tenue">
                      {item.label}
                    </dt>
                    <dd className="cifra mt-1 text-lg font-bold text-texto">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {config.defaultPriceListName ||
              config.defaultTaxName ||
              config.defaultPaymentMethodName ? (
                <dl className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Lista de precios", config.defaultPriceListName],
                    ["Impuesto", config.defaultTaxName],
                    ["Forma de cobro", config.defaultPaymentMethodName],
                  ]
                    .filter(([, value]) => Boolean(value))
                    .map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-campo border border-borde px-3.5 py-3"
                      >
                        <dt className="text-xs font-semibold text-tenue">
                          {label} por defecto
                        </dt>
                        <dd className="mt-1 text-[15px] font-medium text-texto">
                          {value}
                        </dd>
                      </div>
                    ))}
                </dl>
              ) : (
                <p className="text-xs text-tenue">
                  Esta tienda no tiene lista de precios, impuesto ni forma de
                  cobro por defecto: cada venta los resuelve por producto.
                </p>
              )}
            </div>
          </Section>
        </>
      ) : loadError ? null : (
        <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
      )}
    </div>
  );
};

export default StoreDataView;
