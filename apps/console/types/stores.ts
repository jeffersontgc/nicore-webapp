import type { FiscalRegime } from "@nicore/data";

import type { SubscriptionStatus } from "@/types/dashboard";

/**
 * Tipos del módulo de tiendas del console.
 *
 * Escritos a mano porque todavía no hay `graphql-codegen`. Cuando se monte,
 * estos se reemplazan por los generados. Espejo de
 * `pos-be/src/stores/models/platform-stores.ts`.
 */

/** Estado operativo de la tienda. Espejo de `StoreStatus`. */
export type StoreStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

/**
 * Una fila del listado. No es la entidad `Store`: es la tienda **con su plan,
 * su estado de cobro y su tamaño**, que es lo que el superadministrador mira.
 */
export interface PlatformStoreRow {
  uuid: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  phone: string | null;
  status: StoreStatus;
  businessTypeName: string;
  businessTypeCode: string;
  ownerName: string;
  ownerEmail: string;
  planCode: string | null;
  planName: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  monthlyPrice: number | null;
  trialEndsAt: string | null;
  branchCount: number;
  overdueAmount: number;
  /** Si la tienda traslada IVA. Lo cambia Nicore. */
  taxEnabled: boolean;
  /** `null` = sin declarar. */
  fiscalRegime: FiscalRegime | null;
  createdAt: string;
}

export interface PlatformStoresPaginated {
  data: PlatformStoreRow[];
  total: number;
  currentPage: number | null;
  prevPage: number | null;
  nextPage: number | null;
  lastPage: number | null;
}

export interface PlatformStoresData {
  platformStores: PlatformStoresPaginated;
}

export interface PlatformStoreData {
  platformStore: PlatformStoreRow;
}

/** Variables del listado. Todas opcionales salvo la paginación. */
export interface PlatformStoresVars {
  page?: number;
  take?: number;
  search?: string;
  status?: StoreStatus;
  subscriptionStatus?: SubscriptionStatus;
  planCode?: string;
  businessTypeUuid?: string;
}

/** Lo que se manda al dar de alta. Espejo de `CreateStoreInput`. */
export interface CreateStoreInput {
  ownerFirstname: string;
  ownerLastname: string;
  ownerEmail: string;
  ownerPassword: string;
  ownerPhone?: string;
  name: string;
  legalName?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  address?: string;
  businessTypeUuid: string;
  currencyCode?: string;
  planCode: string;
  agreedPrice?: number;
  trialDays?: number;
  branchName?: string;
  /** Ajustes que se pactan en la visita. Ver `pos-be/docs/taxes.md`. */
  taxEnabled?: boolean;
  allowCreditSales?: boolean;
  defaultCreditLimit?: number;
}

/** Forma estable que devuelve toda mutación del backend. */
export interface SuccessResponse {
  status: string;
  uuid: string | null;
  message: string | null;
}

export interface SetPlatformStoreTaxEnabledData {
  setPlatformStoreTaxEnabled: SuccessResponse;
}

export interface CreateStoreData {
  createStore: SuccessResponse;
}

/** Catálogos que necesita el formulario de alta. */
export interface BusinessTypeOption {
  uuid: string;
  code: string;
  name: string;
}

export interface PlanOption {
  uuid: string;
  code: string;
  name: string;
  referencePrice: number;
  trialDays: number;
}

export interface StoreFormCatalogsData {
  businessTypes: BusinessTypeOption[];
  plans: PlanOption[];
}
