"use client";

import type { CourierOption } from "@nicore/data";

import Select, { type SelectOption } from "@/components/ui/select";

interface Props {
  couriers: CourierOption[];
  value: string;
  onChange: (uuid: string) => void;
  /** Nombre del campo; con `hideLabel` solo lo oye el lector de pantalla. */
  label: string;
  hideLabel?: boolean;
  /** `sm` en barras de filtros y filas de tabla, `md` en formularios. */
  fieldSize?: "sm" | "md";
  /** Qué se ve sin elegir. En un filtro es "Cualquiera", en un alta "Nadie". */
  placeholder?: string;
  disabled?: boolean;
  /** Clases del contenedor (ancho). */
  className?: string;
}

const buildCourierLabel = (courier: CourierOption): string =>
  `${courier.name}${
    courier.openCount > 0 ? ` · lleva ${courier.openCount}` : " · sin nada"
  }`;

/**
 * Quién lleva la entrega.
 *
 * Un desplegable y no un buscador porque una tienda tiene dos o tres personas
 * repartiendo, no doscientas.
 *
 * **Enseña cuántas lleva cada uno** junto al nombre, y esa cifra es la razón de
 * que el componente exista en vez de un `Select` suelto: sin ella, el reparto
 * se le carga siempre al mismo —al que primero viene a la cabeza— y las diez
 * entregas de la tarde salen todas con la misma persona.
 */
const CourierSelect = ({
  couriers,
  value,
  onChange,
  label,
  hideLabel = false,
  fieldSize = "md",
  placeholder = "Sin asignar",
  disabled = false,
  className,
}: Props) => {
  const options: SelectOption[] = couriers.map((courier) => ({
    value: courier.uuid,
    label: buildCourierLabel(courier),
  }));

  return (
    <Select
      label={label}
      hideLabel={hideLabel}
      fieldSize={fieldSize}
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
    />
  );
};

export default CourierSelect;
