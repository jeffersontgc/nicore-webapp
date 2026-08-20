import type {
  StaffAttendanceStatus,
  StaffCompensationType,
  StaffContractStatus,
  StaffContractType,
  StaffDocumentType,
  StaffLeaveStatus,
  StaffStatus,
} from "@nicore/data";

import type { ChipTone } from "@/components/ui/status-chip";

/**
 * En qué situación está una persona.
 *
 * `TERMINATED` no dice "eliminado" porque nadie se elimina: se va, y su
 * expediente se queda. Es la diferencia entre poder contestar "¿quién atendía el
 * mostrador en marzo?" y no poder.
 */
export const STAFF_STATUS: Record<
  StaffStatus,
  { label: string; tone: ChipTone; hint: string }
> = {
  ACTIVE: {
    label: "Trabajando",
    tone: "exito",
    hint: "Está en la nómina y puede entrar al sistema si tiene cuenta.",
  },
  ON_LEAVE: {
    label: "De permiso",
    tone: "info",
    hint: "Sigue en la nómina, pero no está viniendo.",
  },
  SUSPENDED: {
    label: "Suspendida",
    tone: "aviso",
    hint: "No viene y no cobra, pero no se ha ido.",
  },
  TERMINATED: {
    label: "Ya no trabaja",
    tone: "neutro",
    hint: "Se le quitó el acceso al sistema el día que salió.",
  },
};

/**
 * Los cinco tipos de contrato, con lo único que importa de cada uno: si tiene
 * fecha de fin y por tanto **hay que acordarse de renovarlo**.
 */
export const CONTRACT_TYPE: Record<
  StaffContractType,
  { label: string; hint: string; hasEnd: boolean }
> = {
  PERMANENT: {
    label: "Indefinido",
    hint: "Sin fecha de fin. No hay que renovar nada.",
    hasEnd: false,
  },
  FIXED_TERM: {
    label: "Por tiempo determinado",
    hint: "Tiene fecha de fin: hay que renovarlo o termina solo.",
    hasEnd: true,
  },
  TEMPORARY: {
    label: "Temporal",
    hint: "Para una temporada concreta. Termina en la fecha puesta.",
    hasEnd: true,
  },
  PART_TIME: {
    label: "Medio tiempo",
    hint: "Menos horas. El horario semanal es el que manda.",
    hasEnd: false,
  },
  SERVICES: {
    label: "Servicios profesionales",
    hint: "No es una relación laboral: se factura, no se paga nómina.",
    hasEnd: true,
  },
};

export const CONTRACT_STATUS: Record<
  StaffContractStatus,
  { label: string; tone: ChipTone }
> = {
  ACTIVE: { label: "Vigente", tone: "exito" },
  EXPIRED: { label: "Vencido", tone: "aviso" },
  TERMINATED: { label: "Terminado", tone: "neutro" },
};

/** Los conceptos con los que se le paga a alguien, además de la comisión. */
export const COMPENSATION_TYPE: Record<
  StaffCompensationType,
  { label: string; hint: string }
> = {
  BASE_SALARY: {
    label: "Sueldo base",
    hint: "Lo que cobra al mes, pase lo que pase.",
  },
  ALLOWANCE: {
    label: "Viático",
    hint: "Transporte, comida, teléfono. Se paga aparte del sueldo.",
  },
  BONUS: {
    label: "Bonificación",
    hint: "Un monto fijo adicional. No es comisión: no depende de lo que venda.",
  },
  OVERTIME_RATE: {
    label: "Valor de la hora extra",
    hint: "Lo que vale una hora por encima del horario.",
  },
  OTHER: { label: "Otro", hint: "Cualquier otro concepto." },
};

/**
 * Cómo se marcó un día.
 *
 * `LATE` existe con diez minutos de gracia: sin margen, quien entra un minuto
 * tarde por el tráfico queda igual que quien llega media hora después, y el dato
 * deja de servir para nada.
 */
export const ATTENDANCE_STATUS: Record<
  StaffAttendanceStatus,
  { label: string; tone: ChipTone }
> = {
  PRESENT: { label: "A tiempo", tone: "exito" },
  LATE: { label: "Tarde", tone: "aviso" },
  ABSENT: { label: "No vino", tone: "error" },
  EXCUSED: { label: "Justificado", tone: "info" },
  HOLIDAY: { label: "Feriado", tone: "neutro" },
};

export const LEAVE_STATUS: Record<
  StaffLeaveStatus,
  { label: string; tone: ChipTone; hint: string }
