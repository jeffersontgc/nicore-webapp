/**
 * Los aparatos del mostrador.
 *
 * El emparejamiento de verdad no pasa por acá: lo hace el proceso nativo (ver
 * `apps/store/lib/device-bridge.ts`). Estas llamadas guardan **qué hay y qué
 * pasó**.
 */
import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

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

export interface DeviceModelRow {
  uuid: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  protocol: string;
  make: string;
  model: string;
  supportStatus: DeviceSupportStatus;
  paperWidthMm: number | null;
  matchPatterns: string[];
  notes: string | null;
}

export interface StoreDeviceRow {
  uuid: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  name: string;
  identifier: string | null;
  isActive: boolean;
  isDefault: boolean;
  lastSeenAt: string | null;
  lastError: string | null;
  settings: Record<string, unknown> | null;
  deviceModel: DeviceModelRow | null;
}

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
  createdAt: string;
  resolvedAt: string | null;
}

const MODELO = `uuid kind connection protocol make model supportStatus
  paperWidthMm matchPatterns notes`;

const APARATO = `uuid kind connection name identifier isActive isDefault
  lastSeenAt lastError settings deviceModel { ${MODELO} }`;

const REPORTE = `uuid kind connection make model identifier symptom status
  resolutionNotes createdAt resolvedAt`;

export const fetchDeviceCatalog = (args: {
  kind?: DeviceKind;
  search?: string;
}): Promise<DeviceModelRow[]> =>
  request<{ deviceCatalog: DeviceModelRow[] }>(
    `query DeviceCatalog($kind: DeviceKind, $search: String) {
       deviceCatalog(kind: $kind, search: $search) { ${MODELO} }
     }`,
    args,
  ).then((data) => data.deviceCatalog);

/** Qué modelos se parecen a lo que encontró el sistema. */
export const identifyDevice = (hints: string[]): Promise<DeviceModelRow[]> =>
  request<{ identifyDevice: DeviceModelRow[] }>(
    `query IdentifyDevice($hints: [String!]!) {
       identifyDevice(hints: $hints) { ${MODELO} }
     }`,
    { hints },
  ).then((data) => data.identifyDevice);

export const fetchStoreDevices = (
  storeUuid: string,
): Promise<StoreDeviceRow[]> =>
  request<{ storeDevices: StoreDeviceRow[] }>(
    `query StoreDevices($storeUuid: String!) {
       storeDevices(storeUuid: $storeUuid) { ${APARATO} }
     }`,
    { storeUuid },
  ).then((data) => data.storeDevices);

export const fetchStoreDeviceReports = (
  storeUuid: string,
): Promise<DeviceReportRow[]> =>
  request<{ storeDeviceReports: DeviceReportRow[] }>(
    `query StoreDeviceReports($storeUuid: String!) {
       storeDeviceReports(storeUuid: $storeUuid) { ${REPORTE} }
     }`,
    { storeUuid },
  ).then((data) => data.storeDeviceReports);

export interface SaveStoreDeviceInput {
  storeUuid: string;
  uuid?: string;
  branchUuid?: string;
  deviceModelUuid?: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  name: string;
  identifier?: string;
  isDefault?: boolean;
  isActive?: boolean;
  paperWidthMm?: number;
}

export interface DeviceSuccess {
  status: string;
  uuid?: string | null;
  message?: string | null;
}

export const saveStoreDevice = (
  input: SaveStoreDeviceInput,
): Promise<DeviceSuccess> =>
  request<{ saveStoreDevice: DeviceSuccess }>(
    `mutation SaveStoreDevice($input: SaveStoreDeviceInput!) {
       saveStoreDevice(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.saveStoreDevice);

export const removeStoreDevice = (
  storeUuid: string,
  uuid: string,
): Promise<DeviceSuccess> =>
  request<{ removeStoreDevice: DeviceSuccess }>(
    `mutation RemoveStoreDevice($storeUuid: String!, $uuid: String!) {
       removeStoreDevice(storeUuid: $storeUuid, uuid: $uuid) {
         status uuid message
       }
     }`,
    { storeUuid, uuid },
  ).then((data) => data.removeStoreDevice);

/** Deja constancia de una prueba que hizo el puente nativo. */
export const recordDeviceProbe = (args: {
  storeUuid: string;
  uuid: string;
  ok: boolean;
  error?: string;
}): Promise<DeviceSuccess> =>
  request<{ recordDeviceProbe: DeviceSuccess }>(
    `mutation RecordDeviceProbe(
       $storeUuid: String!, $uuid: String!, $ok: Boolean!, $error: String
     ) {
       recordDeviceProbe(
         storeUuid: $storeUuid, uuid: $uuid, ok: $ok, error: $error
       ) { status uuid message }
     }`,
    args,
  ).then((data) => data.recordDeviceProbe);

export interface ReportDeviceInput {
  storeUuid: string;
  storeDeviceUuid?: string;
  deviceModelUuid?: string;
  kind: DeviceKind;
  connection: DeviceConnection;
  make?: string;
  model?: string;
  identifier?: string;
  symptom: string;
}

export const reportDeviceProblem = (
  input: ReportDeviceInput,
): Promise<DeviceSuccess> =>
  request<{ reportDeviceProblem: DeviceSuccess }>(
    `mutation ReportDeviceProblem($input: ReportDeviceInput!) {
       reportDeviceProblem(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.reportDeviceProblem);
