"use client";

import React from "react";
import Link from "next/link";
import {
  fetchStoreUsers,
  setStoreUserAccess,
  type StoreUser,
  type StoreUsersView as UsersView,
} from "@nicore/data";
import {
  ChevronLeft,
  Crown,
  IdCard,
  Plus,
  ShieldOff,
  UserCheck,
} from "lucide-react";

import SellerForm from "@/components/settings/seller-form";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import { Chip } from "@/components/ui/chip-group";
import PageHeader from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Pagination from "@/components/ui/pagination";
import SearchField from "@/components/ui/search-field";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import StatusChip, { type ChipTone } from "@/components/ui/status-chip";
import Table, { type Column } from "@/components/ui/table";
import TruncatedText from "@/components/ui/truncated-text";

const TAKE = 20;

/**
 * El estado que importa es el de la **membresía**, no el de la cuenta.
 *
 * Son dos cosas distintas y confundirlas cuesta caro: la cuenta puede estar
 * activa y el acceso a esta tienda retirado. Lo que decide si alguien entra y
 * vende es esto.
 */
const ACCESS: Record<StoreUser["status"], { label: string; tone: ChipTone }> = {
  ACTIVE: { label: "Entra", tone: "exito" },
  INACTIVE: { label: "Sin acceso", tone: "error" },
  SUSPENDED: { label: "Suspendido", tone: "error" },
  INVITED: { label: "Invitado", tone: "aviso" },
};