> = {
  PENDING: {
    label: "Esperando respuesta",
    tone: "aviso",
    hint: "Alguien pidió permiso y todavía no sabe si puede.",
  },
  APPROVED: {
    label: "Autorizado",
    tone: "exito",
    hint: "Puede faltar esos días.",
  },
  REJECTED: { label: "Rechazado", tone: "error", hint: "Con motivo escrito." },
  CANCELLED: {
    label: "Cancelado",
    tone: "neutro",
    hint: "Se dio de baja antes de empezar.",
  },
};

export const DOCUMENT_TYPE: Record<StaffDocumentType, string> = {
  IDENTITY: "Cédula o identificación",
  CONTRACT: "Contrato firmado",
  CERTIFICATE: "Título o certificado",
  MEDICAL: "Certificado médico",
  OTHER: "Otro",
};

/** Los días, empezando en lunes, que es como se lee un horario de trabajo. */
export const WEEKDAYS: Array<{ value: number; label: string; short: string }> = [
  { value: 1, label: "Lunes", short: "Lun" },
  { value: 2, label: "Martes", short: "Mar" },
  { value: 3, label: "Miércoles", short: "Mié" },
  { value: 4, label: "Jueves", short: "Jue" },
  { value: 5, label: "Viernes", short: "Vie" },
  { value: 6, label: "Sábado", short: "Sáb" },
  { value: 0, label: "Domingo", short: "Dom" },
];

/**
 * Cómo se lee que a un contrato le queden días.
 *
 * Los treinta días son el umbral porque es lo que tarda en la práctica juntar
 * las firmas de una renovación. Enterarse el mismo día de que venció es
 * enterarse tarde.
 */
export const contractState = (
  daysLeft: number | null,
): { label: string; tone: ChipTone } | null => {
  if (daysLeft === null) return null;
  if (daysLeft < 0) {
    return {
      label: `venció hace ${Math.abs(daysLeft)} ${Math.abs(daysLeft) === 1 ? "día" : "días"}`,
      tone: "error",
    };
  }
  if (daysLeft === 0) return { label: "vence hoy", tone: "error" };
  if (daysLeft <= 30) {
    return {
      label: `vence en ${daysLeft} ${daysLeft === 1 ? "día" : "días"}`,
      tone: "aviso",
    };
  }
  return { label: `vence en ${daysLeft} días`, tone: "neutro" };
};

/** Lo mismo para un papel que caduca: cédula, certificado médico. */
export const documentState = (
  daysToExpiry: number | null,
): { label: string; tone: ChipTone } | null => {
  if (daysToExpiry === null) return null;
  if (daysToExpiry < 0) return { label: "caducado", tone: "error" };
  if (daysToExpiry <= 30) {
    return {
      label: `caduca en ${daysToExpiry} ${daysToExpiry === 1 ? "día" : "días"}`,
      tone: "aviso",
    };
  }
  return { label: `caduca en ${daysToExpiry} días`, tone: "neutro" };
};

/**
 * La antigüedad, en la unidad en que la diría una persona.
 *
 * "19 meses" no se lee; "1 año y 7 meses" sí. Y por debajo del año, los meses
 * sueltos son lo que importa: quien lleva dos meses todavía está aprendiendo.
 */
export const formatTenure = (months: number | null): string => {
  if (months === null) return "—";
  if (months < 1) return "menos de un mes";
  if (months < 12) return `${months} ${months === 1 ? "mes" : "meses"}`;

  const years = Math.floor(months / 12);
  const rest = months % 12;
  const yearText = `${years} ${years === 1 ? "año" : "años"}`;
  if (rest === 0) return yearText;
  return `${yearText} y ${rest} ${rest === 1 ? "mes" : "meses"}`;
};

/**
 * Minutos → "7 h 30 min".
 *
 * En horas y minutos y no en decimales: "7.5 h" obliga a traducir, y en una
 * columna de asistencia eso se hace veinte veces seguidas.
 */
export const formatDuration = (minutes: number): string => {
  if (minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
};

/** `HH:MM:SS` → `HH:MM`. La hora de un horario no lleva segundos. */
export const formatTime = (time: string | null): string =>
  time === null ? "—" : time.slice(0, 5);

export const formatMoney = (value: number): string =>
  value.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

export const formatShortDate = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));

export const formatDateTime = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

export const formatClock = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/** Hoy en `YYYY-MM-DD`, en hora local. */
export const today = (): string => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

export const monthStart = (): string => `${today().slice(0, 7)}-01`;
