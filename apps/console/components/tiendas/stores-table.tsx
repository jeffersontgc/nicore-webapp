import Link from "next/link";

import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import {
  formatDate,
  SIN_SUSCRIPCION,
  SUBSCRIPTION_LABEL,
} from "@/lib/store-labels";
import type { PlatformStoreRow } from "@/types/stores";

interface Props {
  rows: PlatformStoreRow[];
  /** Ver la nota de `prefetch` en `StatCard`: solo lo apagan los fixtures. */
  prefetch?: boolean;
}

/**
 * La tabla, separada de la consulta que la alimenta.
 *
 * Las cifras van a la derecha y con `tabular-nums` (la clase `.cifra`): una
 * columna de montos con dígitos de ancho variable no se puede recorrer con la
 * vista, que es justo para lo que sirve (docs/brand.md, sección 4).
 */
const StoresTable = ({ rows, prefetch }: Props) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-borde text-left">
            <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Tienda
            </th>
            <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Dueño
            </th>
            <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Plan
            </th>
            <th className="px-5 py-3 text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Estado
            </th>
            <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Mensual
            </th>
            <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Debe
            </th>
            <th className="px-5 py-3 text-right text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
              Alta
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-borde">
          {rows.map((row: PlatformStoreRow) => {
            const estado = row.subscriptionStatus
              ? SUBSCRIPTION_LABEL[row.subscriptionStatus]
              : SIN_SUSCRIPCION;

            return (
              <tr
                key={row.uuid}
                className="transition-colors hover:bg-superficie-2"
              >
                <td className="px-5 py-3">
                  <Link
                    href={`/tiendas/${row.uuid}`}
                    prefetch={prefetch}
                    className="block font-medium text-texto hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                  >
                    {row.name}
                  </Link>
                  <span className="text-xs text-tenue">
                    {row.businessTypeName}
                    {row.branchCount > 1
                      ? ` · ${row.branchCount} sucursales`
                      : ""}
                  </span>
                </td>

                <td className="px-5 py-3">
                  <span className="block text-texto">{row.ownerName}</span>
                  <span className="text-xs text-tenue">{row.ownerEmail}</span>
                </td>

                <td className="px-5 py-3 text-tenue">{row.planName ?? "—"}</td>

                <td className="px-5 py-3">
                  <StatusChip tone={estado.tone} label={estado.label} />
                </td>

                <td className="px-5 py-3 text-right">
                  {row.monthlyPrice === null ? (
                    <span className="text-tenue">—</span>
                  ) : (
                    <Money amount={row.monthlyPrice} />
                  )}
                </td>

                <td className="px-5 py-3 text-right">
                  {row.overdueAmount > 0 ? (
                    <span className="font-semibold text-error">
                      <Money amount={row.overdueAmount} />
                    </span>
                  ) : (
                    <span className="text-tenue">—</span>
                  )}
                </td>

                <td className="cifra px-5 py-3 text-right text-xs text-tenue">
                  {formatDate(row.createdAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default StoresTable;
