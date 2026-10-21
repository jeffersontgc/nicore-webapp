"use client";

import React from "react";
import {
  fetchBranches,
  setBranchStatus,
  setMainBranch,
  updateBranchSettings,
  type Branch,
} from "@nicore/data";
import {
  Building2,
  MapPin,
  Phone,
  Plus,
  Star,
  TriangleAlert,
} from "lucide-react";

import BranchDialog from "@/components/settings/branch-dialog";
import Button from "@/components/ui/button";
import InheritToggle from "@/components/ui/inherit-toggle";
import Modal from "@/components/ui/modal";
import { useShell } from "@/components/layout/shell-provider";

type Dialog =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; branch: Branch }
  | { kind: "settings"; branch: Branch };

/** Lo que la tienda dice hoy, para que "Heredar" no sea una incógnita. */
const STORE_DEFAULTS = {
  allowNegativeStock: "No permite vender sin existencias",
  allowCreditSales: "Permite vender al fiado",
  commissionEnabled: "No liquida comisiones",
  cashSessionPerUser: "Una caja compartida",
};

const BranchesView = () => {
  const { context } = useShell();
  const storeUuid = context?.stores[0]?.uuid ?? "";

  const [branches, setBranches] = React.useState<Branch[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<Dialog>({ kind: "none" });
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async (): Promise<void> => {
    try {
      setBranches(await fetchBranches());
      setError(null);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudieron cargar las sucursales.",
      );
    }
  }, []);

  React.useEffect((): (() => void) => {
    let isCurrent = true;
    fetchBranches()
      .then((list) => {
        if (isCurrent) setBranches(list);
      })
      .catch((failure: unknown) => {
        if (isCurrent) {
          setError(
            failure instanceof Error
              ? failure.message
              : "No se pudieron cargar las sucursales.",
          );
        }
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  /** Envuelve una acción para que la fila enseñe que está trabajando. */
  const run = async (uuid: string, action: () => Promise<unknown>) => {
    setBusy(uuid);
    setError(null);
    try {
      await action();
      await load();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "No se pudo completar.",
      );
    }
    setBusy(null);
  };

  if (branches === null && !error) {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-tarjeta bg-superficie-2"
          />
        ))}
        <span className="sr-only">Cargando sucursales…</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Sucursales
          </h1>
          <p className="mt-0.5 text-sm text-tenue">
            Cada una factura con su propio código y puede tener su propia
            configuración.
          </p>
        </div>

        <Button type="button" onClick={() => setDialog({ kind: "create" })}>
          <Plus size={17} aria-hidden="true" />
          Nueva sucursal
        </Button>
      </header>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
        >
          <TriangleAlert size={17} aria-hidden="true" className="mt-px shrink-0" />
          {error}
        </p>
      ) : null}

      <ul className="space-y-3">
        {(branches ?? []).map((branch) => {
          const isClosed = branch.status === "INACTIVE";
          const isBusy = busy === branch.uuid;

          return (
            <li
              key={branch.uuid}
              className={`rounded-tarjeta border bg-superficie p-4 transition-opacity ${
                isClosed ? "border-borde opacity-70" : "border-borde"
              } ${isBusy ? "opacity-50" : ""}`}
            >
              <div className="flex flex-wrap items-start gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-campo ${
                    branch.isMain
                      ? "bg-violeta-suave text-violeta-texto"
                      : "bg-superficie-2 text-tenue"
                  }`}
                >
                  <Building2 size={19} aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-texto">
                      {branch.name}
                    </h2>
                    <span className="cifra rounded-full bg-superficie-2 px-2 py-0.5 text-[11px] font-semibold text-tenue">
                      {branch.code}
                    </span>
                    {branch.isMain ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violeta-suave px-2 py-0.5 text-[11px] font-semibold text-violeta-texto">
                        <Star size={11} aria-hidden="true" />
                        Casa matriz
                      </span>
                    ) : null}
                    {/* El estado va con palabra, no solo con el atenuado. */}
                    {isClosed ? (
                      <span className="rounded-full bg-aviso/15 px-2 py-0.5 text-[11px] font-semibold text-aviso">
                        Cerrada
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-tenue">
                    {branch.address ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={13} aria-hidden="true" />
                        {branch.address}
                      </span>
                    ) : null}
                    {branch.phone ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={13} aria-hidden="true" />
                        {branch.phone}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-borde pt-3">
                <Button
                  size="md"
                  variant="secondary"
                  type="button"
                  disabled={isBusy}
                  onClick={() => setDialog({ kind: "edit", branch })}
                >
                  Editar
                </Button>

                <Button
                  size="md"
                  variant="secondary"
                  type="button"
                  disabled={isBusy}
                  onClick={() => setDialog({ kind: "settings", branch })}
                >
                  Configurar
                </Button>

                {!branch.isMain && !isClosed ? (
                  <Button
                    size="md"
                    variant="ghost"
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void run(branch.uuid, () => setMainBranch(branch.uuid))
                    }
                  >
                    Hacer casa matriz
                  </Button>
                ) : null}

                {/* La casa matriz no ofrece cerrar: el backend lo rechaza, y un
                    botón que siempre falla es peor que no tenerlo. */}
                {!branch.isMain ? (
                  <Button
                    size="md"
                    variant="ghost"
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void run(branch.uuid, () =>
                        setBranchStatus(branch.uuid, isClosed),
                      )
                    }
                  >
                    {isClosed ? "Reabrir" : "Cerrar"}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {dialog.kind === "create" || dialog.kind === "edit" ? (
        <BranchDialog
          key={dialog.kind === "edit" ? dialog.branch.uuid : "new"}
          branch={dialog.kind === "edit" ? dialog.branch : undefined}
          storeUuid={storeUuid}
          onClose={() => setDialog({ kind: "none" })}
          onDone={() => {
            setDialog({ kind: "none" });
            void load();
          }}
        />
      ) : null}

      {dialog.kind === "settings" ? (
        <SettingsDialog
          key={dialog.branch.uuid}
          branch={dialog.branch}
          onClose={() => setDialog({ kind: "none" })}
          onDone={() => {
            setDialog({ kind: "none" });
            void load();
          }}
        />
      ) : null}
    </div>
  );
};

interface SettingsProps {
  branch: Branch;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Configuración de una sucursal.
 *
 * **Solo se envían los campos que cambiaron.** El backend distingue tres
 * estados —ausente, `null` y valor—, así que mandar el objeto entero
 * sobreescribiría lo que no se tocó.
 */
const SettingsDialog = ({ branch, onClose, onDone }: SettingsProps) => {
  const initial = branch.settings;

  const [values, setValues] = React.useState({
    allowNegativeStock: initial?.allowNegativeStock ?? null,
    allowCreditSales: initial?.allowCreditSales ?? null,
    commissionEnabled: initial?.commissionEnabled ?? null,
    cashSessionPerUser: initial?.cashSessionPerUser ?? null,
  });
  const [isSaving, setIsSaving] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (key: keyof typeof values) => (value: boolean | null) =>
    setValues((current) => ({ ...current, [key]: value }));

  const handleSave = async (): Promise<void> => {
    setError(null);
    setIsSaving(true);

    // Solo lo que cambió respecto de lo que había.
    const changed: Record<string, boolean | null> = {};
    (Object.keys(values) as Array<keyof typeof values>).forEach((key) => {
      if (values[key] !== (initial?.[key] ?? null)) changed[key] = values[key];
    });

    if (Object.keys(changed).length === 0) {
      onClose();
      return;
    }

    try {
      await updateBranchSettings({ branchUuid: branch.uuid, ...changed });
      onDone();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudo guardar la configuración.",
      );
      setIsSaving(false);
    }
  };

  return (
    <Modal
      size="lg"
      onClose={onClose}
      title={`Configurar ${branch.name}`}
      subtitle="Lo que no se toque sigue lo que diga la tienda."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            loading={isSaving}
            loadingText="Guardando…"
            onClick={() => void handleSave()}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div>
        {error ? (
          <p
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            {error}
          </p>
        ) : null}

        <InheritToggle
          label="Vender sin existencias"
          helper="Deja cerrar una venta aunque el sistema diga que no queda producto."
          value={values.allowNegativeStock}
          onChange={set("allowNegativeStock")}
          inheritedLabel={STORE_DEFAULTS.allowNegativeStock}
        />

        <InheritToggle
          label="Vender al fiado"
          helper="Permite dejar una venta a cuenta del cliente."
          value={values.allowCreditSales}
          onChange={set("allowCreditSales")}
          inheritedLabel={STORE_DEFAULTS.allowCreditSales}
        />

        <InheritToggle
          label="Comisiones"
          helper="Liquida comisión al vendedor por lo que vende en esta sucursal."
          value={values.commissionEnabled}
          onChange={set("commissionEnabled")}
          inheritedLabel={STORE_DEFAULTS.commissionEnabled}
        />

        <InheritToggle
          label="Caja por vendedor"
          helper="Cada vendedor abre y cierra su propia caja, en vez de una compartida."
          value={values.cashSessionPerUser}
          onChange={set("cashSessionPerUser")}
          inheritedLabel={STORE_DEFAULTS.cashSessionPerUser}
        />
      </div>
    </Modal>
  );
};

export default BranchesView;
