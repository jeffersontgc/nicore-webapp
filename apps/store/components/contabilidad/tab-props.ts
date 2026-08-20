import type { AccountingOverview } from "@nicore/data";

/**
 * Lo que el armazón le pasa a cada pestaña.
 *
 * Va en su propio archivo para que las nueve pestañas compartan **una** firma:
 * con el tipo repetido en cada una, añadir algo al armazón obliga a tocar nueve
 * archivos y a acordarse de los nueve.
 */
export interface TabProps {
  storeUuid: string;
  /** El rango que se eligió arriba. Es el mismo para todas las pestañas. */
  from: string;
  to: string;
  /** El estado del libro, ya cargado por el armazón. */
  overview: AccountingOverview | null;
  /** Vuelve a pedir el resumen del armazón: lo llama quien escribe algo. */
  reload: () => void;
}
