"use client";

import React from "react";
import { useMutation } from "@apollo/client/react";
import { Switch } from "@nicore/ui";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import { PLATFORM_STORE, SET_PLATFORM_STORE_TAX_ENABLED } from "@/utils/querys";
import type { SetPlatformStoreTaxEnabledData } from "@/types/stores";

interface Props {
  storeUuid: string;
  taxEnabled: boolean;
}

/**
 * Interruptor de IVA de una tienda.
 *
 * Cambia cómo se cobran las ventas desde ahora y cómo se leen los reportes, así
 * que nunca guarda al mover el interruptor: primero pide confirmación.
 */
const StoreTaxToggle = ({ storeUuid, taxEnabled }: Props) => {
  const [pendingValue, setPendingValue] = React.useState<boolean | null>(null);

  const [setTaxEnabled, { loading: isSaving, error, reset }] =
    useMutation<SetPlatformStoreTaxEnabledData>(
      SET_PLATFORM_STORE_TAX_ENABLED,
      { refetchQueries: [PLATFORM_STORE] },
    );

  const handleClose = (): void => {
    setPendingValue(null);
    reset();
  };

  const handleConfirm = async (): Promise<void> => {
    if (pendingValue === null) return;
    const result = await setTaxEnabled({
      variables: { storeUuid, taxEnabled: pendingValue },
    }).catch(() => null);
    // Con error el diálogo se queda abierto mostrándolo.
    if (result) setPendingValue(null);
  };

  return (
    <>
      <Switch
        label="Cobra IVA"
        checked={taxEnabled}
        disabled={isSaving}
        onChange={(e) => setPendingValue(e.target.checked)}
        helper="Cambia cómo se cobran las ventas desde ahora."
      />

      {pendingValue === null ? null : (
        <Modal
          title={pendingValue ? "Encender el IVA" : "Apagar el IVA"}
          size="sm"
          onClose={handleClose}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={handleClose}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => void handleConfirm()}
                loading={isSaving}
                loadingText="Guardando…"
              >
                {pendingValue ? "Encender IVA" : "Apagar IVA"}
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-sm text-texto">
            <p>
              Cambia cómo se cobran las ventas desde ahora
              {pendingValue
                ? " y el régimen de la tienda pasa a general."
                : ", y cómo se leen los totales de los reportes."}
            </p>
            {error ? <ErrorNote message={error.message} /> : null}
          </div>
        </Modal>
      )}
    </>
  );
};

export default StoreTaxToggle;
