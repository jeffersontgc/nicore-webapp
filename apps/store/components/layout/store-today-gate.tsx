"use client";

import React from "react";

import { useStoreToday } from "@/hooks/use-store-today";

/**
 * No monta a los hijos hasta conocer la zona de la tienda.
 *
 * Las vistas inicializan su estado (rango "este mes", fecha de un formulario)
 * con `today()`. Si montaran antes de que cargue el armazón, ese valor inicial
 * saldría de la zona de respaldo y, en una tienda fuera de UTC−6, quedaría
 * fijado en el día equivocado. Con `key={timeZone}` el estado se reinicia si la
 * zona cambia, en lugar de pisarlo con un efecto.
 */
const StoreTodayGate = ({ children }: { children: React.ReactNode }) => {
  const { isReady, timeZone } = useStoreToday();

  if (!isReady) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la tienda…</span>
      </div>
    );
  }

  return <React.Fragment key={timeZone}>{children}</React.Fragment>;
};

export default StoreTodayGate;
