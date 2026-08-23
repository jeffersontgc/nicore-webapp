import type {
  DeliveryPaymentStatus,
  DeliveryStatus,
  DeliveryType,
} from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/*
 * Las fechas salen de `lib/fechas.ts`, que distingue un **día** de un
 * **instante**.
 *
 * Estaban definidas acá con `new Date(iso)` formateado en la zona del
 * navegador, y eso corre un día hacia atrás cualquier fecha de calendario: la
 * API las manda como medianoche UTC y en Nicaragua (UTC−6) el 9 se leía como
 * el 8. Se reexportan para no tocar los sitios que ya las importan de este
 * archivo.
 */
import { formatDate, formatDateTime } from "@/lib/fechas";

export { formatDate, formatDateTime };

/**
 * Los estados del reparto, dichos como en la tienda.
 *
 * "Salió" y no "en tránsito": lo primero es lo que se contesta por teléfono
 * cuando el cliente pregunta, y lo segundo hay que traducirlo mentalmente.
 */
export const DELIVERY_STATUS: Record<
  DeliveryStatus,
  { label: string; tone: ChipTone }
> = {
  PENDING: { label: "Por preparar", tone: "neutro" },
  PREPARING: { label: "Preparando", tone: "info" },
  READY: { label: "Lista", tone: "info" },
  IN_TRANSIT: { label: "Salió", tone: "aviso" },
  DELIVERED: { label: "Entregada", tone: "exito" },
  FAILED: { label: "No se pudo", tone: "error" },
  CANCELLED: { label: "Cancelada", tone: "neutro" },
  RETURNED: { label: "Devuelta", tone: "error" },
};

/** Cómo se dice el paso en el botón que lo da. */
export const ADVANCE_LABEL: Record<DeliveryStatus, string> = {
  PENDING: "Volver a pendiente",
  PREPARING: "Empezar a preparar",
  READY: "Marcar lista",
  IN_TRANSIT: "Marcar que salió",
  DELIVERED: "Marcar entregada",
  FAILED: "No se pudo entregar",
  CANCELLED: "Cancelar",
  RETURNED: "La devolvieron",
};

export const DELIVERY_TYPE: Record<
  DeliveryType,
  { label: string; short: string }
> = {
  PICKUP: { label: "Retiro en tienda", short: "Retiro" },
  LOCAL_DELIVERY: { label: "A domicilio", short: "Domicilio" },
  THIRD_PARTY: { label: "Por mensajería", short: "Mensajería" },
};

/**
 * Cómo se cobra.
 *
 * "Contra entrega" es la que importa: significa que el repartidor sale con
 * mercadería y vuelve con plata, y hasta que vuelve la tienda tiene dinero en
 * la calle.
 */
export const PAYMENT_STATUS: Record<
  DeliveryPaymentStatus,
  { label: string; tone: ChipTone }
> = {
  UNPAID: { label: "Sin pagar", tone: "neutro" },
  PAID: { label: "Pagada", tone: "exito" },
  COD: { label: "Contra entrega", tone: "aviso" },
};

/**
 * Los estados que la tienda considera "trabajo".
 *
 * Es el mismo corte que hace el servidor. Está aquí duplicado a propósito y
 * solo para pintar: la lista de verdad la aplica `openOnly` en la consulta, y
 * esta se usa para decidir si un botón se ve.
 */
export const OPEN_STATUSES: DeliveryStatus[] = [
  "PENDING",
  "PREPARING",
  "READY",
  "IN_TRANSIT",
  "FAILED",
];

/** Los grupos con los que se filtra la pizarra de un toque. */
export const STATUS_GROUPS: Array<{
  id: string;
  label: string;
  statuses: DeliveryStatus[];
}> = [
  { id: "todo", label: "Todo el trabajo", statuses: OPEN_STATUSES },
  { id: "preparar", label: "Por preparar", statuses: ["PENDING", "PREPARING"] },
  { id: "listas", label: "Listas", statuses: ["READY"] },
  { id: "calle", label: "En la calle", statuses: ["IN_TRANSIT"] },
  { id: "fallidas", label: "No se pudieron", statuses: ["FAILED"] },
  {
    id: "cerradas",
    label: "Cerradas",
    statuses: ["DELIVERED", "CANCELLED", "RETURNED"],
  },
];

