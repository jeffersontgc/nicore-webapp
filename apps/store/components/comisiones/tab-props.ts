import type { CommissionOverview } from "@nicore/data";

/**
 * Lo que el armazón le pasa a cada pestaña.
 *
 * Va en su propio archivo por lo mismo que en contabilidad: una sola firma para
 * las tres pestañas, y añadir algo al armazón no obliga a acordarse de tres
 * archivos.
 *
 * `overview` viene ya cargado porque las tres pestañas necesitan **la lista de
 * quién comisiona** —para el filtro por persona, para asignar un plan, para
 * elegir a quién se le liquida— y pedirla tres veces serían tres viajes para
 * pintar una pantalla.
 */
export interface TabProps {
  storeUuid: string;
  /** El rango elegido arriba. Es el mismo para las tres pestañas. */
  from: string;
  to: string;
  overview: CommissionOverview | null;
  /** Vuelve a pedir el resumen del armazón: lo llama quien escribe algo. */
  reload: () => void;
}
