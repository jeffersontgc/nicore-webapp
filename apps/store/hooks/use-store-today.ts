"use client";

import React from "react";

import { useShell } from "@/components/layout/shell-provider";
import { getMonthStartOf, resolveTimeZone, todayIn } from "@/lib/fechas";

interface StoreToday {
  /** Hoy, `YYYY-MM-DD`, en la zona de la sucursal o de la tienda. */
  today: () => string;
  /** El primer día del mes en curso en esa misma zona. */
  monthStart: () => string;
  timeZone: string;
  /** El shell ya cargó: la zona es la real y no el valor de respaldo. */
  isReady: boolean;
}

/**
 * El "hoy" de calendario en la zona de la sucursal, y si no tiene, la de la
 * tienda. Sin sucursal indicada se usa la única que tenga el usuario; con
 * varias, la de la tienda. Mientras el armazón carga, cae a `America/Managua`.
 *
 * Devuelve funciones y no un string para que un diálogo abierto pasada la
 * medianoche no proponga el día anterior.
 */
export const useStoreToday = (branchUuid?: string): StoreToday => {
  const { context, isLoading } = useShell();
  const branches = context?.branches ?? [];
  const branch =
    branches.find((candidate) => candidate.uuid === branchUuid) ??
    (branches.length === 1 ? branches[0] : undefined);
  const timeZone = resolveTimeZone(
    branch?.timezone,
    context?.stores[0]?.timezone,
  );

  return React.useMemo(
    (): StoreToday => ({
      timeZone,
      isReady: !isLoading,
      today: (): string => todayIn(timeZone),
      monthStart: (): string => getMonthStartOf(todayIn(timeZone)),
    }),
    [timeZone, isLoading],
  );
};
