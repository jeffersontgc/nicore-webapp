import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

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

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type DeliveryStatus =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED"
  | "RETURNED";

export type DeliveryType = "PICKUP" | "LOCAL_DELIVERY" | "THIRD_PARTY";
export type DeliveryPaymentStatus = "UNPAID" | "PAID" | "COD";
export type DeliveryDateField = "SCHEDULED" | "DELIVERED" | "CREATED";
export type DeliveryOrder = "SCHEDULED" | "NEWEST" | "CUSTOMER" | "ROUTE";

/** Una fila de la pizarra de reparto. */
export interface DeliveryRow {
  uuid: string;
  deliveryNumber: string;
  type: DeliveryType;
  status: DeliveryStatus;
  paymentStatus: DeliveryPaymentStatus;
  branchName: string | null;
  customerUuid: string | null;
  customerName: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  address: string | null;
  city: string | null;
  reference: string | null;
  latitude: number | null;
  longitude: number | null;
  saleUuid: string | null;
  saleNumber: string | null;
  saleTotal: number | null;
  amountToCollect: number;
  courierUuid: string | null;
  courierName: string | null;
  createdByName: string | null;
  itemCount: number;
  totalQuantity: number;
  scheduledAt: string | null;
  preparedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  minutesLate: number | null;
  minutesToDeliver: number | null;
  isOpen: boolean;
}

export interface DeliveriesBoard {
  data: DeliveryRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  /** Totales de todo el filtro, no de la página. */
  openCount: number;
  overdueCount: number;
  unassignedCount: number;
  pendingToCollect: number;
}

export interface DeliveryLineRow {
  variantUuid: string;
  productName: string;
  variantName: string | null;
  sku: string | null;
  unit: string | null;
  quantity: number;
  soldQuantity: number | null;
}

export interface DeliveryEventRow {
  createdAt: string;
  fromStatus: DeliveryStatus | null;
  toStatus: DeliveryStatus;
  reason: string | null;
  userName: string | null;
  minutesInPrevious: number | null;
}

export interface DeliveryDetail {
  delivery: DeliveryRow;
  lines: DeliveryLineRow[];
  timeline: DeliveryEventRow[];
  /** Los pasos que el servidor va a aceptar. La pantalla no los adivina. */
  nextStatuses: DeliveryStatus[];
  otherOpenForCustomer: number;
}

export interface DeliveryStatusCount {
  status: DeliveryStatus;
  count: number;
  amountToCollect: number;
}

export interface DeliveryCourierRow {
  uuid: string | null;
  name: string;
  openCount: number;
  overdueCount: number;
  deliveredCount: number;
  failedCount: number;
  averageMinutes: number | null;
  pendingToCollect: number;
}

export interface DeliverySummary {
  openCount: number;
  todayCount: number;
  overdueCount: number;
  unassignedCount: number;
  unscheduledCount: number;
  deliveredToday: number;
  failedToday: number;
  pendingToCollect: number;
  averageMinutesToDeliver: number | null;
  failureRate: number | null;
  onTimeRate: number | null;
  byStatus: DeliveryStatusCount[];
  couriers: DeliveryCourierRow[];
}

export interface CourierOption {
  uuid: string;
  name: string;
  openCount: number;
}

export interface DeliveryResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

const DELIVERY_ROW = `uuid deliveryNumber type status paymentStatus
  branchName customerUuid customerName recipientName recipientPhone
  address city reference latitude longitude
  saleUuid saleNumber saleTotal amountToCollect
  courierUuid courierName createdByName itemCount totalQuantity
  scheduledAt preparedAt shippedAt deliveredAt failedAt cancelledAt createdAt
  minutesLate minutesToDeliver isOpen`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

/** Todos los filtros de la pizarra. */
export interface DeliveryFilters {
  storeUuid: string;
  search?: string;
  statuses?: DeliveryStatus[];
  type?: DeliveryType;
  paymentStatus?: DeliveryPaymentStatus;
  branchUuid?: string;
  customerUuid?: string;
  courierUuid?: string;
  dateField?: DeliveryDateField;
  from?: string;
  to?: string;
  openOnly?: boolean;
  todayOnly?: boolean;
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  unscheduledOnly?: boolean;
  pendingPaymentOnly?: boolean;
  city?: string;
  withCoordinatesOnly?: boolean;
  order?: DeliveryOrder;
  page?: number;
  take?: number;
}