/**
 * Cómo se lee el atraso.
 *
 * En minutos mientras son pocos y en horas después, porque un reparto se mide
 * en la escala en que se habla: "15 minutos tarde" y "3 horas tarde" son dos
 * problemas distintos, y "185 minutos" no es ninguno de los dos.
 */
export const lateState = (
  minutesLate: number | null,
  isOpen: boolean,
): { label: string; tone: ChipTone } | null => {
  if (minutesLate === null || !isOpen) return null;

  if (minutesLate > 0) {
    const label =
      minutesLate < 60
        ? `${minutesLate} min tarde`
        : `${Math.floor(minutesLate / 60)} h tarde`;
    return { label, tone: "error" };
  }

  const left = Math.abs(minutesLate);
  if (left <= 30) return { label: `En ${left} min`, tone: "aviso" };
  if (left < 60 * 8) {
    return { label: `En ${Math.round(left / 60)} h`, tone: "neutro" };
  }
  return null;
};

/** `1 h 20 min`. Para los tiempos del recorrido. */
export const formatMinutes = (minutes: number | null): string => {
  if (minutes === null) return "—";
  if (minutes < 1) return "al instante";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours < 24) return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "día" : "días"}`;
};

/** `14:05`, cuando la fecha ya se sabe por el contexto. */
export const formatTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/**
 * "hoy 14:05", "mañana 09:00", "12 ago 14:05".
 *
 * El día relativo va delante porque en el reparto casi todo es hoy o mañana, y
 * leer la fecha completa para descubrir que es hoy es un paso de más.
 */
export const formatSchedule = (iso: string | null): string => {
  if (!iso) return "sin fecha";
  const when = new Date(iso);
  const today = new Date();
  const days = Math.round(
    (new Date(when.toDateString()).getTime() -
      new Date(today.toDateString()).getTime()) /
      86_400_000,
  );
  const time = formatTime(iso);
  if (days === 0) return `hoy ${time}`;
  if (days === 1) return `mañana ${time}`;
  if (days === -1) return `ayer ${time}`;
  return formatDateTime(iso);
};

/** Cantidades con hasta tres decimales. */
export const formatQuantity = (value: number): string =>
  value.toLocaleString("es-NI", { maximumFractionDigits: 3 });

export const toNumber = (text: string): number =>
  parseFloat(text.replace(/[^\d.]/g, "")) || 0;

/** La fecha y hora de ahora en el formato de `datetime-local`. */
export const nowForInput = (): string => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
};

/** `datetime-local` a ISO, que es lo que espera el servidor. */
export const inputToIso = (value: string): string =>
  value ? new Date(value).toISOString() : "";

/** ISO al formato de `datetime-local`, para rellenar el campo. */
export const isoToInput = (iso: string | null): string => {
  if (!iso) return "";
  const when = new Date(iso);
  const offset = when.getTimezoneOffset() * 60_000;
  return new Date(when.getTime() - offset).toISOString().slice(0, 16);
};

/**
 * El enlace al mapa.
 *
 * Con coordenadas va al punto exacto; sin ellas, a la búsqueda por texto. La
 * segunda acierta poco en un barrio, pero acierta más que nada.
 */
export const mapLink = (
  latitude: number | null,
  longitude: number | null,
  address: string | null,
): string | null => {
  if (latitude !== null && longitude !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
  }
  if (address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }
  return null;
};

/** El enlace de WhatsApp, que es como se avisa de verdad que va en camino. */
export const whatsappLink = (phone: string | null): string | null => {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  // Nicaragua es +505 y los números locales son de ocho dígitos: sin el
  // prefijo, WhatsApp abre un chat que no existe.
  const full = digits.length === 8 ? `505${digits}` : digits;
  return `https://wa.me/${full}`;
};
