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
/**
 * Cómo se nombra en pantalla cada cosa sobre la que se actúa.
 *
 * La columna «Sobre qué» enseñaba el nombre de la tabla —`store_settings`,
 * `users_tenants`— y eso es una pista de depuración, no información: al dueño
 * no le dice nada y al que sí sabe tampoco le aporta nada que no supiera.
 *
 * Están **los trece** que el código llega a escribir, no solo los que la
 * tienda ha producido hasta hoy: el registro se lee tiempo después, y un tipo
 * sin etiqueta volvería a salir en crudo el día que se registre por primera
 * vez. Lo que no esté en la lista cae a su nombre tal cual, que es feo pero
 * honesto.
 */
export const AUDIT_ENTITY_LABEL: Record<string, string> = {
  stores: "La tienda",
  store_settings: "Configuración de la tienda",
  store_branding: "Apariencia de la tienda",
  store_branches: "Sucursal",
  branch_settings: "Ajustes de una sucursal",
  store_subscriptions: "Suscripción",
  business_type_modules: "Módulos del giro",
  platform_charges: "Cargo de plataforma",
  payment_methods: "Forma de cobro",
  price_lists: "Lista de precios",
  taxes: "Impuesto",
  users: "Usuario",
  users_tenants: "Acceso de un usuario",
};

/** La etiqueta de un tipo, o su nombre crudo si es uno que no conocemos. */
export const entityLabel = (entityType: string): string =>
  AUDIT_ENTITY_LABEL[entityType] ?? entityType;

/**
 * Cómo se nombra cada campo que cambió.
 *
 * Los cambios se guardan con el nombre de la columna. `allow_negative_stock`
 * es legible para quien escribió la tabla y para nadie más.
 */
export const AUDIT_FIELD_LABEL: Record<string, string> = {
  name: "Nombre",
  legal_name: "Razón social",
  phone: "Teléfono",
  email: "Correo",
  address: "Dirección",
  timezone: "Zona horaria",
  currency_code: "Moneda",
  status: "Estado",
  is_active: "Activo",
  primary_color: "Color de la marca",
  button_color: "Color de los botones",
  font_family: "Tipografía",
  background: "Fondo de pantalla",
  selected_template: "Plantilla del mostrador",
  commission_enabled: "Comisiones activas",
  allow_negative_stock: "Vender sin existencia",
  allow_credit_sales: "Vender al fiado",
  requires_reference: "Pide referencia",
  default_tax_id: "Impuesto por defecto",
  default_price_list_id: "Lista de precios por defecto",
  credit_limit: "Límite de fiado",
  rate: "Tasa",
  percentage: "Porcentaje",
};

/**
 * La etiqueta de un campo.
 *
 * Los cambios se guardan con el nombre de la **propiedad**, en camelCase
 * —`commissionEnabled`—, no con el de la columna. Se normaliza a
 * `commission_enabled` antes de buscar, así que el mapa se puede escribir de
 * una sola forma y sirve para las dos. La primera versión buscaba solo en
 * snake_case y pintaba «CommissionEnabled» en pantalla.
 *
 * Lo que no tenga etiqueta cae a su nombre separado en palabras, que es feo
 * pero legible, y no a la cadena cruda.
 */
export const fieldLabel = (fieldName: string): string => {
  const enSnake = fieldName
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();

  return (
    AUDIT_FIELD_LABEL[enSnake] ??
    AUDIT_FIELD_LABEL[fieldName] ??
    enSnake.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())
  );
};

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
