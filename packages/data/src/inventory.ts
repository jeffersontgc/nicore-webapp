import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** Los catorce tipos de asiento del libro de inventario. */
export type MovementType =
  | "PURCHASE_IN"
  | "SALE_OUT"
  | "RETURN_IN"
  | "PURCHASE_RETURN_OUT"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "DAMAGE_OUT"
  | "EXPIRATION_OUT"
  | "RESERVATION"
  | "RESERVATION_RELEASE"
  | "STOCK_COUNT"
  | "MANUAL";

export type TransferStatus =
  | "DRAFT"
  | "REQUESTED"
  | "APPROVED"
  | "IN_TRANSIT"
  | "RECEIVED"
  | "CANCELLED";

/** Una fila de la pantalla de existencias. */
export interface StockRow {
  variantUuid: string;
  productUuid: string;
  productName: string;
  variantName: string | null;
  sku: string;
  unit: string;
  categoryName: string | null;
  branchUuid: string;
  branchName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  minimumStock: number;
  reorderQuantity: number;
  averageCost: number;
  stockValue: number;
  updatedAt: string | null;
}

export interface StockPage {
  data: StockRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  /** Lo que vale todo el inventario del filtro, no solo la página. */
  totalValue: number;
}

/** Una fila del libro. */
export interface LedgerRow {
  uuid: string;
  movementType: MovementType;
  /** Con su signo: negativo si salió. */
  quantity: number;
  quantityBefore: number | null;
  quantityAfter: number | null;
  unitCost: number | null;
  productName: string;
  sku: string;
  branchName: string;
  userName: string | null;
  /** Número de la venta, el ajuste o el traslado que lo originó. */
  documentNumber: string | null;
  createdAt: string;
}