const cuando = (value: string | null): string => {
  if (!value) return "Nunca";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

/**
 * Quién entra a la tienda.
 *
 * La consulta que alimenta esta pantalla se escribió de cero porque la que
 * había —`users`— no acotaba por tienda: cualquier sesión válida, el token de
 * una vendedora incluido, listaba las cuentas de todos los negocios de la
 * plataforma. Ver pos-be/docs/multi-tenant.md.
 *
 * Lo que se da y se quita acá es el **acceso**, no la cuenta ni el expediente.
 * Es la misma distinción que hace que una liquidación no borre las ventas de
 * quien se fue.
 */
const StoreUsersScreen = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [search, setSearch] = React.useState<string>("");
  const [debounced, setDebounced] = React.useState<string>("");
  const [onlyBlocked, setOnlyBlocked] = React.useState<boolean>(false);
  const [withoutFile, setWithoutFile] = React.useState<boolean>(false);
  const [page, setPage] = React.useState<number>(1);

  const [view, setView] = React.useState<UsersView | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const [busyUuid, setBusyUuid] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState<boolean>(false);

  React.useEffect((): (() => void) => {
    const timer = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const filterKey = [
    storeUuid,
    debounced,
    onlyBlocked ? "1" : "",
    withoutFile ? "1" : "",
    page,
    reloadToken,
  ].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;
  const hasLoadedOnce = loadedKey !== null;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStoreUsers({
      storeUuid,
      search: debounced || undefined,
      status: onlyBlocked ? "INACTIVE" : undefined,
      withoutEmployeeOnly: withoutFile || undefined,
      page,
      take: TAKE,
    })
      .then((data) => {
        if (!alive) return;
        setView(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLoadError(
          error instanceof Error ? error.message : "No se pudo cargar.",
        );
      })
      .finally(() => {
        if (alive) setLoadedKey(filterKey);
      });

    return () => {
      alive = false;
    };
  }, [storeUuid, debounced, onlyBlocked, withoutFile, page, filterKey]);

  const reload = (): void => setReloadToken((token) => token + 1);

  const toggleAccess = async (row: StoreUser): Promise<void> => {
    setBusyUuid(row.membershipUuid);
    setToast(null);
    try {
      const result = await setStoreUserAccess({
        storeUuid,
        membershipUuid: row.membershipUuid,
        active: row.status !== "ACTIVE",
      });
      setToast(result.message ?? "Listo.");
      reload();
    } catch (error: unknown) {
      setToast(
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el acceso.",
      );
    } finally {
      setBusyUuid(null);
    }
  };

  const columns: Array<Column<StoreUser>> = [
    {
      key: "persona",
      header: "Persona",
      render: (row) => (
        <div className="min-w-0">
          <span className="flex items-center gap-1.5">
            <TruncatedText className="font-medium text-texto">
              {row.firstname} {row.lastname}
            </TruncatedText>
            {row.isOwner ? (
              <Crown
                size={13}
                aria-label="Dueño de la tienda"
                className="shrink-0 text-aviso-texto"
              />
            ) : null}
          </span>
          <TruncatedText className="text-xs text-tenue">{row.email}</TruncatedText>
        </div>
      ),
    },
    {
      key: "rol",
      header: "Rol",
      hideBelow: "sm",
      render: (row) => (
        <span className="text-sm text-tenue">{row.roleName}</span>
      ),
    },
    {
      key: "acceso",
      header: "Acceso",
      render: (row) => (
        <StatusChip
          label={ACCESS[row.status].label}
          tone={ACCESS[row.status].tone}
        />
      ),
    },
    {
      key: "expediente",
      header: "Expediente",
      hideBelow: "lg",
      render: (row) =>
        row.employeeUuid ? (
          <Link
            href={`/staff/${row.employeeUuid}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-violeta-texto hover:underline"
          >
            <IdCard size={14} aria-hidden="true" />
            Ver ficha
          </Link>
        ) : (
          <span className="text-xs text-tenue">Sin ficha</span>
        ),
    },
    {
      key: "entrada",
      header: "Última entrada",
      hideBelow: "lg",
      align: "right",
      render: (row) => (
        <span className="cifra text-sm text-tenue">
          {cuando(row.lastAccessAt ?? row.lastLoginAt)}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "",
      align: "right",
      render: (row) =>
        row.isOwner ? (
          // Al dueño no se le quita: quedaría la tienda sin nadie que pueda
          // volver a darlo. El servidor también lo frena; acá no se ofrece.
          <span className="text-xs text-tenue">—</span>
        ) : (
          <Button
            variant={row.status === "ACTIVE" ? "ghost" : "primary"}
            loading={busyUuid === row.membershipUuid}
            onClick={() => void toggleAccess(row)}
          >
            {row.status === "ACTIVE" ? "Quitar acceso" : "Dar acceso"}
          </Button>
        ),
    },
  ];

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

  const rows = view?.data ?? [];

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
          title="Usuarios"
          description="Quién entra a la tienda y quién puede vender."
          actions={
            <>
              <Button onClick={() => setShowForm(true)}>
                <Plus size={17} aria-hidden="true" />
                Nuevo vendedor
              </Button>
            </>
          }
        />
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

      {/* Quitar el acceso no borra nada, y conviene decirlo antes de que
          alguien lo dude en el momento de tocar el botón. */}
      <div>
        <StatGrid columns={2}>
          <StatCard
            bare
            label="Pueden entrar"
            value={String(view?.activeCount ?? 0)}
            hint="Entran a la aplicación y pueden cobrar"
            icon={UserCheck}
          />
          <StatCard
            bare
            label="Sin acceso"
            value={String(view?.blockedCount ?? 0)}
            hint="No entran. Su expediente y sus ventas siguen ahí"
            icon={ShieldOff}
            tone={view?.blockedCount ? "warning" : undefined}
          />
        </StatGrid>
      </div>

      <Section title="Las personas" flush>
        <div className="grid gap-2.5 border-b border-borde p-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <SearchField
            label="Buscar usuarios"
            placeholder="Buscar por nombre o correo…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch("");
              setPage(1);
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Chip
              label="Solo sin acceso"
              isActive={onlyBlocked}
              onClick={() => {
                setOnlyBlocked((value) => !value);
                setPage(1);
              }}
            />
            <Chip
              label="Sin expediente"
              isActive={withoutFile}
              onClick={() => {
                setWithoutFile((value) => !value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div
          className={isLoading ? "opacity-60 transition-opacity" : ""}
          aria-busy={isLoading}
        >
          {rows.length === 0 && hasLoadedOnce ? (
            <EmptyState
              icon={UserCheck}
              title={
                debounced || onlyBlocked || withoutFile
                  ? "Nadie con esos filtros"
                  : "Todavía no hay nadie más"
              }
              description={
                debounced || onlyBlocked || withoutFile
                  ? "Probá con otra búsqueda o quitá los filtros."
                  : "Dá de alta a un vendedor y podrá entrar a cobrar desde el punto de venta."
              }
            />
          ) : (
            <>
              <Table
                columns={columns}
                rows={rows}
                rowKey={(row) => row.membershipUuid}
                caption="Quién entra a la tienda, con qué rol y desde cuándo"
                minWidth="52rem"
              />
              <Pagination
                page={page}
                lastPage={view?.lastPage ?? 1}
                total={view?.total ?? 0}
                take={TAKE}
                onChange={setPage}
              />
            </>
          )}
        </div>
      </Section>

      <p className="text-xs text-tenue">
        Quitar el acceso{" "}
        <b className="font-semibold text-texto">no borra nada</b>: la persona
        deja de entrar, y su expediente, sus ventas y sus comisiones siguen
        donde estaban. Para cerrar un expediente está{" "}
        <Link href="/staff" className="text-violeta-texto hover:underline">
          Personal
        </Link>
        .
      </p>

      {showForm ? (
        <SellerForm
          storeUuid={storeUuid}
          onClose={() => setShowForm(false)}
          onDone={(message) => {
            setShowForm(false);
            setToast(message);
            reload();
          }}
        />
      ) : null}
    </div>
  );
};

export default StoreUsersScreen;
