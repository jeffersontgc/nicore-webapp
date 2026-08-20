/**
 * Lo que el armazón le pasa a cada pestaña de personal.
 *
 * El rango vive arriba y no en cada pestaña: es la misma pregunta —"¿de qué
 * quincena hablamos?"— para la asistencia, los permisos y las horas del
 * directorio, y tenerlo por pestaña obligaría a volver a elegirlo cada vez.
 */
export interface TabProps {
  storeUuid: string;
  from: string;
  to: string;
  /** Vuelve a pedir los contadores del armazón: lo llama quien escribe algo. */
  reload: () => void;
}
