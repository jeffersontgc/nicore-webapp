import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

/** Lo que el backend deja ver a una tienda suspendida. */
export interface SuspensionDetail {
  storeUuid: string;
  storeName: string;
  planName: string;
  /** Lo que escribió quien suspendió. Suele traer el contacto para arreglarlo. */
  reason: string;
  suspendedAt: string | null;
  totalDue: number;
  /** Vencimiento del cargo más viejo sin pagar, `YYYY-MM-DD`. */
  oldestDueDate: string | null;
}

const QUERY = `query MySuspension {
  mySuspension {
    storeUuid
    storeName
    planName
    reason
    suspendedAt
    totalDue
    oldestDueDate
  }
}`;

/**
 * Detalle de la suspensión de la tienda propia.
 *
 * Va con `fetch` y no con Apollo aunque haga falta el token: es **una** consulta
 * en una pantalla sin caché ni reactividad, a la que se llega una vez y de la
 * que se sale. Montar el cliente entero —y su proveedor en un layout— para eso
 * cargaría Apollo en el bundle de la única página que un dueño bloqueado puede
 * abrir.
 *
 * Devuelve `null` cuando la tienda **ya no está suspendida**, que es la señal
 * que usa la pantalla para sacar al usuario de ahí.
 */
export const fetchMySuspension = async (): Promise<SuspensionDetail | null> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query: QUERY }),
  });

  const json = (await response.json()) as {
    data?: { mySuspension: SuspensionDetail | null };
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) throw new Error(json.errors[0].message);

  return json.data?.mySuspension ?? null;
};
