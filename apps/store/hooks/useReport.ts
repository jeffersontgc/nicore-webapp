"use client";

import React from "react";

interface State<T> {
  data: T | null;
  error: string | null;
  /** Clave de la petición cuyo resultado se está mostrando. */
  loadedKey: string | null;
}

export interface ReportQuery<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  reload: () => void;
}

/**
 * Carga un reporte y deriva el estado de "cargando".
 *
 * **"Cargando" se deriva, no se guarda.** Es la clave de lo que se está
 * pidiendo comparada con la de lo último que llegó. Un `setIsLoading(true)` al
 * principio del efecto sería `setState` síncrono dentro del efecto —que React
 * 19 marca como error— y además puede quedarse encendido si una respuesta se
 * pierde. Es el mismo patrón de `audit-view.tsx`.
 *
 * `isEnabled` existe para las pestañas: cada sección de reportes pide su
 * consulta **cuando se abre**, no al entrar a la pantalla. Abrirla no tiene por
 * qué traer el ranking de productos, el arqueo de todos los turnos y la lista
 * de deudores.
 */
const useReport = <T,>(
  key: string,
  load: () => Promise<T>,
  isEnabled: boolean = true,
): ReportQuery<T> => {
  const [state, setState] = React.useState<State<T>>({
    data: null,
    error: null,
    loadedKey: null,
  });
  const [attempt, setAttempt] = React.useState<number>(0);

  const requestKey: string = `${key}#${attempt}`;
  const { loadedKey } = state;

  // `load` es una flecha nueva en cada render. Se guarda en una referencia para
  // que el efecto de carga dependa solo de la clave: si dependiera de la
  // función, se relanzaría la consulta en cada render del padre.
  //
  // La escritura va en un efecto y no en el cuerpo del render —tocar una `ref`
  // mientras se renderiza es un error de lint, y con razón—. Este efecto se
  // declara **antes** que el de carga: dentro de un mismo commit los efectos
  // corren en orden de declaración, así que la referencia ya está al día.
  const loadRef = React.useRef<() => Promise<T>>(load);

  React.useEffect((): void => {
    loadRef.current = load;
  });

  React.useEffect((): (() => void) | undefined => {
    if (!isEnabled) return undefined;

    // Volver a una pestaña ya cargada con los mismos filtros no vuelve a pedir
    // nada. Es también lo que corta el ciclo: al llegar la respuesta se escribe
    // `loadedKey`, el efecto se vuelve a evaluar y sale por aquí.
    if (loadedKey === requestKey) return undefined;

    let isCurrent = true;

    loadRef
      .current()
      .then((data: T): void => {
        if (isCurrent) setState({ data, error: null, loadedKey: requestKey });
      })
      .catch((failure: unknown): void => {
        if (!isCurrent) return;
        setState((current: State<T>) => ({
          // Se conserva lo anterior: con un fallo de red pasajero, borrar la
          // pantalla es peor que dejarla con el aviso encima.
          data: current.data,
          error:
            failure instanceof Error
              ? failure.message
              : "No se pudo cargar el reporte.",
          // Se marca como llegada igual: si no, el esqueleto se quedaría
          // girando encima del aviso de error.
          loadedKey: requestKey,
        }));
      });

    return (): void => {
      isCurrent = false;
    };
  }, [requestKey, isEnabled, loadedKey]);

  return {
    data: state.data,
    error: state.error,
    isLoading: isEnabled && loadedKey !== requestKey,
    reload: (): void => setAttempt((current: number) => current + 1),
  };
};

export default useReport;
