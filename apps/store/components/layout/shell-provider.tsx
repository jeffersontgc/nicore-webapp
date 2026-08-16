"use client";

import React from "react";
import { endSession, fetchShellContext, type ShellContext } from "@nicore/data";

interface State {
  context: ShellContext | null;
  /** true mientras no se sabe nada todavía. */
  isLoading: boolean;
}

const ShellContextValue = React.createContext<State>({
  context: null,
  isLoading: true,
});

export const useShell = (): State => React.useContext(ShellContextValue);

/**
 * Carga una sola vez lo que el armazón necesita y lo reparte.
 *
 * Un contexto y no una consulta por componente: la barra necesita el rol, la
 * cabecera el nombre de la tienda y el menú los datos del usuario, y todo eso
 * llega en la misma petición. Pedirlo tres veces sería tres viajes para pintar
 * una sola pantalla.
 *
 * **El armazón se pinta antes de que llegue la respuesta.** Lo que se sabe sin
 * preguntar —los módulos, la ruta activa— está en el cliente; solo el nombre de
 * la tienda y el rol esperan, y esos se enseñan como esqueleto. Bloquear la
 * navegación entera por una consulta haría que cada carga empezara en blanco.
 */
const ShellProvider = ({ children }: { children: React.ReactNode }) => {
  const [state, setState] = React.useState<State>({
    context: null,
    isLoading: true,
  });

  React.useEffect((): (() => void) => {
    let isCurrent = true;

    fetchShellContext()
      .then((context: ShellContext): void => {
        if (isCurrent) setState({ context, isLoading: false });
      })
      .catch((failure: unknown): void => {
        if (!isCurrent) return;

        // "Sin sesión" es la cookie borrada o vencida entre pestañas: se sale
        // en vez de dejar un armazón vacío que falla en cada clic.
        if (failure instanceof Error && failure.message === "Sin sesión") {
          endSession("/auth/login");
          return;
        }

        setState({ context: null, isLoading: false });
      });

    return (): void => {
      isCurrent = false;
    };
  }, []);

  return (
    <ShellContextValue.Provider value={state}>
      {children}
    </ShellContextValue.Provider>
  );
};

export default ShellProvider;
