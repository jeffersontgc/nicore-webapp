export type AuditAction =
  | "CREATE" | "UPDATE" | "DELETE" | "RESTORE"
  | "LOGIN" | "LOGOUT" | "LOGIN_FAILED"
  | "PASSWORD_CHANGED" | "PASSWORD_RESET" | "EMAIL_VERIFIED"
  | "INVITE_CREATED" | "INVITE_ACCEPTED"
  | "PERMISSION_GRANTED" | "PERMISSION_REVOKED"
  | "ROLE_ASSIGNED" | "ROLE_CHANGED" | "STATUS_CHANGED"
  | "APPROVED" | "REJECTED" | "CANCELLED" | "POSTED"
  | "EXPORTED" | "IMPORTED" | "OTHER";

export type AuditActorType = "USER" | "SYSTEM" | "API" | "JOB";

export interface AuditUser {
  uuid: string;
  firstname?: string | null;
  lastname?: string | null;
  email: string;
}

export interface AuditBranch {
  uuid: string;
  name: string;
}

/** Fila del listado. Trae lo justo para leerla sin abrir el detalle. */
export interface AuditRow {
  uuid: string;
  action: AuditAction;
  actorType: AuditActorType;
  entityType: string;
  entityId?: string | null;
  description?: string | null;
  createdAt: string;
  user?: AuditUser | null;
  storeBranch?: AuditBranch | null;
}

export interface AuditChange {
  fieldName: string;
  oldValue?: string | null;
  newValue?: string | null;
}

/**
 * Detalle completo.
 *
 * Trae **todo lo que la tabla guarda**: la IP, el agente, el identificador de
 * petición y los metadatos solo sirven cuando algo no cuadra y hay que cruzarlo
 * con el log del servidor, pero entonces son lo único que sirve.
 */
export interface AuditDetail extends AuditRow {
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  metadata?: Record<string, unknown> | null;
  changes?: AuditChange[] | null;
  store?: { uuid: string; name: string } | null;
}

export interface AuditActor {
  uuid: string;
  name: string;
}

export interface AuditPage {
  data: AuditRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}
