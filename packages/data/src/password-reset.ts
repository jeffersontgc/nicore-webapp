const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

/**
 * Ejecuta una operación de recuperación de contraseña.
 *
 * Va con `fetch` directo y no con Apollo por lo mismo que `signIn`: no hay token
 * que adjuntar, no hay nada que cachear, y el error link sobra —aquí un fallo es
 * un enlace vencido, no una sesión que renovar, y dispararía un intento de
 * renovación sin sentido—. Además evita cargar el cliente entero en el bundle de
 * unas pantallas que se ven una vez en la vida.
 *
 * A diferencia de `signIn`, **no lleva `credentials: "include"`**: ninguna de
 * estas operaciones abre sesión ni recibe la cookie del refresh.
 */
const run = async <T>(
  query: string,
  variables: Record<string, unknown>,
  field: keyof T,
): Promise<T[keyof T]> => {
  let response: Response;

  try {
    response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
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

  const json = (await response.json()) as GraphQLResponse<T>;

  // El backend ya devuelve mensajes escritos para el usuario, así que se
  // muestran tal cual en vez de traducir códigos.
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");

  return json.data[field];
};

interface SuccessResponse {
  status: string;
  message?: string | null;
}

/**
 * Pide el enlace de restablecimiento.
 *
 * **Responde lo mismo exista o no la cuenta.** Es del backend, y la pantalla
 * tiene que respetarlo: enseñar "ese correo no está registrado" convertiría el
 * formulario en un comprobador de direcciones.
 */
export const forgotPassword = (email: string): Promise<SuccessResponse> =>
  run<{ forgotPassword: SuccessResponse }>(
    "mutation ForgotPassword($input: ForgotPasswordInput!) { forgotPassword(input: $input) { status message } }",
    { input: { email } },
    "forgotPassword",
  );

/** Canjea el token del correo por una contraseña nueva. */
export const resetPassword = (
  token: string,
  newPassword: string,
): Promise<SuccessResponse> =>
  run<{ resetPassword: SuccessResponse }>(
    "mutation ResetPassword($input: ResetPasswordInput!) { resetPassword(input: $input) { status message } }",
    { input: { token, newPassword } },
    "resetPassword",
  );

/**
 * Dice si el enlace sigue sirviendo, sin canjearlo.
 *
 * La pantalla lo consulta al abrirse. Sin esto, alguien escribiría dos veces una
 * contraseña nueva para enterarse al enviar de que el enlace ya había vencido.
 */
export const isPasswordResetTokenValid = (token: string): Promise<boolean> =>
  run<{ passwordResetTokenValid: boolean }>(
    "query PasswordResetTokenValid($token: String!) { passwordResetTokenValid(token: $token) }",
    { token },
    "passwordResetTokenValid",
  );
