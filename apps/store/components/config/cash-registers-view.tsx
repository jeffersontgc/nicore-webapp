"use client";

import React from "react";
import {
  createCashRegister,
  fetchCashRegisterList,
  updateCashRegister,
  type CashRegister,
} from "@nicore/data";
import { Calculator, TriangleAlert } from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/** Código sugerido a partir del nombre: `Caja principal` → `CAJA-PRINCIPAL`. */
const suggestCode = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);

interface FormProps {
  branches: Array<{ uuid: string; name: string }>;
  /** Si viene, se edita; si no, se crea. */
  register: CashRegister | null;
  onClose: () => void;
  onSave: (values: {
    branchUuid: string;
    name: string;
    code: string;
  }) => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * Alta y edición de una caja.
 *
 * **La sucursal no se puede cambiar al editar.** Los turnos y los arqueos de
 * esa caja ya están contados en la sucursal donde ocurrieron, y moverla
 * reescribiría el pasado. Si la caja se mudó de verdad, se desactiva y se crea
 * otra.
 */
const RegisterDialog = ({
  branches,
  register,
  onClose,
  onSave,
  isBusy,
  error,
}: FormProps) => {
  const isEditing = Boolean(register);
  const [branchUuid, setBranchUuid] = React.useState<string>(
    register?.storeBranch?.uuid ?? branches[0]?.uuid ?? "",
  );
  const [name, setName] = React.useState<string>(register?.name ?? "");
  const [code, setCode] = React.useState<string>(register?.code ?? "");
  const [codeTouched, setCodeTouched] = React.useState<boolean>(isEditing);

  const effectiveCode = codeTouched ? code : suggestCode(name);
  const canSave = name.trim().length >= 2 && effectiveCode.length >= 1;

  return (
    <Modal
      title={isEditing ? "Editar la caja" : "Nueva caja"}
      subtitle={
        isEditing
          ? "La sucursal no se cambia: sus turnos ya están contados donde ocurrieron."
          : "Una caja es el mueble donde se guarda el efectivo. Se crea una vez y después solo se abre y se cierra cada turno."
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                branchUuid,
                name: name.trim(),
                code: effectiveCode,
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Crear la caja"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="register-branch"
            className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
          >
            Sucursal
          </label>
          <select
            id="register-branch"
            value={branchUuid}
            onChange={(e) => setBranchUuid(e.target.value)}
            disabled={isEditing}
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto disabled:opacity-60 focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            {branches.map((b) => (
              <option key={b.uuid} value={b.uuid}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="register-name"
            className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
          >
            Nombre
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Por ejemplo: Caja principal"
            className="h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>

        <div>
          <label
            htmlFor="register-code"
            className="mb-2 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
          >
            Código
          </label>
          <input
            id="register-code"
            type="text"
            autoComplete="off"
            value={effectiveCode}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(e.target.value.toUpperCase());
            }}
            className="cifra h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-base text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
          <p className="mt-1.5 text-xs text-tenue">
            Único dentro de la sucursal. Sale en los reportes, así que conviene
            que sea corto: letras, números y guiones.
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-3.5 py-3 text-sm font-medium text-error"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

/**
 * Las cajas registradoras de la tienda.
 *
 * **Se desactivan, no se borran.** Una caja con turnos cerrados no se puede
 * eliminar sin llevarse el historial por delante; desactivarla la saca del
 * punto de venta y deja los arqueos donde están.
 */
const CashRegistersView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branches = context?.branches ?? [];
  const isOwner = context?.isOwner ?? false;

  const [registers, setRegisters] = React.useState<CashRegister[]>([]);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = React.useState<boolean>(false);
  const [editing, setEditing] = React.useState<CashRegister | null>(null);
  const [dialogError, setDialogError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  /**
   * Cada alta o cambio incrementa esto y la lista vuelve a pedirse.
   *
   * El contador evita escribir estado en el cuerpo del efecto: la acción solo
   * marca que la lista quedó vieja, y el efecto es el único que la lee.
   */
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  React.useEffect((): (() => void) => {
    if (!store) return () => undefined;
    let active = true;

    fetchCashRegisterList({ storeUuid: store.uuid, take: 50 })
      .then((page) => {
        if (!active) return;
        setRegisters(page.data);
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
  }, [store, reloadToken]);

  const save = async (values: {
    branchUuid: string;
    name: string;
    code: string;
  }): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    setDialogError(null);
    try {
      if (editing) {
        await updateCashRegister({
          storeUuid: store.uuid,
          uuid: editing.uuid,
          name: values.name,
          code: values.code,
        });
      } else {
        await createCashRegister({ storeUuid: store.uuid, ...values });
      }
      setIsDialogOpen(false);
      setEditing(null);
      reload();
    } catch (error: unknown) {
      setDialogError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const toggle = async (register: CashRegister): Promise<void> => {
    if (!store) return;
    if (
      register.isActive &&
      !confirm(
        `¿Desactivar ${register.name}? Deja de aparecer en el punto de venta; sus turnos cerrados no se tocan.`,
      )
    ) {
      return;
    }
    setIsBusy(true);
    try {
      await updateCashRegister({
        storeUuid: store.uuid,
        uuid: register.uuid,
        isActive: !register.isActive,
      });
      reload();
    } catch (error: unknown) {
      setLoadError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-10 w-64 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-56 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando las cajas…</span>
      </div>
    );
  }

  if (!store) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const columns: Column<CashRegister>[] = [
    {
      key: "nombre",
      header: "Caja",
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{row.name}</p>
          <p className="cifra truncate text-xs text-tenue">{row.code}</p>
        </div>
      ),
    },
    {
      key: "sucursal",
      header: "Sucursal",
      hideBelow: "sm",
      render: (row) => (
        <span className="text-tenue">{row.storeBranch?.name ?? "—"}</span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => (
        <StatusChip
          tone={row.isActive ? "exito" : "neutro"}
          label={row.isActive ? "Activa" : "Desactivada"}
        />
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) =>
        isOwner ? (
          <span className="flex justify-end gap-1">
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                setEditing(row);
                setDialogError(null);
                setIsDialogOpen(true);
              }}
            >
              Editar
            </Button>
            <Button
              size="md"
              variant="ghost"
              onClick={() => void toggle(row)}
              disabled={isBusy}
            >
              {row.isActive ? "Desactivar" : "Activar"}
            </Button>
          </span>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Cajas
          </h1>
          <p className="text-sm text-tenue">
            Cajas registradoras por sucursal. Sin al menos una activa, el punto
            de venta no puede abrir turno.
          </p>
        </div>

        {isOwner ? (
          <Button
            size="md"
            onClick={() => {
              setEditing(null);
              setDialogError(null);
              setIsDialogOpen(true);
            }}
          >
            Nueva caja
          </Button>
        ) : null}
      </header>

      {loadError ? (
        <ErrorNote message={loadError} onRetry={() => void reload()} />
      ) : null}

      <Section
        title="Las cajas de la tienda"
        description="Una caja es el mueble donde se guarda el efectivo. Cada turno se abre y se cierra sobre una de ellas."
        flush
      >
        {registers.length === 0 ? (
          <EmptyState
            icon={Calculator}
            title="Todavía no hay ninguna caja"
            description={
              isOwner
                ? "Creá la primera para poder abrir turno y empezar a vender."
                : "Pedile al dueño que cree una para poder abrir turno."
            }
          />
        ) : (
          <Table
            columns={columns}
            rows={registers}
            rowKey={(row) => row.uuid}
            caption="Cajas registradoras de la tienda con su sucursal y su estado"
            minWidth="38rem"
          />
        )}
      </Section>

      {isDialogOpen ? (
        <RegisterDialog
          branches={branches}
          register={editing}
          onClose={() => {
            setIsDialogOpen(false);
            setEditing(null);
          }}
          onSave={(values) => void save(values)}
          isBusy={isBusy}
          error={dialogError}
        />
      ) : null}
    </div>
  );
};

export default CashRegistersView;
