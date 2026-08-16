import { endSession } from "@nicore/data";

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

/**
 * Cierra la sesión: avisa al backend para que invalide el refresh y borre su
 * cookie httpOnly, y después limpia el cliente.
 *
 * Si el backend falla, se cierra igual en el cliente: dejar al usuario dentro
 * porque la red se cayó es peor que cerrar de más.
 */
export const logout = async (): Promise<void> => {
  try {
    await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        query: "mutation Logout { logout { status message } }",
      }),
    });
  } catch {
    // Sin manejo: el cierre local ocurre igual.
  }

  endSession("/login");
};
