"use client";

import type { CourierOption } from "@nicore/data";

interface Props {
  couriers: CourierOption[];
  value: string;
  onChange: (uuid: string) => void;
  id?: string;
  /**
   * El nombre accesible cuando no hay `<label>` al lado.
   *
   * En la fila de la pizarra el desplegable va suelto, sin etiqueta visible, y
   * sin esto un lector de pantalla solo anuncia "lista desplegable".
   */
  ariaLabel?: string;
  /** Qué se ve sin elegir. En un filtro es "Cualquiera", en un alta "Nadie". */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

const FIELD =
  "h-12 w-full rounded-campo border border-borde bg-superficie-2 px-3.5 text-[15px] text-texto focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta";

/**
 * Quién lleva la entrega.
 *
 * Un desplegable y no un buscador porque una tienda tiene dos o tres personas
 * repartiendo, no doscientas.
 *
 * **Enseña cuántas lleva cada uno** junto al nombre, y esa cifra es la razón de
 * que el componente exista en vez de un `<select>` suelto: sin ella, el reparto
 * se le carga siempre al mismo —al que primero viene a la cabeza— y las diez
 * entregas de la tarde salen todas con la misma persona.
 */
const CourierSelect = ({
  couriers,
  value,
  onChange,
  id,
  ariaLabel,
  placeholder = "Sin asignar",
  disabled = false,
  className = "",
}: Props) => {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`${FIELD} ${className}`}
    >
      <option value="">{placeholder}</option>
      {couriers.map((courier) => (
        <option key={courier.uuid} value={courier.uuid}>
          {courier.name}
          {courier.openCount > 0
            ? ` · lleva ${courier.openCount}`
            : " · sin nada"}
        </option>
      ))}
    </select>
  );
};

export default CourierSelect;
