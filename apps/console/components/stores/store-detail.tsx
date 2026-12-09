"use client";

import { useQuery } from "@apollo/client/react";
import { Building2, HandCoins, Store, TrendingUp } from "lucide-react";

import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Money from "@/components/ui/money";
import StatCard from "@/components/ui/stat-card";
import StatusChip from "@/components/ui/status-chip";
import StoreTaxToggle from "@/components/stores/store-tax-toggle";
import {
  FISCAL_REGIME_LABEL,
  FISCAL_REGIME_UNDECLARED,
  formatDate,
  SIN_SUSCRIPCION,
  STORE_STATUS_LABEL,
  SUBSCRIPTION_LABEL,
} from "@/lib/store-labels";
import { PLATFORM_STORE } from "@/utils/querys";
import type { PlatformStoreData } from "@/types/stores";

interface Props {
  uuid: string;
}

interface DatoProps {
  label: string;
  children: React.ReactNode;
}

const Dato = ({ label, children }: DatoProps) => {
  return (
    <div className="space-y-0.5">
      <dt className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
        {label}
      </dt>
      <dd className="text-sm text-texto">{children}</dd>
    </div>
  );
};

/**
 * Detalle de una tienda.
 *
 * Muestra lo que hay hoy: datos, plan y deuda. Las sub-páginas —suscripción,
 * módulos, límites y estado de cuenta— son rutas propias y siguen vacías,
 * porque el backend todavía no tiene las mutaciones del ciclo posterior al
 * alta (docs/console-modules.md).
 */
const StoreDetail = ({ uuid }: Props) => {
  const { data, loading, error, refetch } = useQuery<PlatformStoreData>(
    PLATFORM_STORE,
    { variables: { uuid }, fetchPolicy: "cache-and-network" },
  );

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudo cargar la tienda. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (loading && !data) return <Loader label="Cargando la tienda…" />;
  if (!data) return null;

  const store = data.platformStore;
  const suscripcion = store.subscriptionStatus
    ? SUBSCRIPTION_LABEL[store.subscriptionStatus]
    : SIN_SUSCRIPCION;
  const operativo = STORE_STATUS_LABEL[store.status];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={suscripcion.tone} label={suscripcion.label} />
        <StatusChip tone={operativo.tone} label={`Tienda ${operativo.label.toLowerCase()}`} />
        {store.trialEndsAt ? (
          <span className="text-xs text-tenue">
            Prueba hasta el {formatDate(store.trialEndsAt)}
          </span>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Plan"
          value={store.planName ?? "Sin plan"}
          hint={store.planCode ?? "Sin suscripción asignada"}
          icon={TrendingUp}
        />
        <StatCard
          label="Mensual"
          value={
            store.monthlyPrice === null ? (
              "—"
            ) : (
              <Money amount={store.monthlyPrice} compact />
            )
          }
          hint="Lo pactado con esta tienda"
          icon={HandCoins}
        />
        <StatCard
          label="Sucursales"
          value={store.branchCount}
          hint={store.branchCount === 1 ? "Solo la principal" : "Con sucursales"}
          icon={Building2}
        />
        <StatCard
          label="Debe"
          value={<Money amount={store.overdueAmount} compact />}
          hint={store.overdueAmount > 0 ? "Saldo vencido" : "Sin deuda vencida"}
          tone={store.overdueAmount > 0 ? "danger" : "success"}
          icon={Store}
        />
      </div>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Datos
          </h2>
        </header>

        <dl className="grid gap-5 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <Dato label="Nombre comercial">{store.name}</Dato>
          <Dato label="Razón social">{store.legalName ?? "—"}</Dato>
          <Dato label="RUC o cédula">{store.taxId ?? "—"}</Dato>
          <Dato label="Giro">{store.businessTypeName}</Dato>
          <Dato label="Régimen fiscal">
            {store.fiscalRegime
              ? FISCAL_REGIME_LABEL[store.fiscalRegime]
              : FISCAL_REGIME_UNDECLARED}
          </Dato>
          <Dato label="Teléfono">{store.phone ?? "—"}</Dato>
          <Dato label="Alta">{formatDate(store.createdAt)}</Dato>
          <Dato label="Dueño">{store.ownerName}</Dato>
          <Dato label="Correo del dueño">{store.ownerEmail}</Dato>
        </dl>

        <div className="border-t border-borde px-5 py-4">
          <StoreTaxToggle
            storeUuid={store.uuid}
            taxEnabled={store.taxEnabled}
          />
        </div>
      </Card>
    </>
  );
};

export default StoreDetail;
