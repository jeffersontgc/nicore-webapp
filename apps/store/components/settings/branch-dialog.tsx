"use client";

import React from "react";
import {
  createBranch,
  updateBranch,
  type Branch,
  type SuccessResponse,
} from "@nicore/data";
import { TriangleAlert } from "lucide-react";

import BranchInvoicingFields from "@/components/settings/branch-invoicing-fields";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import {
  mapInvoicingError,
  useBranchInvoicingForm,
  type InvoicingFieldErrors,
} from "@/hooks/use-branch-invoicing-form";

interface Props {
  /** Ausente para dar de alta; presente para editar. */
  branch?: Branch;
  storeUuid: string;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Alta y edición de una sucursal.
 *
 * Es el mismo formulario para las dos cosas porque los campos son idénticos, y
 * dos diálogos gemelos se desincronizan al primer campo nuevo.
 *
 * El **código va en mayúsculas mientras se escribe**, no al guardar: el backend
 * lo normaliza igual, pero verlo cambiar después de enviar hace dudar de si se
 * guardó lo que se escribió.
 */
const BranchDialog = ({ branch, storeUuid, onClose, onDone }: Props) => {
  const isEditing = Boolean(branch);

  const [name, setName] = React.useState<string>(branch?.name ?? "");
  const [code, setCode] = React.useState<string>(branch?.code ?? "");
  const [address, setAddress] = React.useState<string>(branch?.address ?? "");
  const [phone, setPhone] = React.useState<string>(branch?.phone ?? "");
  const [isSaving, setIsSaving] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<InvoicingFieldErrors>({});
  const invoicing = useBranchInvoicingForm(branch);

  const isInvalid: boolean = name.trim().length < 2 || code.trim().length < 2;

  const handleSubmit = async (): Promise<void> => {
    setError(null);
    setFieldErrors({});
    setIsSaving(true);

    try {
      const result: SuccessResponse = isEditing
        ? await updateBranch({
            uuid: branch!.uuid,
            name: name.trim(),
            code: code.trim(),
            address: address.trim(),
            phone: phone.trim(),
            ...invoicing.buildPatch(),
          })
        : await createBranch({
            storeUuid,
            name: name.trim(),
            code: code.trim(),
            address: address.trim() || undefined,
            phone: phone.trim() || undefined,
          });

      if (result.status === "ok") onDone();
    } catch (failure) {
      const message =
        failure instanceof Error
          ? failure.message
          : "No se pudo guardar la sucursal.";
      const mapped = isEditing ? mapInvoicingError(message) : null;
      if (mapped) setFieldErrors(mapped);
      else setError(message);
      setIsSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={isEditing ? `Editar ${branch!.name}` : "Nueva sucursal"}
      subtitle={
        isEditing
          ? undefined
          : "Nace abierta y heredando la configuración de la tienda."
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={isInvalid}
            loading={isSaving}
            loadingText="Guardando…"
            onClick={() => void handleSubmit()}
          >
            {isEditing ? "Guardar" : "Crear sucursal"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-4 py-3 text-sm font-medium text-error-texto"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            {error}
          </p>
        ) : null}

        <TextField
          label="Nombre"
          value={name}
          autoFocus
          onChange={(e) => setName(e.target.value)}
          placeholder="Sucursal Mercado"
        />

        <TextField
          label="Código"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="MERC"
          helper="Va en las facturas de esta sucursal. Letras, números y guiones."
        />

        <TextField
          label="Dirección"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />

        <TextField
          label="Teléfono"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        {isEditing ? (
          <BranchInvoicingFields
            series={invoicing.series}
            authorizationNumber={invoicing.authorizationNumber}
            authorizationDate={invoicing.authorizationDate}
            errors={fieldErrors}
            onSeriesChange={invoicing.setSeries}
            onAuthorizationNumberChange={invoicing.setAuthorizationNumber}
            onAuthorizationDateChange={invoicing.setAuthorizationDate}
          />
        ) : null}
      </div>
    </Modal>
  );
};

export default BranchDialog;
