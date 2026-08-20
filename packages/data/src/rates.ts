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

export type RateSource = "OFFICIAL" | "COMMERCIAL" | "MANUAL" | "API";
export type RateScope = "ALL" | "GLOBAL" | "STORE";
export type RateOrder = "RECENT" | "OLDEST" | "RATE";

export interface RateRow {
  uuid: string;
  fromCurrencyCode: string;
  toCurrencyCode: string;
  fromCurrencyName: string | null;
  toCurrencyName: string | null;
  rate: number;
  rateDate: string;
  source: RateSource;
  notes: string | null;
  isStoreRate: boolean;
  storeName: string | null;
  createdByName: string | null;
  createdByUuid: string | null;
  createdAt: string;
  updatedAt: string;
  previousRate: number | null;
  change: number | null;
  daysSincePrevious: number | null;
}

export interface RatesView {
  data: RateRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  minimumRate: number | null;
  maximumRate: number | null;
  averageRate: number | null;
}

export interface RatePoint {
  date: string;
  rate: number;
  source: RateSource;
}

export interface RatePairRow {
  from: string;
  to: string;
  fromName: string | null;
  toName: string | null;
  latestRate: number | null;
  latestDate: string | null;
  rateCount: number;
}

export interface CurrencyRow {
  code: string;
  name: string;
  symbol: string | null;
  decimalDigits: number;
  isActive: boolean;
  isStoreCurrency: boolean;
}

export interface RateSummary {
  from: string;
  to: string;
  officialRate: number | null;
  officialDate: string | null;
  commercialRate: number | null;
  commercialDate: string | null;
  spread: number | null;
  missingToday: boolean;
  daysSinceLast: number | null;
  changeInRange: number | null;
  minimumRate: number | null;
  maximumRate: number | null;
  averageRate: number | null;
  series: RatePoint[];
}

export interface RateResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

/** El resultado de convertir un importe. */
export interface Conversion {
  amount: number;
  convertedAmount: number;
  appliedRate: {
    fromCurrencyCode: string;
    toCurrencyCode: string;
    rate: number;
    requestedDate: string;
    effectiveDate: string;
    source: RateSource;
    isExactDate: boolean;
    isInverted: boolean;
    isStoreRate: boolean;
  };
}

const RESULT = `status uuid message`;

const RATE_ROW = `uuid fromCurrencyCode toCurrencyCode fromCurrencyName
  toCurrencyName rate rateDate source notes isStoreRate storeName
  createdByName createdByUuid createdAt updatedAt previousRate change
  daysSincePrevious`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export interface RateFilters {
  storeUuid: string;
  from?: string;
  to?: string;
  sources?: RateSource[];
  scope?: RateScope;
  fromDate?: string;
  toDate?: string;
  createdByUuid?: string;
  search?: string;
  order?: RateOrder;
  page?: number;
  take?: number;
}

export const fetchRates = (filters: RateFilters): Promise<RatesView> =>
  request<{ ratesView: RatesView }>(
    `query RatesView(
      $storeUuid: String, $from: String, $to: String, $sources: [String!],
      $scope: RateScope, $fromDate: String, $toDate: String,
      $createdByUuid: String, $search: String, $order: RateOrder,
      $page: Int!, $take: Int!
    ) {
      ratesView(
        storeUuid: $storeUuid, from: $from, to: $to, sources: $sources,
        scope: $scope, fromDate: $fromDate, toDate: $toDate,
        createdByUuid: $createdByUuid, search: $search, order: $order,
        page: $page, take: $take
      ) {
        total currentPage lastPage minimumRate maximumRate averageRate
        data { ${RATE_ROW} }
      }
    }`,
    { page: 1, take: 30, ...clean(filters) },
  ).then((d) => d.ratesView);

export const fetchRateSummary = (variables: {
  storeUuid: string;
  from: string;
  to: string;
  days?: number;
}): Promise<RateSummary> =>
  request<{ rateSummary: RateSummary }>(
    `query RateSummary(
      $storeUuid: String, $from: String!, $to: String!, $days: Int
    ) {
      rateSummary(storeUuid: $storeUuid, from: $from, to: $to, days: $days) {
        from to officialRate officialDate commercialRate commercialDate
        spread missingToday daysSinceLast changeInRange
        minimumRate maximumRate averageRate
        series { date rate source }
      }
    }`,
    clean(variables),
  ).then((d) => d.rateSummary);

export const fetchRatePairs = (storeUuid: string): Promise<RatePairRow[]> =>
  request<{ ratePairs: RatePairRow[] }>(
    `query RatePairs($storeUuid: String!) {
      ratePairs(storeUuid: $storeUuid) {
        from to fromName toName latestRate latestDate rateCount
      }
    }`,
    { storeUuid },
  ).then((d) => d.ratePairs);

export const fetchCurrencyOptions = (
  storeUuid: string,
): Promise<CurrencyRow[]> =>
  request<{ currencyOptions: CurrencyRow[] }>(
    `query CurrencyOptions($storeUuid: String!) {
      currencyOptions(storeUuid: $storeUuid) {
        code name symbol decimalDigits isActive isStoreCurrency
      }
    }`,
    { storeUuid },
  ).then((d) => d.currencyOptions);

/** Convierte un importe con la tasa de la fecha. */
export const convertAmount = (variables: {
  amount: number;
  from: string;
  to: string;
  date?: string;
  storeUuid?: string;
}): Promise<Conversion> =>
  request<{ convertCurrency: Conversion }>(
    `query ConvertCurrency(
      $amount: Float!, $from: String!, $to: String!, $date: String,
      $storeUuid: String
    ) {
      convertCurrency(
        amount: $amount, from: $from, to: $to, date: $date, storeUuid: $storeUuid
      ) {
        amount convertedAmount
        appliedRate {
          fromCurrencyCode toCurrencyCode rate requestedDate effectiveDate
          source isExactDate isInverted isStoreRate
        }
      }
    }`,
    clean(variables),
  ).then((d) => d.convertCurrency);

// ─── Escritura ───────────────────────────────────────────────────────────────

export const registerRate = (input: {
  storeUuid?: string;
  fromCurrencyCode: string;
  toCurrencyCode: string;
  rate: number;
  rateDate: string;
  source?: RateSource;
  notes?: string;
}): Promise<RateResult> =>
  request<{ registerExchangeRate: RateResult }>(
    `mutation RegisterExchangeRate($input: RegisterExchangeRateInput!) {
      registerExchangeRate(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.registerExchangeRate);

export const deleteRate = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<RateResult> =>
  request<{ deleteExchangeRate: RateResult }>(
    `mutation DeleteExchangeRate($storeUuid: String!, $uuid: String!) {
      deleteExchangeRate(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.deleteExchangeRate);
