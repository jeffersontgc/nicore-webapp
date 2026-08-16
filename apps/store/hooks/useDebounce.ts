import React from "react";

/**
 * Devuelve una versión "retrasada" del valor: sólo se actualiza cuando el
 * valor deja de cambiar durante `delay` ms. Útil para inputs de texto donde
 * no querés disparar una consulta por cada tecla.
 *
 * El valor por defecto es 300 ms, que es lo que fija `docs/data.md` para los
 * campos de búsqueda. Es el punto donde la lista todavía se siente inmediata
 * y ya no se manda una consulta por pulsación.
 *
 * **No lo uses para el escaneo de códigos de barras.** El lector escribe
 * veinte caracteres en milisegundos y termina con un Enter: ahí se dispara
 * `variantByBarcode` con la cadena completa, sin esperar. Meterle 300 ms a un
 * escaneo es meterle 300 ms a cada producto de la cola.
 */
const useDebounce = <T,>(value: T, delay?: number): T => {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value);

  React.useEffect((): (() => void) => {
    const timer = setTimeout(() => setDebouncedValue(value), delay ?? 300);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
};

export default useDebounce;
