import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

export interface AuditFilters {
  page?: number;
  take?: number;
  search?: string;
  action?: string;
  actorType?: string;
  entityType?: string;
  userUuid?: string;
  branchUuid?: string;
  dateFrom?: string;
  dateTo?: string;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const request = async <T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await response.json()) as GraphQLResponse<T>;
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};

const LIST = `query AuditLogs(
  $page: Int, $take: Int, $search: String, $action: AuditAction,
  $actorType: AuditActorType, $entityType: String, $userUuid: String,
  $branchUuid: String, $dateFrom: String, $dateTo: String
) {
  auditLogs(
    page: $page, take: $take, search: $search, action: $action,
    actorType: $actorType, entityType: $entityType, userUuid: $userUuid,
    branchUuid: $branchUuid, dateFrom: $dateFrom, dateTo: $dateTo
  ) {
    total
    currentPage
    lastPage
    data {
      uuid
      action
      actorType
      entityType
      entityId
      description
      createdAt
      user { uuid firstname lastname email }
      storeBranch { uuid name }
    }
  }
}`;

/**
 * Listado paginado de la auditoría de la tienda.
 *
 * Los filtros vacíos se quitan antes de enviarlos: mandar `action: ""` no es lo
 * mismo que no filtrar, y el backend rechazaría la cadena vacía como enum.
 */
export const fetchAuditLogs = <T>(filters: AuditFilters): Promise<T> => {
  const variables = Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

  return request<{ auditLogs: T }>(LIST, variables).then(
    (data) => data.auditLogs,
  );
};

const DETAIL = `query AuditLog($uuid: String!) {
  auditLog(uuid: $uuid) {
    uuid
    action
    actorType
    entityType
    entityId
    description
    createdAt
    ipAddress
    userAgent
    requestId
    metadata
    user { uuid firstname lastname email }
    store { uuid name }
    storeBranch { uuid name }
    changes { fieldName oldValue newValue }
  }
}`;

export const fetchAuditLog = <T>(uuid: string): Promise<T> =>
  request<{ auditLog: T }>(DETAIL, { uuid }).then((data) => data.auditLog);

/**
 * Los tres catálogos de los filtros, en una sola petición.
 *
 * Van juntos porque se piden a la vez al abrir la pantalla; por separado serían
 * tres viajes para pintar tres desplegables.
 */
export const fetchAuditCatalogs = <T>(): Promise<T> =>
  request<T>(
    `query AuditCatalogs {
      myAuditActions
      myAuditEntityTypes
      myAuditActors { uuid name }
    }`,
  );

// ─── El detalle, para su propia pantalla ─────────────────────────────────────

export interface AuditDetailChange {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface AuditNeighbour {
  uuid: string;
  action: string;
  entityType: string;
  entityId: string | null;
  description: string | null;
  userName: string | null;
  changeCount: number;
  createdAt: string;
}

export interface AuditLogDetail {
  uuid: string;
  action: string;
  actorType: string;
  entityType: string;
  entityId: string | null;
  description: string | null;
  createdAt: string;
  userUuid: string | null;
  userName: string | null;
  userEmail: string | null;
  storeName: string | null;
  branchName: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
  metadata: unknown;
  changes: AuditDetailChange[];
  changeCount: number;
  /** Lo demás que se escribió en la misma petición. */
  sameRequest: AuditNeighbour[];
  /** Qué más le ha pasado a este mismo objeto. */
  entityHistory: AuditNeighbour[];
  entityTouchCount: number;
}

const DETALLE = `query AuditLogDetail($uuid: String!) {
  auditLogDetail(uuid: $uuid) {
    uuid action actorType entityType entityId description createdAt
    userUuid userName userEmail storeName branchName
    ipAddress userAgent requestId metadata
    changeCount changes { fieldName oldValue newValue }
    entityTouchCount
    sameRequest {
      uuid action entityType entityId description userName changeCount createdAt
    }
    entityHistory {
      uuid action entityType entityId description userName changeCount createdAt
    }
  }
}`;

export const fetchAuditLogDetail = (uuid: string): Promise<AuditLogDetail> =>
  request<{ auditLogDetail: AuditLogDetail }>(DETALLE, { uuid }).then(
    (data) => data.auditLogDetail,
  );
