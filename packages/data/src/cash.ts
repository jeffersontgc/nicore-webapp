import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** Los siete tipos de asiento de `cash_movements`. */
export type CashMovementType =
  | "OPENING"
  | "SALE"
  | "CREDIT_PAYMENT"
  | "DEPOSIT"
  | "WITHDRAWAL"
  | "REFUND"
  | "ADJUSTMENT"
  | "CLOSING";

/** Una línea del libro de caja. */
export interface CashMovement {
  uuid: string;
  movementType: CashMovementType;
  amount: number;
  reference: string | null;
  description: string | null;
  createdAt: string;
  createdByUser: { firstname: string | null; lastname: string | null } | null;
}

/** Un turno, tal como se lista en el historial. */
export interface CashShift {
  uuid: string;
  status: string;
  openedAt: string;
  closedAt: string | null;
  openingAmount: number;
  expectedAmount: number | null;
  countedAmount: number | null;
  differenceAmount: number | null;
  closingNotes: string | null;
  cashRegister: {
    uuid: string;
    name: string;
    code: string;
    storeBranch: { uuid: string; name: string } | null;
  } | null;
  openedByUser: { firstname: string | null; lastname: string | null } | null;
  closedByUser: { firstname: string | null; lastname: string | null } | null;
}

export interface CashShiftPage {
  data: CashShift[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

/** Una caja registradora con su sucursal, para la pantalla de configuración. */
export interface CashRegister {
  uuid: string;
  name: string;
  code: string;
  isActive: boolean;
  storeBranch: { uuid: string; name: string } | null;
}

export interface CashRegisterPage {
  data: CashRegister[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

// ─── Transporte ──────────────────────────────────────────────────────────────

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
  // Los errores del backend están escritos para quien está en el mostrador
  // —"La caja Principal ya tiene un turno abierto"—, así que se muestran tal
  // cual en vez de traducirlos a un mensaje genérico.
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

// ─── Turnos ──────────────────────────────────────────────────────────────────

const SHIFT_FIELDS = `
  uuid status openedAt closedAt
  openingAmount expectedAmount countedAmount differenceAmount closingNotes
  cashRegister { uuid name code storeBranch { uuid name } }
  openedByUser { firstname lastname }
  closedByUser { firstname lastname }`;

/**
 * El historial de turnos.
 *
 * `from` y `to` se comparan contra la **apertura**, que es la convención de día
 * comercial: el turno que abre a las seis de la tarde y cierra a la una de la
 * madrugada pertenece al día en que abrió.
 */
export const fetchCashShifts = (filters: {
  storeUuid: string;
  branchUuid?: string;
  status?: "OPEN" | "CLOSED";
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<CashShiftPage> =>
  request<{ cashSessions: CashShiftPage }>(
    `query CashShifts(
      $storeUuid: String!, $branchUuid: String, $status: CashSessionStatus,
      $from: String, $to: String, $page: Int, $take: Int
    ) {
      cashSessions(
        storeUuid: $storeUuid, branchUuid: $branchUuid, status: $status,
        from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage
        data { ${SHIFT_FIELDS} }
      }
    }`,
    clean(filters),
  ).then((d) => d.cashSessions);

export const fetchCashShift = (
  storeUuid: string,
  sessionUuid: string,
): Promise<CashShift> =>
  request<{ cashSession: CashShift }>(
    `query CashSession($storeUuid: String!, $sessionUuid: String!) {
      cashSession(storeUuid: $storeUuid, sessionUuid: $sessionUuid) {
        ${SHIFT_FIELDS}
      }
    }`,
    { storeUuid, sessionUuid },
  ).then((d) => d.cashSession);

/** El libro de movimientos de un turno, en orden de ocurrencia. */
export const fetchCashMovements = (
  storeUuid: string,
  sessionUuid: string,
): Promise<CashMovement[]> =>
  request<{ cashMovements: CashMovement[] }>(
    `query CashMovements($storeUuid: String!, $sessionUuid: String!) {
      cashMovements(storeUuid: $storeUuid, sessionUuid: $sessionUuid) {
        uuid movementType amount reference description createdAt
        createdByUser { firstname lastname }
      }
    }`,
    { storeUuid, sessionUuid },
  ).then((d) => d.cashMovements);

// ─── Cajas registradoras ─────────────────────────────────────────────────────

const REGISTER_FIELDS = `uuid name code isActive storeBranch { uuid name }`;

export const fetchCashRegisterList = (filters: {
  storeUuid: string;
  search?: string;
  isActive?: boolean;
  page?: number;
  take?: number;
}): Promise<CashRegisterPage> =>
  request<{ cashRegisters: CashRegisterPage }>(
    `query CashRegisterList(
      $storeUuid: String!, $search: String, $isActive: Boolean,
      $page: Int, $take: Int
    ) {
      cashRegisters(
        storeUuid: $storeUuid, search: $search, isActive: $isActive,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data { ${REGISTER_FIELDS} }
      }
    }`,
    // `isActive` no pasa por `clean`: `false` es un filtro legítimo y el
    // limpiador quita los vacíos, no los falsos.
    { ...clean({ ...filters, isActive: undefined }), isActive: filters.isActive },
  ).then((d) => d.cashRegisters);

export const createCashRegister = (input: {
  storeUuid: string;
  branchUuid: string;
  name: string;
  code: string;
}): Promise<CashRegister> =>
  request<{ createCashRegister: CashRegister }>(
    `mutation CreateCashRegister($input: CreateCashRegisterInput!) {
      createCashRegister(input: $input) { ${REGISTER_FIELDS} }
    }`,
    { input },
  ).then((d) => d.createCashRegister);

export const updateCashRegister = (input: {
  storeUuid: string;
  uuid: string;
  name?: string;
  code?: string;
  isActive?: boolean;
}): Promise<CashRegister> =>
  request<{ updateCashRegister: CashRegister }>(
    `mutation UpdateCashRegister($input: UpdateCashRegisterInput!) {
      updateCashRegister(input: $input) { ${REGISTER_FIELDS} }
    }`,
    {
      input: {
        ...clean({ ...input, isActive: undefined }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
    },
  ).then((d) => d.updateCashRegister);
