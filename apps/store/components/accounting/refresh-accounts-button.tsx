"use client";

import React from "react";
import { activateAccounting } from "@nicore/data";
import { RefreshCw } from "lucide-react";

import Button from "@/components/ui/button";

interface RefreshAccountsButtonProps {
  storeUuid: string;
  /** Se llama tras traer las cuentas, para que quien lo usa recargue. */
  onDone?: () => void;
}

/**
 * «Traer cuentas nuevas»: vuelve a activar la contabilidad, que es idempotente,
 * para sembrar las cuentas y los enlaces que se agregaron después de activarla.
 */
const RefreshAccountsButton = ({
  storeUuid,
  onDone,
}: RefreshAccountsButtonProps) => {
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isDone, setIsDone] = React.useState<boolean>(false);

  const handleClick = async (): Promise<void> => {
    setIsBusy(true);
    setError(null);
    setIsDone(false);
    try {
      await activateAccounting(storeUuid);
      setIsDone(true);
      onDone?.();
    } catch (failure: unknown) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudieron traer las cuentas nuevas.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        size="md"
        variant="secondary"
        loading={isBusy}
        loadingText="Trayendo cuentas…"
        onClick={() => void handleClick()}
      >
        <RefreshCw size={16} aria-hidden="true" />
        Traer cuentas nuevas
      </Button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-error-texto">
          {error}
        </p>
      ) : null}
      {isDone ? (
        <p role="status" className="text-xs font-medium text-exito-texto">
          Cuentas al día. No se duplicó nada.
        </p>
      ) : null}
    </div>
  );
};

export default RefreshAccountsButton;
