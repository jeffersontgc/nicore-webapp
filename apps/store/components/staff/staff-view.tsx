"use client";

import React from "react";
import { fetchStaffDirectory, type StaffDirectory } from "@nicore/data";
import { DateRangeField } from "@nicore/ui";
import {
  AlertTriangle,
  Building2,
  CalendarCheck,
  CalendarOff,
  IdCard,
  Wallet,
} from "lucide-react";

import AttendanceTab from "@/components/staff/attendance-tab";
import DirectoryTab from "@/components/staff/directory-tab";
import LeavesTab from "@/components/staff/leaves-tab";
import OrgTab from "@/components/staff/org-tab";
import { useShell } from "@/components/layout/shell-provider";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import StatCard from "@/components/ui/stat-card";
import { useStoreToday } from "@/hooks/use-store-today";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo cargar el personal.";

type TabKey = "directorio" | "asistencia" | "permisos" | "organizacion";

const TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { key: "directorio", label: "Personas", icon: IdCard },
  { key: "asistencia", label: "Asistencia", icon: CalendarCheck },
  { key: "permisos", label: "Permisos", icon: CalendarOff },
  { key: "organizacion", label: "Áreas y cargos", icon: Building2 },
];

/**
 * Personal.
 */
const StaffView = () => {
  const { today, monthStart } = useStoreToday();
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? null;

  const [tab, setTab] = React.useState<TabKey>("directorio");
  const [from, setFrom] = React.useState<string>(() => monthStart());
  const [to, setTo] = React.useState<string>(() => today());

  const [counters, setCounters] = React.useState<StaffDirectory | null>(null);
  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const filterKey = [from, to, reloadToken].join("|");
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const isLoading = loadedKey !== filterKey;

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStaffDirectory({ storeUuid, from, to, page: 1, take: 1 })
      .then((loaded) => {
        if (!alive) return;
        setCounters(loaded);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(errorText(error));
      })
      .finally(() => {
        if (!alive) return;
        setLoadedKey(filterKey);
        setIsResolved(true);
      });

    return (): void => {
      alive = false;
    };
  }, [storeUuid, filterKey, from, to]);

  const reload = (): void => setReloadToken((token) => token + 1);

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando el personal…</span>
      </div>
    );
  }

  if (!store || !storeUuid) {
    return <ErrorNote message="No hay una tienda asignada a esta cuenta." />;
  }

  const shared = { storeUuid, from, to, reload };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Personal
          </h1>
          <p className="text-sm text-tenue">
            Gestión de equipo, asistencia en tiempo real, permisos y nómina de {store.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <DateRangeField
            label="Cuándo"
            clearable={false}
            from={from}
            to={to}
            onChange={(range) => {
              setFrom(range.from);
              setTo(range.to);
            }}
          />
        </div>
      </header>

      {loadError ? <ErrorNote message={loadError} /> : null}

      {/* ─── Banner de Alertas Pendientes ─────────────────────────────────── */}

      {counters &&
      (counters.pendingLeaveCount > 0 ||
        counters.expiringDocumentCount > 0 ||
        counters.withoutContractCount > 0) ? (
        <div className="flex flex-col gap-2 rounded-tarjeta border border-aviso/30 bg-aviso/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-aviso">
            <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-texto">
              Cosas que están esperando por vos:
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {counters.pendingLeaveCount > 0 ? (
              <button
                type="button"
                onClick={() => setTab("permisos")}
                className="inline-flex items-center gap-1.5 rounded-campo border border-aviso/30 bg-superficie px-3 py-1.5 text-xs font-semibold text-texto shadow-xs transition-colors hover:border-aviso hover:bg-aviso/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <b className="cifra text-aviso">{counters.pendingLeaveCount}</b>{" "}
                {counters.pendingLeaveCount === 1
                  ? "permiso pendiente"
                  : "permisos pendientes"}
              </button>
            ) : null}

            {counters.withoutContractCount > 0 ? (
              <button
                type="button"
                onClick={() => setTab("directorio")}
                className="inline-flex items-center gap-1.5 rounded-campo border border-aviso/30 bg-superficie px-3 py-1.5 text-xs font-semibold text-texto shadow-xs transition-colors hover:border-aviso hover:bg-aviso/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <b className="cifra text-aviso">{counters.withoutContractCount}</b>{" "}
                sin contrato
              </button>
            ) : null}

            {counters.expiringDocumentCount > 0 ? (
              <button
                type="button"
                onClick={() => setTab("directorio")}
                className="inline-flex items-center gap-1.5 rounded-campo border border-aviso/30 bg-superficie px-3 py-1.5 text-xs font-semibold text-texto shadow-xs transition-colors hover:border-aviso hover:bg-aviso/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <b className="cifra text-aviso">{counters.expiringDocumentCount}</b>{" "}
                {counters.expiringDocumentCount === 1
                  ? "documento por vencer"
                  : "documentos por vencer"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ─── Cifras Principales ────────────────────────────────────────────── */}

      <div
        className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${
          isLoading ? "opacity-60 transition-opacity" : ""
        }`}
        aria-busy={isLoading}
      >
        <StatCard
          label="Están adentro ahora"
          value={String(counters?.clockedInCount ?? 0)}
          tone={(counters?.clockedInCount ?? 0) > 0 ? "success" : "neutral"}
          hint={`de ${counters?.activeCount ?? 0} que están de alta`}
          icon={CalendarCheck}
        />
        <StatCard
          label="De permiso hoy"
          value={String(counters?.onLeaveCount ?? 0)}
          tone={(counters?.onLeaveCount ?? 0) > 0 ? "warning" : "neutral"}
          hint="Permisos ya autorizados para hoy"
          icon={CalendarOff}
        />
        <StatCard
          label="Nómina del mes"
          value={<Money amount={counters?.monthlyPayroll ?? 0} compact />}
          hint="La suma de los sueldos base, sin comisiones ni horas extra"
          icon={Wallet}
        />
        <StatCard
          label="Gente en la ficha"
          value={String(counters?.total ?? 0)}
          hint={`${counters?.activeCount ?? 0} activos, ${Math.max(0, (counters?.total ?? 0) - (counters?.activeCount ?? 0))} inactivos`}
          icon={IdCard}
        />
      </div>

      {/* ─── Las pestañas ──────────────────────────────────────────────────── */}

      <div
        role="tablist"
        aria-label="Secciones de personal"
        className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          const index = TABS.findIndex((item) => item.key === tab);
          const next =
            event.key === "ArrowRight"
              ? (index + 1) % TABS.length
              : (index - 1 + TABS.length) % TABS.length;
          setTab(TABS[next].key);
        }}
      >
        {TABS.map((item) => {
          const isActive = tab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setTab(item.key)}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-campo border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                isActive
                  ? "border-violeta bg-violeta-suave text-violeta-texto"
                  : "border-borde bg-superficie text-texto hover:border-violeta"
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              {item.label}
              {item.key === "permisos" &&
              (counters?.pendingLeaveCount ?? 0) > 0 ? (
                <span className="cifra rounded-full bg-aviso px-1.5 text-xs font-bold text-white">
                  {counters?.pendingLeaveCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === "directorio" ? <DirectoryTab {...shared} /> : null}
        {tab === "asistencia" ? <AttendanceTab {...shared} /> : null}
        {tab === "permisos" ? <LeavesTab {...shared} /> : null}
        {tab === "organizacion" ? <OrgTab {...shared} /> : null}
      </div>
    </div>
  );
};

export default StaffView;
