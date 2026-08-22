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

/**
 * La apariencia de la tienda.
 *
 * **Sin el color del texto.** El que va encima de cada fondo se calcula por
 * luminancia en el cliente (`lib/branding.ts`): dejarlo configurar sería dejar
 * construir una tienda ilegible.
 */
export interface StoreBranding {
  uuid: string;
  /** El color de la marca. Es el que toma `bg-primary`. */
  primaryColor: string;
  buttonColor: string;
  /** El identificador corto de la tipografía: `geist`, `inter`… */
  fontFamily: string;
  /**
   * El fondo de pantalla: `white`, `gray`, `dark`, `black` o `system`.
   *
   * Lista cerrada, al revés que los dos colores: el fondo arrastra los textos,
   * los bordes y las superficies, que se calculan contra él.
   */
  background: string;
}

export interface BrandingSuccess {
  status: string;
  uuid?: string | null;
  message?: string | null;
}

/**
 * La lee cualquiera de la tienda, no solo el dueño.
 *
 * Con estos colores se pinta cada pantalla —el mostrador incluido, que abre un
 * vendedor—, así que exigir dueño para leerlos dejaría la aplicación sin marca
 * para todo el mundo menos uno.
 */
export const fetchStoreBranding = (
  storeUuid: string,
): Promise<StoreBranding> =>
  request<{ storeBranding: StoreBranding }>(
    `query StoreBranding($storeUuid: String!) {
       storeBranding(storeUuid: $storeUuid) {
         uuid primaryColor buttonColor fontFamily background
       }
     }`,
    { storeUuid },
  ).then((data) => data.storeBranding);

export interface UpdateStoreBrandingInput {
  storeUuid: string;
  /** `#rrggbb`. El servidor rechaza la forma corta. */
  primaryColor?: string;
  buttonColor?: string;
  fontFamily?: string;
  background?: string;
}

export const updateStoreBranding = (
  input: UpdateStoreBrandingInput,
): Promise<BrandingSuccess> =>
  request<{ updateStoreBranding: BrandingSuccess }>(
    `mutation UpdateStoreBranding($input: UpdateStoreBrandingInput!) {
       updateStoreBranding(input: $input) { status uuid message }
     }`,
    { input },
  ).then((data) => data.updateStoreBranding);

/** Vuelve a los colores y la tipografía de Nicore. */
export const resetStoreBranding = (
  storeUuid: string,
): Promise<BrandingSuccess> =>
  request<{ resetStoreBranding: BrandingSuccess }>(
    `mutation ResetStoreBranding($storeUuid: String!) {
       resetStoreBranding(storeUuid: $storeUuid) { status uuid message }
     }`,
    { storeUuid },
  ).then((data) => data.resetStoreBranding);
