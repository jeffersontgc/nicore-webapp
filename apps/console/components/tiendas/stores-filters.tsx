"use client";

import { Search, X } from "lucide-react";

import Select from "@/components/ui/select";
import type { SubscriptionStatus } from "@/types/dashboard";
import type { BusinessTypeOption, PlanOption } from "@/types/stores";

export interface StoreFilters {
  search: string;
  subscriptionStatus: SubscriptionStatus | "";
  planCode: string;
  businessTypeUuid: string;
}

export const EMPTY_FILTERS: StoreFilters = {
  search: "",
  subscriptionStatus: "",
  planCode: "",
  businessTypeUuid: "",
};

const ESTADOS: { value: SubscriptionStatus; label: string }[] = [
  { value: "TRIAL", label: "En prueba" },
  { value: "ACTIVE", label: "Al día" },
  { value: "OVERDUE", label: "En mora" },
  { value: "SUSPENDED", label: "Suspendida" },
  { value: "CANCELLED", label: "Cancelada" },
];

interface Props {
  value: StoreFilters;
  onChange: (next: StoreFilters) => void;
  businessTypes: BusinessTypeOption[];
  plans: PlanOption[];
}

/**
 * Barra de filtros del listado.
 *
 * El buscador escribe en el estado inmediato; quien lo retrasa es
 * `useDebounce` en la vista, no este componente — aquí el input tiene que
 * responder a cada tecla o se siente trabado.
 *
 * Los selects, en cambio, disparan al instante: un clic, una consulta
 * (docs/data.md).
 */
const StoresFilters = ({ value, onChange, businessTypes, plans }: Props) => {
  const hasFilters: boolean =
    value.search !== "" ||
    value.subscriptionStatus !== "" ||
    value.planCode !== "" ||
    value.businessTypeUuid !== "";

  return (
    <div className="flex flex-wrap items-end gap-3 px-5 py-4">
      <div className="min-w-[240px] flex-1 space-y-1.5">
        <label
          htmlFor="buscar-tienda"
          className="block text-xs font-semibold text-texto"
        >
          Buscar
        </label>
        <div className="relative">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue"
          />
          <input
            id="buscar-tienda"
            type="search"
            value={value.search}
            onChange={(e) => onChange({ ...value, search: e.target.value })}
            placeholder="Nombre de la tienda o correo del dueño"
            className="h-10 w-full rounded-campo border border-borde bg-superficie pr-3 pl-9 text-sm text-texto transition-colors placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
        </div>
      </div>

      <div className="w-[170px]">
        <Select
          label="Estado"
          placeholder="Todos"
          value={value.subscriptionStatus}
          onChange={(e) =>
            onChange({
              ...value,
              subscriptionStatus: e.target.value as SubscriptionStatus | "",
            })
          }
          options={ESTADOS.map((s) => ({ value: s.value, label: s.label }))}
        />
      </div>

      <div className="w-[150px]">
        <Select
          label="Plan"
          placeholder="Todos"
          value={value.planCode}
          onChange={(e) => onChange({ ...value, planCode: e.target.value })}
          options={plans.map((p: PlanOption) => ({
            value: p.code,
            label: p.name,
          }))}
        />
      </div>

      <div className="w-[190px]">
        <Select
          label="Giro"
          placeholder="Todos"
          value={value.businessTypeUuid}
          onChange={(e) =>
            onChange({ ...value, businessTypeUuid: e.target.value })
          }
          options={businessTypes.map((b: BusinessTypeOption) => ({
            value: b.uuid,
            label: b.name,
          }))}
        />
      </div>

      {hasFilters ? (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTERS)}
          className="flex h-10 items-center gap-1.5 rounded-campo px-3 text-xs font-semibold text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          <X size={14} aria-hidden="true" />
          Limpiar
        </button>
      ) : null}
    </div>
  );
};

export default StoresFilters;