export const fetchDeliveriesBoard = (
  filters: DeliveryFilters,
): Promise<DeliveriesBoard> =>
  request<{ deliveriesBoard: DeliveriesBoard }>(
    `query DeliveriesBoard(
      $storeUuid: String, $search: String, $statuses: [String!],
      $type: DeliveryType, $paymentStatus: DeliveryPaymentStatus,
      $branchUuid: String, $customerUuid: String, $courierUuid: String,
      $dateField: DeliveryDateField, $from: String, $to: String,
      $openOnly: Boolean, $todayOnly: Boolean, $overdueOnly: Boolean,
      $unassignedOnly: Boolean, $unscheduledOnly: Boolean,
      $pendingPaymentOnly: Boolean, $city: String,
      $withCoordinatesOnly: Boolean, $order: DeliveryOrder,
      $page: Int!, $take: Int!
    ) {
      deliveriesBoard(
        storeUuid: $storeUuid, search: $search, statuses: $statuses,
        type: $type, paymentStatus: $paymentStatus, branchUuid: $branchUuid,
        customerUuid: $customerUuid, courierUuid: $courierUuid,
        dateField: $dateField, from: $from, to: $to,
        openOnly: $openOnly, todayOnly: $todayOnly, overdueOnly: $overdueOnly,
        unassignedOnly: $unassignedOnly, unscheduledOnly: $unscheduledOnly,
        pendingPaymentOnly: $pendingPaymentOnly, city: $city,
        withCoordinatesOnly: $withCoordinatesOnly, order: $order,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        openCount overdueCount unassignedCount pendingToCollect
        data { ${DELIVERY_ROW} }
      }
    }`,
    { page: 1, take: 20, ...clean(filters) },
  ).then((d) => d.deliveriesBoard);

export const fetchDeliveryDetail = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<DeliveryDetail> =>
  request<{ deliveryDetail: DeliveryDetail }>(
    `query DeliveryDetail($storeUuid: String!, $uuid: String!) {
      deliveryDetail(storeUuid: $storeUuid, uuid: $uuid) {
        nextStatuses otherOpenForCustomer
        delivery { ${DELIVERY_ROW} }
        lines {
          variantUuid productName variantName sku unit quantity soldQuantity
        }
        timeline {
          createdAt fromStatus toStatus reason userName minutesInPrevious
        }
      }
    }`,
    variables,
  ).then((d) => d.deliveryDetail);

export const fetchDeliverySummary = (filters: {
  storeUuid: string;
  branchUuid?: string;
  courierUuid?: string;
  from?: string;
  to?: string;
}): Promise<DeliverySummary> =>
  request<{ deliverySummary: DeliverySummary }>(
    `query DeliverySummary(
      $storeUuid: String, $branchUuid: String, $courierUuid: String,
      $from: String, $to: String
    ) {
      deliverySummary(
        storeUuid: $storeUuid, branchUuid: $branchUuid,
        courierUuid: $courierUuid, from: $from, to: $to
      ) {
        openCount todayCount overdueCount unassignedCount unscheduledCount
        deliveredToday failedToday pendingToCollect
        averageMinutesToDeliver failureRate onTimeRate
        byStatus { status count amountToCollect }
        couriers {
          uuid name openCount overdueCount deliveredCount failedCount
          averageMinutes pendingToCollect
        }
      }
    }`,
    clean(filters),
  ).then((d) => d.deliverySummary);

export const fetchCouriers = (storeUuid: string): Promise<CourierOption[]> =>
  request<{ deliveryCouriers: CourierOption[] }>(
    `query DeliveryCouriers($storeUuid: String!) {
      deliveryCouriers(storeUuid: $storeUuid) { uuid name openCount }
    }`,
    { storeUuid },
  ).then((d) => d.deliveryCouriers);

