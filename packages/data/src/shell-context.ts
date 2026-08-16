import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

export interface ShellUser {
  uuid: string;
  firstname?: string | null;
  lastname?: string | null;
  email: string;
}

export interface ShellStore {
  uuid: string;
  name: string;
}

export interface ShellBranch {
  uuid: string;
  name: string;
  isMain: boolean;
}

export interface ShellContext {
  user: ShellUser;
  /** true si la sesión se abrió sobre una membresía de dueño. */
  isOwner: boolean;
  stores: ShellStore[];
  branches: ShellBranch[];
}

/**
 * Todo lo que el armazón necesita, en **una sola petición**.
 *
 * Son tres consultas distintas —quién sos, si sos dueño, y qué tiendas y
 * sucursales tenés— pero van juntas a propósito: el armazón se pinta en todas
 * las pantallas y no puede costar tres viajes al servidor antes de enseñar
 * nada.
 *
 * Va con `fetch` y no con Apollo por lo mismo que el resto de la aplicación de
 * tienda: todavía no hay ninguna pantalla usando el cliente, y montarlo entero
 * para esto cargaría Apollo en el primer render de cada ruta. Cuando el store
 * empiece a leer datos de verdad, esto se mueve a una consulta con caché.
 */
const QUERY = `query ShellContext {
  me { uuid firstname lastname email }
  myTenants { uuid isOwner }
  stores(page: 1, take: 20) { data { uuid name } }
}`;

const BRANCHES = `query ShellBranches($storeUuid: String!) {
  storeBranches(storeUuid: $storeUuid) { uuid name isMain }
}`;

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

export const fetchShellContext = async (): Promise<ShellContext> => {
  const data = await request<{
    me: ShellUser;
    myTenants: Array<{ uuid: string; isOwner: boolean }>;
    stores: { data: ShellStore[] };
  }>(QUERY);

  const stores = data.stores.data;

  // Las sucursales cuelgan de una tienda, así que solo se piden si hay alguna.
  // Un fallo aquí no debe tumbar el armazón: sin sucursales la cabecera enseña
  // solo la tienda, que es peor pero no impide trabajar.
  let branches: ShellBranch[] = [];
  if (stores[0]) {
    branches = await request<{ storeBranches: ShellBranch[] }>(BRANCHES, {
      storeUuid: stores[0].uuid,
    })
      .then((r) => r.storeBranches)
      .catch(() => []);
  }

  return {
    user: data.me,
    // La sesión se abre sobre una membresía concreta; si alguna es de dueño,
    // este usuario administra su tienda.
    isOwner: data.myTenants.some((tenant) => tenant.isOwner),
    stores,
    branches,
  };
};