export interface LedgerPage {
  data: LedgerRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface AdjustmentRow {
  uuid: string;
  adjustmentNumber: string;
  status: string;
  reason: string | null;
  branchName: string;
  userName: string | null;
  lineCount: number;
  changedCount: number;
  netDifference: number;
  /** Lo que costó la diferencia. Negativo es mercadería perdida. */
  valueDifference: number;
  createdAt: string;
}

export interface AdjustmentPage {
  data: AdjustmentRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface TransferRow {
  uuid: string;
  transferNumber: string;
  status: TransferStatus;
  sourceBranchName: string;
  destinationBranchName: string;
  lineCount: number;
  requestedTotal: number;
  shippedTotal: number;
  receivedTotal: number;
  notes: string | null;
  shippedAt: string | null;
  receivedAt: string | null;
  createdAt: string;
}

export interface TransferPage {
  data: TransferRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

/** Una línea de un documento de inventario, ya resuelta para pintarla. */
export interface DocumentLine {
  variantUuid: string;
  productName: string;
  sku: string;
  unit: string;
  /** En un ajuste, lo que decía el sistema; en un traslado, lo pedido. */
  expected: number;
  /** En un ajuste, lo contado; en un traslado, lo enviado. */
  actual: number;
  received: number;
  difference: number;
  reason: string | null;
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
  // Los errores del backend nombran el producto y la cantidad —"Solo quedan 2
  // de Cemento en la sucursal de origen"—, que es lo que hace falta para
  // resolverlo sin ir a mirar.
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

/**
 * Igual que `clean` pero conserva los booleanos en `false`.
 *
 * Los filtros de "por acabarse" y "agotado" son booleanos legítimos: quitarlos
 * cuando valen `false` los volvería imposibles de apagar en una URL compartida.
 */
const cleanWithFlags = <T extends object>(
  input: T,
  flags: string[],
): Record<string, unknown> => {
  const base = clean(input);
  for (const flag of flags) {
    const value = (input as Record<string, unknown>)[flag];
    if (typeof value === "boolean") base[flag] = value;
  }
  return base;
};

interface Success {
  status: string;
  uuid: string | null;
  message: string | null;
}

const SUCCESS = "status uuid message";

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchStock = (filters: {
  storeUuid: string;
  branchUuid?: string;
  search?: string;
  categoryUuid?: string;
  lowStock?: boolean;
  outOfStock?: boolean;
  page?: number;
  take?: number;
}): Promise<StockPage> =>
  request<{ inventoryStock: StockPage }>(
    `query InventoryStock(
      $storeUuid: String!, $branchUuid: String, $search: String,
      $categoryUuid: String, $lowStock: Boolean, $outOfStock: Boolean,
      $page: Int, $take: Int
    ) {
      inventoryStock(
        storeUuid: $storeUuid, branchUuid: $branchUuid, search: $search,
        categoryUuid: $categoryUuid, lowStock: $lowStock, outOfStock: $outOfStock,
        page: $page, take: $take
      ) {
        total currentPage lastPage totalValue
        data {
          variantUuid productUuid productName variantName sku unit categoryName
          branchUuid branchName
          quantity reservedQuantity availableQuantity
          minimumStock reorderQuantity averageCost stockValue updatedAt
        }
      }
    }`,
    cleanWithFlags(filters, ["lowStock", "outOfStock"]),
  ).then((d) => d.inventoryStock);

export const fetchLedger = (filters: {
  storeUuid: string;
  branchUuid?: string;
  variantUuid?: string;
  movementType?: MovementType;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<LedgerPage> =>
  request<{ inventoryLedger: LedgerPage }>(
    `query InventoryLedger(
      $storeUuid: String!, $branchUuid: String, $variantUuid: String,
      $movementType: InventoryMovementType, $search: String,
      $from: String, $to: String, $page: Int, $take: Int
    ) {
      inventoryLedger(
        storeUuid: $storeUuid, branchUuid: $branchUuid, variantUuid: $variantUuid,
        movementType: $movementType, search: $search, from: $from, to: $to,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid movementType quantity quantityBefore quantityAfter unitCost
          productName sku branchName userName documentNumber createdAt
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.inventoryLedger);

export const fetchAdjustments = (filters: {
  storeUuid: string;
  branchUuid?: string;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<AdjustmentPage> =>
  request<{ inventoryAdjustments: AdjustmentPage }>(
    `query InventoryAdjustments(
      $storeUuid: String!, $branchUuid: String, $from: String, $to: String,
      $page: Int, $take: Int
    ) {
      inventoryAdjustments(
        storeUuid: $storeUuid, branchUuid: $branchUuid, from: $from, to: $to,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid adjustmentNumber status reason branchName userName
          lineCount changedCount netDifference valueDifference createdAt
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.inventoryAdjustments);

const LINE_FIELDS = `variantUuid productName sku unit expected actual received difference reason`;

export const fetchAdjustmentLines = (
  storeUuid: string,
  uuid: string,
): Promise<DocumentLine[]> =>
  request<{ adjustmentLines: DocumentLine[] }>(
    `query AdjustmentLines($storeUuid: String!, $uuid: String!) {
      adjustmentLines(storeUuid: $storeUuid, uuid: $uuid) { ${LINE_FIELDS} }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.adjustmentLines);

export const fetchTransfers = (filters: {
  storeUuid: string;
  branchUuid?: string;
  status?: TransferStatus;
  from?: string;
  to?: string;
  page?: number;
  take?: number;
}): Promise<TransferPage> =>
  request<{ stockTransfers: TransferPage }>(
    `query StockTransfers(
      $storeUuid: String!, $branchUuid: String, $status: InventoryTransferStatus,
      $from: String, $to: String, $page: Int, $take: Int
    ) {
      stockTransfers(
        storeUuid: $storeUuid, branchUuid: $branchUuid, status: $status,
        from: $from, to: $to, page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid transferNumber status sourceBranchName destinationBranchName
          lineCount requestedTotal shippedTotal receivedTotal
          notes shippedAt receivedAt createdAt
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.stockTransfers);

export const fetchTransferLines = (
  storeUuid: string,
  uuid: string,
): Promise<DocumentLine[]> =>
  request<{ transferLines: DocumentLine[] }>(
    `query TransferLines($storeUuid: String!, $uuid: String!) {
      transferLines(storeUuid: $storeUuid, uuid: $uuid) { ${LINE_FIELDS} }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.transferLines);

// ─── Escritura ───────────────────────────────────────────────────────────────

export const createAdjustment = (input: {
  storeUuid: string;
  branchUuid: string;
  reason: string;
  notes?: string;
  lines: Array<{
    variantUuid: string;
    countedQuantity: number;
    reason?: string;
  }>;
}): Promise<Success> =>
  request<{ createInventoryAdjustment: Success }>(
    `mutation CreateInventoryAdjustment($input: CreateAdjustmentInput!) {
      createInventoryAdjustment(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined }),
        lines: input.lines.map((line) => clean(line)),
      },
    },
  ).then((d) => d.createInventoryAdjustment);

export const createTransfer = (input: {
  storeUuid: string;
  sourceBranchUuid: string;
  destinationBranchUuid: string;
  notes?: string;
  lines: Array<{ variantUuid: string; quantity: number }>;
}): Promise<Success> =>
  request<{ createStockTransfer: Success }>(
    `mutation CreateStockTransfer($input: CreateTransferInput!) {
      createStockTransfer(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined }),
        lines: input.lines,
      },
    },
  ).then((d) => d.createStockTransfer);

export const shipTransfer = (
  storeUuid: string,
  uuid: string,
): Promise<Success> =>
  request<{ shipStockTransfer: Success }>(
    `mutation ShipStockTransfer($storeUuid: String!, $uuid: String!) {
      shipStockTransfer(storeUuid: $storeUuid, uuid: $uuid) { ${SUCCESS} }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.shipStockTransfer);

export const receiveTransfer = (input: {
  storeUuid: string;
  uuid: string;
  lines?: Array<{ variantUuid: string; receivedQuantity: number }>;
  notes?: string;
}): Promise<Success> =>
  request<{ receiveStockTransfer: Success }>(
    `mutation ReceiveStockTransfer($input: ReceiveTransferInput!) {
      receiveStockTransfer(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, lines: undefined }),
        ...(input.lines?.length && { lines: input.lines }),
      },
    },
  ).then((d) => d.receiveStockTransfer);

export const cancelTransfer = (
  storeUuid: string,
  uuid: string,
  reason: string,
): Promise<Success> =>
  request<{ cancelStockTransfer: Success }>(
    `mutation CancelStockTransfer(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelStockTransfer(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${SUCCESS}
      }
    }`,
    { storeUuid, uuid, reason },
  ).then((d) => d.cancelStockTransfer);

export const setStockLevels = (input: {
  storeUuid: string;
  branchUuid: string;
  variantUuid: string;
  minimumStock?: number;
  reorderQuantity?: number;
}): Promise<Success> =>
  request<{ setStockLevels: Success }>(
    `mutation SetStockLevels($input: SetStockLevelsInput!) {
      setStockLevels(input: $input) { ${SUCCESS} }
    }`,
    // El cero es un valor legítimo —"quitá el mínimo"— así que no pasa por el
    // limpiador, que descarta los vacíos.
    {
      input: {
        ...clean({
          ...input,
          minimumStock: undefined,
          reorderQuantity: undefined,
        }),
        ...(input.minimumStock !== undefined && {
          minimumStock: input.minimumStock,
        }),
        ...(input.reorderQuantity !== undefined && {
          reorderQuantity: input.reorderQuantity,
        }),
      },
    },
  ).then((d) => d.setStockLevels);
