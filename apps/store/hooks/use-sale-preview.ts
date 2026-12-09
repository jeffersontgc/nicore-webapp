import React from "react";
import { previewSale } from "@nicore/data";
import type { CreateSaleInput, SalePreview } from "@nicore/data";

/** Espera tras el último cambio del carrito antes de pedir el total. */
const PREVIEW_DEBOUNCE_MS = 250;

interface SettledPreview {
  /** La clave del carrito a la que responde este resultado. */
  key: string;
  errorMessage: string | null;
}

export interface UseSalePreviewResult {
  /** Último total válido del servidor; puede no corresponder al carrito actual. */
  preview: SalePreview | null;
  /** `true` si `preview` corresponde exactamente al carrito actual. */
  isCurrent: boolean;
  /** `true` mientras se espera la respuesta del carrito actual. */
  isCalculating: boolean;
  /** Error del servidor para el carrito actual, si lo hubo. */
  errorMessage: string | null;
  /** Vuelve a pedir el total del carrito actual tras un error. */
  retry: () => void;
}

const buildErrorMessage = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : "No se pudo calcular el total de la venta.";

/**
 * El total que cobrará el servidor, con impuestos y descuento prorrateado.
 *
 * Con `input === null` (carrito vacío) no se consulta: `items` exige 1..200.
 * Solo vale la respuesta del carrito más reciente; las demás se descartan.
 */
export const useSalePreview = (
  input: CreateSaleInput | null,
): UseSalePreviewResult => {
  // El efecto depende de esta clave primitiva, no del objeto recreado en cada render.
  const key = input ? JSON.stringify(input) : "";
  const [lastPreview, setLastPreview] = React.useState<{
    key: string;
    preview: SalePreview;
  } | null>(null);
  const [failure, setFailure] = React.useState<SettledPreview | null>(null);
  const [attempt, setAttempt] = React.useState<number>(0);

  const retry = React.useCallback((): void => {
    setFailure(null);
    setAttempt((current) => current + 1);
  }, []);

  React.useEffect((): (() => void) => {
    let isStale = false;
    const timer = setTimeout(
      () => {
        if (!key) {
          // Carrito vacío: lo anterior no debe asomar en el próximo carrito.
          setLastPreview(null);
          setFailure(null);
          return;
        }
        previewSale(JSON.parse(key) as CreateSaleInput)
          .then((preview) => {
            if (isStale) return;
            setLastPreview({ key, preview });
            setFailure(null);
          })
          .catch((error: unknown) => {
            if (isStale) return;
            setFailure({ key, errorMessage: buildErrorMessage(error) });
          });
      },
      key ? PREVIEW_DEBOUNCE_MS : 0,
    );

    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [key, attempt]);

  const isCurrent = Boolean(key) && lastPreview?.key === key;
  const errorMessage = failure?.key === key ? failure.errorMessage : null;

  return {
    preview: lastPreview?.preview ?? null,
    isCurrent,
    isCalculating: Boolean(key) && !isCurrent && errorMessage === null,
    errorMessage,
    retry,
  };
};
