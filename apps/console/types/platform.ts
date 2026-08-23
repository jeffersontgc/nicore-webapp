/**
 * Tipos del módulo de Plataforma: catálogos, usuarios y auditoría.
 *
 * Escritos a mano hasta que se monte `graphql-codegen`. Espejo de
 * `pos-be/src/{subscriptions,users,audit}`.
 */

// ─── Catálogos ──────────────────────────────────────────────────────────────

export interface PlatformModuleRow {
  uuid: string;
  code: string;
  name: string;
  description: string | null;
  /** Los que nunca se apagan: usuarios, tiendas, configuración, auditoría. */
  isCore: boolean;
  isActive: boolean;
  sortOrder: number;
  /** Tiendas que lo tienen encendido hoy. */
  storeCount: number;
  businessTypeCount: number;
}

export interface PlatformModulesData {
  platformModules: PlatformModuleRow[];
}

export interface BusinessTypeModuleRow {
  moduleUuid: string;
  code: string;
  name: string;
  isCore: boolean;
  /** `true` si este giro lo trae precargado. */
  included: boolean;
}

export interface PlatformBusinessTypeRow {
  uuid: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  storeCount: number;
  moduleCount: number;
  modules: BusinessTypeModuleRow[];
}

export interface PlatformBusinessTypesData {
  platformBusinessTypes: PlatformBusinessTypeRow[];
}

// ─── Usuarios de plataforma ─────────────────────────────────────────────────

export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";

export interface PlatformUserRow {
  uuid: string;
  firstname: string;
  lastname: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  createdAt: string;
  /** Nulo si nunca entró. */
  lastLoginAt: string | null;
}

export interface PlatformUsersData {
  platformUsers: {
    data: PlatformUserRow[];
    total: number;
    currentPage: number | null;
    lastPage: number | null;
  };
}

export interface CreatePlatformUserInput {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  phone?: string;
}

// ─── Auditoría ──────────────────────────────────────────────────────────────

/** Espejo de `AuditAction`. Solo las que aparecen hoy en el registro. */
export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "RESTORE"
  | "LOGIN"
  | "LOGOUT"
  | "LOGIN_FAILED"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET"
  | "EMAIL_VERIFIED"
  | "INVITE_CREATED"
  | "INVITE_ACCEPTED"
  | "PERMISSION_GRANTED"
  | "PERMISSION_REVOKED"
  | "ROLE_ASSIGNED"
  | "ROLE_CHANGED"
  | "STATUS_CHANGED"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "POSTED"
  | "EXPORTED"
  | "IMPORTED"
  | "OTHER";

/** Quién hizo la acción. Espejo de `AuditActorType`. */
export type AuditActorType = "USER" | "SYSTEM" | "API" | "JOB";

export interface AuditChangeRow {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface PlatformAuditRow {
  uuid: string;
  action: AuditAction;
  actorType: string;
  entityType: string;
  entityId: string | null;
  description: string | null;
  userUuid: string | null;
  userName: string | null;
  userEmail: string | null;
  storeUuid: string | null;
  storeName: string | null;
  /** Sucursal, cuando la acción ocurrió en una concreta. */
  branchName: string | null;
  ipAddress: string | null;
  createdAt: string;
  /** Cuántos campos cambiaron. El detalle se pide aparte. */
  changeCount: number;
}

/** El detalle trae además el rastro técnico, que en el listado sería ruido. */
export interface PlatformAuditDetail extends PlatformAuditRow {
  changes: AuditChangeRow[];
  userAgent: string | null;
  requestId: string | null;
  metadata: Record<string, unknown> | null;
}

export interface PlatformAuditLogsData {
  platformAuditLogs: {
    data: PlatformAuditRow[];
    total: number;
    currentPage: number | null;
    lastPage: number | null;
  };
}

export interface PlatformAuditLogData {
  platformAuditLog: PlatformAuditDetail;
}

export interface AuditFiltersData {
  auditEntityTypes: string[];
  auditActions: AuditAction[];
}

// ─── Dispositivos ────────────────────────────────────────────────────────────

export type DeviceKind =
  | "RECEIPT_PRINTER"
  | "LABEL_PRINTER"
  | "BARCODE_SCANNER"
  | "SCALE"
  | "CASH_DRAWER"
  | "CUSTOMER_DISPLAY"
  | "OTHER";

export type DeviceConnection =
  | "BLUETOOTH_CLASSIC"
  | "BLUETOOTH_LE"
  | "USB"
  | "SERIAL"
  | "NETWORK"
  | "OTHER";

export type DeviceProtocol =
  | "ESC_POS"
  | "ZPL"
  | "TSPL"
  | "HID_KEYBOARD"
  | "SERIAL_TEXT"
  | "DRAWER_KICK"
  | "OTHER";

export type DeviceSupportStatus =
  | "SUPPORTED"
  | "PARTIAL"
  | "REQUESTED"
  | "UNSUPPORTED";

export type DeviceReportStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "DECLINED";

export interface DeviceReportRow {
  uuid: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  make: string | null;
  model: string | null;
  identifier: string | null;
  symptom: string;
  status: DeviceReportStatus;
  resolutionNotes: string | null;
  diagnostics: Record<string, unknown> | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface DeviceModelRow {
  uuid: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  protocol: DeviceProtocol;
  make: string;
  model: string;
  supportStatus: DeviceSupportStatus;
  paperWidthMm: number | null;
  matchPatterns: string[];
  notes: string | null;
}

export interface DeviceReportsData {
  deviceReports: DeviceReportRow[];
}

export interface DeviceModelsData {
  deviceModels: DeviceModelRow[];
}
