"use client";

import React from "react";
import {
  fetchSuppliers,
  supplierName,
  type SupplierOption,
} from "@nicore/data";

interface Props {
  storeUuid: string;
  value: string;
  onChange: (uuid: string, supplier: SupplierOption | null) => void;
  label?: string;
  /** Deja elegir "todos". En un formulario de alta no tiene sentido. */
  allowEmpty?: boolean;
  disabled?: boolean;
  /**
   * Avisa con el proveedor elegido en cuanto se carga la lista (y si cambia el
   * valor desde afuera, como al facturar una recepción). Tiene que ser estable.
   */
  onResolved?: (supplier: SupplierOption | null) => void;
}

const FIELD =
  "h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3.5 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto disabled:opacity-60 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden";

/**
 * El selector de proveedor.
 *
 * Es un desplegable y no un buscador porque una tienda tiene diez o veinte
 * proveedores, no quinientos: con esa cantidad, ver la lista entera es más
 * rápido que teclear. El día que sean cientos, esto se cambia por el mismo
 * buscador con saldo que usa inventario.
 *
 * Enseña los **días de plazo** junto al nombre porque es lo que decide el
 * vencimiento de la factura, y verlo al elegir evita la sorpresa después.
 */
const SupplierSelect = ({
  storeUuid,
  value,
  onChange,
  label = "Proveedor",
  allowEmpty = false,
  disabled = false,
  onResolved,
}: Props) => {
  const [suppliers, setSuppliers] = React.useState<SupplierOption[]>([]);

  React.useEffect((): (() => void) => {
    let active = true;

    fetchSuppliers({ storeUuid, status: "ACTIVE", take: 100 })
      .then((page) => {
        if (active) setSuppliers(page.data);
      })
      .catch(() => undefined);

    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  React.useEffect((): void => {
    onResolved?.(suppliers.find((s) => s.uuid === value) ?? null);
  }, [suppliers, value, onResolved]);

  return (
    <div>
      <label
        htmlFor="supplier-select"
        className="mb-1.5 block text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase"
      >
        {label}
      </label>
      <select
        id="supplier-select"
        value={value}
        disabled={disabled}
        onChange={(e) =>
          onChange(
            e.target.value,
            suppliers.find((s) => s.uuid === e.target.value) ?? null,
          )
        }
        className={FIELD}
      >
        <option value="">
          {allowEmpty ? "Todos los proveedores" : "Elegí un proveedor"}
        </option>
        {suppliers.map((supplier) => (
          <option key={supplier.uuid} value={supplier.uuid}>
            {supplierName(supplier)}
            {supplier.paymentTermsDays > 0
              ? ` · ${supplier.paymentTermsDays} días`
              : ""}
          </option>
        ))}
      </select>

      {suppliers.length === 0 ? (
        <p className="mt-1.5 text-xs text-tenue">
          Todavía no hay proveedores activos. Se dan de alta en Proveedores.
        </p>
      ) : null}
    </div>
  );
};

export default SupplierSelect;
