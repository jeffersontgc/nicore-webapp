import type { ChipTone } from "@/components/ui/status-chip";
import type { AuditAction, AuditActorType } from "@/types/audit";

/**
 * Cómo se nombra cada acción del registro.
 *
 * Están **las veinticuatro** del enum, no solo las que la tienda produce hoy:
 * el registro se lee tiempo después, y una acción sin etiqueta saldría como
 * `PERMISSION_REVOKED` en pantalla el día que alguien la empiece a registrar.
 * El desplegable de filtros sí se limita a lo que existe — eso lo decide el
 * backend con `myAuditActions`.
 *
 * En pasado y en tercera persona, porque es lo que ya ocurrió: "Suspendió",
 * no "Suspender".
 */
export const AUDIT_ACTION_LABEL: Record<
  AuditAction,
  { label: string; tone: ChipTone }
> = {
  CREATE: { label: "Creó", tone: "exito" },
  UPDATE: { label: "Cambió", tone: "info" },
  DELETE: { label: "Borró", tone: "error" },
  RESTORE: { label: "Restauró", tone: "aviso" },

  LOGIN: { label: "Entró", tone: "neutro" },
  LOGOUT: { label: "Salió", tone: "neutro" },
  LOGIN_FAILED: { label: "Falló al entrar", tone: "error" },
  PASSWORD_CHANGED: { label: "Cambió su clave", tone: "aviso" },
  PASSWORD_RESET: { label: "Restableció la clave", tone: "aviso" },
  EMAIL_VERIFIED: { label: "Verificó su correo", tone: "exito" },

  INVITE_CREATED: { label: "Invitó", tone: "info" },
  INVITE_ACCEPTED: { label: "Aceptó la invitación", tone: "exito" },

  PERMISSION_GRANTED: { label: "Dio permiso", tone: "aviso" },
  PERMISSION_REVOKED: { label: "Quitó permiso", tone: "error" },
  ROLE_ASSIGNED: { label: "Asignó rol", tone: "aviso" },
  ROLE_CHANGED: { label: "Cambió el rol", tone: "aviso" },
  STATUS_CHANGED: { label: "Cambió el estado", tone: "info" },

  APPROVED: { label: "Aprobó", tone: "exito" },
  REJECTED: { label: "Rechazó", tone: "error" },
  CANCELLED: { label: "Anuló", tone: "error" },
  POSTED: { label: "Contabilizó", tone: "info" },

  EXPORTED: { label: "Exportó", tone: "neutro" },
  IMPORTED: { label: "Importó", tone: "neutro" },
  OTHER: { label: "Otra", tone: "neutro" },
};

/**
 * Quién hizo la acción.
 *
 * Separar persona de proceso es la primera pregunta cuando algo cambió y nadie
 * recuerda haberlo tocado.
 */
export const AUDIT_ACTOR_LABEL: Record<AuditActorType, string> = {
  USER: "Una persona",
  SYSTEM: "El sistema",
  API: "La API",
  JOB: "Una tarea",
};

/** `2026-08-16T09:20:00Z` → `16 ago, 3:20 a. m.` */
export const formatDateTime = (value: string): string => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
};