export const fetchDeliveryCities = (storeUuid: string): Promise<string[]> =>
  request<{ deliveryCities: string[] }>(
    `query DeliveryCities($storeUuid: String!) {
      deliveryCities(storeUuid: $storeUuid)
    }`,
    { storeUuid },
  ).then((d) => d.deliveryCities);

// ─── Escritura ───────────────────────────────────────────────────────────────

export interface DeliveryAddressValues {
  recipientName: string;
  recipientPhone?: string;
  address: string;
  city?: string;
  state?: string;
  reference?: string;
  latitude?: number;
  longitude?: number;
}

export const createDelivery = (input: {
  storeUuid: string;
  branchUuid: string;
  saleUuid?: string;
  customerUuid?: string;
  type?: DeliveryType;
  paymentStatus?: DeliveryPaymentStatus;
  scheduledAt?: string;
  courierUuid?: string;
  address?: DeliveryAddressValues;
  lines?: Array<{
    variantUuid: string;
    quantity: number;
    saleItemUuid?: string;
  }>;
  notes?: string;
}): Promise<DeliveryResult> =>
  request<{ createDelivery: DeliveryResult }>(
    `mutation CreateDelivery($input: CreateDeliveryInput!) {
      createDelivery(input: $input) { ${RESULT} }
    }`,
    // `address` y `lines` son objetos: `clean` los dejaría pasar enteros, así
    // que se limpia solo el primer nivel y los anidados se mandan tal cual.
    { input: clean(input) },
  ).then((d) => d.createDelivery);

export const updateDelivery = (input: {
  storeUuid: string;
  uuid: string;
  type?: DeliveryType;
  paymentStatus?: DeliveryPaymentStatus;
  scheduledAt?: string;
  address?: DeliveryAddressValues;
  notes?: string;
}): Promise<DeliveryResult> =>
  request<{ updateDelivery: DeliveryResult }>(
    `mutation UpdateDelivery($input: UpdateDeliveryInput!) {
      updateDelivery(input: $input) { ${RESULT} }
    }`,
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateDelivery);

/** Mueve la entrega al estado pedido. El servidor valida el paso. */
export const advanceDelivery = (input: {
  storeUuid: string;
  uuid: string;
  status: DeliveryStatus;
  reason?: string;
}): Promise<DeliveryResult> =>
  request<{ advanceDelivery: DeliveryResult }>(
    `mutation AdvanceDelivery($input: AdvanceDeliveryInput!) {
      advanceDelivery(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.advanceDelivery);

/** Cancelar es del dueño y exige motivo, de ahí su propia mutación. */
export const cancelDelivery = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<DeliveryResult> =>
  request<{ cancelDelivery: DeliveryResult }>(
    `mutation CancelDelivery(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelDelivery(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.cancelDelivery);

export const assignDeliveryCourier = (input: {
  storeUuid: string;
  uuid: string;
  courierUuid?: string;
}): Promise<DeliveryResult> =>
  request<{ assignDeliveryCourier: DeliveryResult }>(
    `mutation AssignDeliveryCourier($input: AssignCourierInput!) {
      assignDeliveryCourier(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.assignDeliveryCourier);

export const rescheduleDelivery = (input: {
  storeUuid: string;
  uuid: string;
  scheduledAt: string;
  reason?: string;
}): Promise<DeliveryResult> =>
  request<{ rescheduleDelivery: DeliveryResult }>(
    `mutation RescheduleDelivery($input: RescheduleDeliveryInput!) {
      rescheduleDelivery(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.rescheduleDelivery);

/** El repartidor volvió con la plata del contra entrega. */
export const collectDelivery = (input: {
  storeUuid: string;
  uuid: string;
  amount?: number;
  paymentMethodUuid?: string;
  reference?: string;
}): Promise<DeliveryResult> =>
  request<{ collectDelivery: DeliveryResult }>(
    `mutation CollectDelivery($input: CollectDeliveryInput!) {
      collectDelivery(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.collectDelivery);
