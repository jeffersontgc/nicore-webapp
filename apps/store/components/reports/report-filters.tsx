"use client";

import type { ShellBranch } from "@nicore/data";

import { DateRangeField } from "@nicore/ui";
import Select from "@/components/ui/select";

export interface ReportRange {
  from: string;
  to: string;
  branchUuid: string;
}

interface Props {
  value: ReportRange;
  onChange: (next: ReportRange) => void;
  branches: ShellBranch[];
}

/**
 * Período y sucursal.
 *
 * Son los dos únicos filtros y van juntos arriba porque **afectan a todas las
 * pestañas a la vez**: cambiar el mes y que solo se entere la que está abierta
 * haría que dos secciones muestren períodos distintos sin decirlo.
 *
 * Sin fechas el backend usa el mes en curso, así que la pantalla abre con algo
 * útil en vez de pedir dos clics antes de enseñar nada.
 */
const ReportFilters = ({ value, onChange, branches }: Props) => {
  return (
    <section className="rounded-tarjeta border border-borde bg-superficie p-4">
      <h2 className="sr-only">Filtros del reporte</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <DateRangeField
          size="form"
          label="Período"
          from={value.from}
          to={value.to}
          onChange={(range) =>
            onChange({ ...value, from: range.from, to: range.to })
          }
        />

        {/* Con una sola sucursal el selector no ofrece ninguna decisión: se
            oculta en vez de dejar un desplegable de un solo elemento. */}
        {branches.length > 1 ? (
          <Select
            label="Sucursal"
            value={value.branchUuid}
            placeholder="Todas"
            onChange={(branchUuid) => onChange({ ...value, branchUuid })}
            options={branches.map((branch) => ({
              value: branch.uuid,
              label: branch.name,
            }))}
          />
        ) : null}
      </div>

      <p className="mt-3 text-xs text-tenue">
        Los días se cuentan en la hora de tu tienda: una venta de las ocho de la
        noche pertenece a ese día, no al siguiente.
      </p>
    </section>
  );
};

export default ReportFilters;
