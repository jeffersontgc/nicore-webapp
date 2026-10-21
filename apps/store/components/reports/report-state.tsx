"use client";

import ErrorNote from "@/components/ui/error-note";

interface Props {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  /** true cuando ya hay algo que pintar, aunque se esté recargando. */
  isReady: boolean;
  /** Bloques del esqueleto: aproximan la forma de lo que va a llegar. */
  skeletonRows?: number;
  children: React.ReactNode;
}

/**
 * Los tres estados de una sección: cargando, con fallo y con datos.
 *
 * El esqueleto solo aparece la **primera** vez. Al cambiar de filtro ya hay
 * datos en pantalla, y sustituirlos por bloques grises hace parpadear la
 * sección entera para acabar enseñando casi lo mismo; en su lugar se atenúa lo
 * que ya está.
 *
 * El aviso de error no reemplaza el contenido: se pone encima. Con un fallo de
 * red pasajero, borrar el reporte es peor que dejarlo con la advertencia.
 */
const ReportState = ({
  isLoading,
  error,
  onRetry,
  isReady,
  skeletonRows = 3,
  children,
}: Props) => {
  return (
    <div className="space-y-4">
      {error ? <ErrorNote message={error} onRetry={onRetry} /> : null}

      {isLoading && !isReady ? (
        <div className="space-y-3" role="status" aria-live="polite">
          {Array.from({ length: skeletonRows }, (_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-tarjeta bg-superficie-2"
            />
          ))}
          <span className="sr-only">Cargando el reporte…</span>
        </div>
      ) : (
        <div
          className={`space-y-4 transition-opacity ${
            isLoading ? "opacity-60" : ""
          }`}
          aria-busy={isLoading}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default ReportState;
