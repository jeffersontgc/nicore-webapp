import { getAccessToken } from "./auth-token";

/**
 * El cliente GraphQL de la aplicación de tienda.
 *
 * ─── Por qué está en un solo sitio ──────────────────────────────────────────
 *
 * Estaba copiado **veintiuna veces**, una por módulo de datos, con diferencias
 * solo en los comentarios. Eso no molesta hasta que hay que arreglar algo: la
 * comprobación del status HTTP que faltaba, faltaba veintiuna veces, y
 * arreglarla en `catalog.ts` no arreglaba `pos.ts`.
 *
 * ─── El status importa ──────────────────────────────────────────────────────
 *
 * Un servidor GraphQL contesta **200 incluso cuando la operación falla**: el
 * error va dentro del cuerpo, en `errors`. Por eso es fácil creer que mirar el
 * status no aporta nada. Y no aporta… hasta que lo que falla no es la
 * operación sino el servidor:
 *
 * - un **502 o 504** del proxy devuelve HTML, y `response.json()` explota con
 *   «Unexpected token <», que no le dice nada a nadie;
 * - un **500** puede venir con el cuerpo vacío, y entonces `json.data` es
 *   `undefined` y el usuario leía «El servidor no devolvió una respuesta»
 *   —cierto, pero inútil: no dice que se cayó;
 * - un **401** con el token vencido acababa en el mismo mensaje genérico en vez
 *   de en «se cerró la sesión».
 *
 * Mirando el status primero, cada uno de esos casos se cuenta como lo que es.
 */

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

/** Qué decirle a alguien según lo que contestó el servidor. */
const httpMessage = (status: number): string => {
  if (status === 401 || status === 403) {
    return "Se cerró la sesión. Volvé a entrar.";
  }
  if (status === 413) return "Lo que se mandó es demasiado grande.";
  if (status === 429) return "Demasiadas peticiones seguidas. Esperá un momento.";
  if (status === 502 || status === 503 || status === 504) {
    return "El servidor no está respondiendo. Probá de nuevo en un momento.";
  }
  if (status >= 500) return `El servidor falló (${status}).`;
  return `La petición no se pudo completar (${status}).`;
};

/** El cuerpo como JSON, o `null` si lo que vino no lo era. */
const safeJson = async <T>(
  response: Response,
): Promise<GraphQLResponse<T> | null> => {
  try {
    return (await response.json()) as GraphQLResponse<T>;
  } catch {
    // Un 502 del proxy devuelve HTML: no es un fallo que haya que propagar
    // como error de análisis, es que el servidor no está.
    return null;
  }
};

export const request = async <T>(
  query: string,
  variables?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  /*
   * El status primero, pero sin tirar el cuerpo.
   *
   * GraphQL contesta 400 con un `errors` perfectamente útil —«Variable $input
   * de tipo incorrecto»— y perderlo por mirar solo el status sería cambiar un
   * mensaje pobre por otro. Así que ante un status malo se intenta leer el
   * cuerpo igualmente, y solo si no hay nada aprovechable manda el status.
   */
  if (!response.ok) {
    const body = await safeJson<T>(response);
    if (body?.errors?.length) throw new Error(body.errors[0].message);
    throw new Error(httpMessage(response.status));
  }

  const json = await safeJson<T>(response);

  if (json?.errors?.length) {
    /*
     * Los mensajes del backend están escritos para quien está en el mostrador
     * —«La caja Principal ya tiene un turno abierto», «El código 7501 ya está
     * en Gaseosa 600 ml»— así que se muestran tal cual en vez de traducirlos a
     * uno genérico.
     */
    throw new Error(json.errors[0].message);
  }

  if (!json?.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};
