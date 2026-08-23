import { setAccessToken } from "./auth-token";
import type { AuthResult, SignInInput } from "./types";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

const FIELDS: string = "accessToken expiresIn user { uuid firstname lastname email }";

interface GraphQLResponse {
  data?: Record<string, AuthResult | undefined>;
  errors?: Array<{ message: string }>;
}

/**
 * Ejecuta una mutación de inicio de sesión.
 *
 * Va con `fetch` directo y no con Apollo, por tres razones: todavía no hay
 * token que adjuntar, no hay nada que cachear, y el error link sobra —un 401
 * aquí es una contraseña equivocada, no una sesión vencida, y dispararía un
 * intento de renovación sin sentido. Además evita cargar el cliente entero en
 * el bundle de la pantalla de login.
 *
 * `credentials: "include"` es obligatorio: el backend responde con la cookie
 * httpOnly del refresh token y sin esto el navegador la descarta.
 */
const run = async (
  mutation: string,
  input: SignInInput,
): Promise<AuthResult> => {
  let response: Response;

  try {
    response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        query: `mutation ${mutation}($input: LoginInput!) { ${mutation}(input: $input) { ${FIELDS} } }`,
        variables: { input },
      }),
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor. Revisá tu conexión.");
  }

  /*
   * El status, antes de leer el cuerpo.
   *
   * Un 502 del proxy devuelve HTML y `response.json()` explota con «Unexpected
   * token <», que en la pantalla de entrar se lee como si las credenciales
   * estuvieran mal. Aquí importa más que en ningún sitio: es la primera
   * pantalla y quien la ve no tiene forma de saber qué pasó.
   */
  if (!response.ok && response.status >= 500) {
    throw new Error(
      "El servidor no está respondiendo. Probá de nuevo en un momento.",
    );
  }

  const json = (await response.json()) as GraphQLResponse;

  // El backend ya devuelve mensajes escritos para el usuario —"Credenciales
  // inválidas", "Esta cuenta no es de personal de plataforma"—, así que se
  // muestran tal cual en vez de traducir códigos.
  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }

  const result: AuthResult | undefined = json.data?.[mutation];
  if (!result?.accessToken) {
    throw new Error("El servidor no devolvió una sesión válida.");
  }

  setAccessToken(result.accessToken);
  return result;
};

/** Inicio de sesión del console: exige una cuenta de plataforma. */
export const signInConsole = (input: SignInInput): Promise<AuthResult> =>
  run("signInConsole", input);

/** Inicio de sesión de una tienda: dueño o vendedor. */
export const signIn = (input: SignInInput): Promise<AuthResult> =>
  run("signIn", input);
