"use client";

import React from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { Check } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import StatusChip from "@/components/ui/status-chip";
import {
  PLATFORM_BUSINESS_TYPES,
  SET_BUSINESS_TYPE_ACTIVE,
  SET_BUSINESS_TYPE_MODULES,
} from "@/utils/querys";
import type {
  BusinessTypeModuleRow,
  PlatformBusinessTypeRow,
  PlatformBusinessTypesData,
} from "@/types/platform";

interface CardProps {
  tipo: PlatformBusinessTypeRow;
  onSaved: () => void;
}

/**
 * Un giro con su plantilla editable.
 *
 * La edición es local hasta que se guarda: marcar y desmarcar seis casillas
 * disparando una mutación por clic dejaría plantillas a medio aplicar si algo
 * falla en el medio. Se manda la lista entera de una vez.
 */
const BusinessTypeCard = ({ tipo, onSaved }: CardProps) => {
  const opcionales = tipo.modules.filter((m) => !m.isCore);

  const [seleccion, setSeleccion] = React.useState<Set<string>>(
    new Set(opcionales.filter((m) => m.included).map((m) => m.code)),
  );

  const [guardar, { loading, error }] = useMutation(SET_BUSINESS_TYPE_MODULES, {
    onCompleted: onSaved,
  });

  const [setActive, { loading: cambiandoEstado }] = useMutation(
    SET_BUSINESS_TYPE_ACTIVE,
    { onCompleted: onSaved },
  );

  const original = new Set(
    opcionales.filter((m) => m.included).map((m) => m.code),
  );
  const cambiado: boolean =
    seleccion.size !== original.size ||
    [...seleccion].some((c) => !original.has(c));

  const toggle = (code: string): void => {
    setSeleccion((prev: Set<string>) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  return (
    <Card>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-texto">
            {tipo.name}
          </h3>
          <p className="text-xs text-tenue">
            {tipo.storeCount}{" "}
            {tipo.storeCount === 1 ? "tienda dada de alta" : "tiendas dadas de alta"}{" "}
            · {tipo.moduleCount} módulos en la plantilla
          </p>
        </div>

        <div className="flex items-center gap-3">
          {tipo.isActive ? (
            <StatusChip tone="exito" label="Se ofrece" />
          ) : (
            <StatusChip tone="neutro" label="Retirado" />
          )}
          <button
            type="button"
            disabled={cambiandoEstado}
            onClick={() =>
              void setActive({
                variables: {
                  input: { uuid: tipo.uuid, isActive: !tipo.isActive },
                },
              })
            }
            className="rounded-campo px-2.5 py-1 text-xs font-semibold text-tenue transition-colors hover:bg-superficie-2 hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {tipo.isActive ? "Retirar" : "Volver a ofrecer"}
          </button>
        </div>
      </header>

      <div className="px-5 py-4">
        <p className="mb-3 text-xs text-tenue">
          Lo que se precarga al dar de alta una tienda de este giro. Cambiarlo{" "}
          <strong className="font-semibold text-texto">
            no afecta a las tiendas ya creadas
          </strong>
          : sus módulos se copiaron al darlas de alta.
        </p>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {opcionales.map((m: BusinessTypeModuleRow) => (
            <label
              key={m.code}
              className="flex cursor-pointer items-center gap-2 rounded-campo px-2 py-1.5 text-sm transition-colors hover:bg-superficie-2"
            >
              <input
                type="checkbox"
                checked={seleccion.has(m.code)}
                onChange={() => toggle(m.code)}
                className="h-4 w-4 rounded-[4px] accent-violeta"
              />
              <span className="text-texto">{m.name}</span>
            </label>
          ))}
        </div>

        {/* Los base van siempre: mostrarlos como casillas sería ofrecer una
            decisión que no existe. */}
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-tenue">
          <Check size={13} aria-hidden="true" className="text-exito" />
          Siempre incluidos:{" "}
          {tipo.modules
            .filter((m) => m.isCore)
            .map((m) => m.name)
            .join(", ")}
        </p>

        {error ? (
          <div className="mt-3">
            <ErrorNote message={error.message} />
          </div>
        ) : null}
      </div>

      {cambiado ? (
        <footer className="flex justify-end gap-3 border-t border-borde px-5 py-3">
          <Button
            variant="secondary"
            type="button"
            onClick={() => setSeleccion(new Set(original))}
          >
            Descartar
          </Button>
          <Button
            type="button"
            loading={loading}
            loadingText="Guardando…"
            onClick={() =>
              void guardar({
                variables: {
                  input: {
                    businessTypeUuid: tipo.uuid,
                    moduleCodes: [...seleccion],
                  },
                },
              })
            }
          >
            Guardar plantilla
          </Button>
        </footer>
      ) : null}
    </Card>
  );
};

/** Los seis giros con su plantilla. */
const BusinessTypesView = () => {
  const { data, loading, error, refetch } = useQuery<PlatformBusinessTypesData>(
    PLATFORM_BUSINESS_TYPES,
  );

  if (error && !data) {
    return (
      <ErrorNote
        message={`No se pudieron cargar los giros. ${error.message}`}
        onRetry={() => void refetch()}
      />
    );
  }

  if (loading && !data) return <Loader label="Cargando los giros…" />;

  return (
    <>
      {(data?.platformBusinessTypes ?? []).map((t: PlatformBusinessTypeRow) => (
        // `key` con el recuento: al guardar, la tarjeta se remonta con la
        // plantilla nueva y el estado local no queda desfasado.
        <BusinessTypeCard
          key={`${t.uuid}-${t.moduleCount}`}
          tipo={t}
          onSaved={() => void refetch()}
        />
      ))}
    </>
  );
};

export default BusinessTypesView;
