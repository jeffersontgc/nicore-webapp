/**
 * La búsqueda global de `Ctrl + K`.
 *
 * Una sola consulta que mira en once sitios. El servidor devuelve `href` con
 * cada resultado, así que la paleta no tiene que saberse las rutas de once
 * módulos ni romperse el día que una cambie.
 */
import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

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
): Promise<SearchResults> => {
  const token = getAccessToken();
  if (!token) return Promise.reject(new Error("Sin sesión"));

  return fetch(GRAPHQL_URL, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      query: `query GlobalSearch($term: String!) {
        globalSearch(term: $term) {
          tookMs
          hits { kind uuid label detail extra href rank }
        }
      }`,
      variables: { term },
    }),
  })
    .then((response) => response.json() as Promise<GraphQLResponse<{ globalSearch: SearchResults }>>)
    .then((json) => {
      if (json.errors?.length) throw new Error(json.errors[0].message);
      if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
      return json.data.globalSearch;
    });
};
