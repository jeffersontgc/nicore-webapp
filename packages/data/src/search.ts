/**
 * La búsqueda global de `Ctrl + K`.
 *
 * Una sola consulta que mira en once sitios. El servidor devuelve `href` con
 * cada resultado, así que la paleta no tiene que saberse las rutas de once
 * módulos ni romperse el día que una cambie.
 */
import { request } from "./graphql-client";

export type SearchKind =
  | "PRODUCT"
  | "CUSTOMER"
  | "SALE"
  | "SALE_RETURN"
  | "PURCHASE"
  | "EXPENSE"
  | "DELIVERY"
  | "SUPPLIER"
  | "EMPLOYEE"
  | "JOURNAL_ENTRY"
  | "ACCOUNT";

export interface SearchHit {
  kind: SearchKind;
  uuid: string;
  label: string;
  detail: string | null;
  extra: string | null;
  href: string;
  rank: number;
}

export interface SearchResults {
  hits: SearchHit[];
  /** Cuánto tardó la consulta. Se enseña para poder vigilarlo. */
  tookMs: number;
}

export const globalSearch = (
  term: string,
  signal?: AbortSignal,
): Promise<SearchResults> =>
  request<{ globalSearch: SearchResults }>(
    `query GlobalSearch($term: String!) {
       globalSearch(term: $term) {
         tookMs
         hits { kind uuid label detail extra href rank }
       }
     }`,
    { term },
    signal,
  ).then((data) => data.globalSearch);
