"use client";

import type React from "react";
import { ApolloLink, CombinedGraphQLErrors } from "@apollo/client";
import { SetContextLink } from "@apollo/client/link/context";
import { ErrorLink } from "@apollo/client/link/error";
import { HttpLink } from "@apollo/client/link/http";
import {
  ApolloClient,
  ApolloNextAppProvider,
  InMemoryCache,
  SSRMultipartLink,
} from "@apollo/client-integration-nextjs";
import { from, mergeMap } from "rxjs";

import { endSession, getAccessToken, refreshAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

/**
 * Cliente de Apollo compatible con el App Router.
 *
 * En cliente: adjunta el access token como Bearer y, ante un `UNAUTHENTICATED`,
 * intenta renovar y reintenta la operación una sola vez.
 *
 * En servidor: `SSRMultipartLink` para streaming, sin error link — en SSR no
 * hay cookies del navegador que renovar ni sesión que cerrar.
 */
const makeClient = (loginPath: string): ApolloClient => {
  const httpLink = new HttpLink({
    uri: GRAPHQL_URL,
    // Necesario para que viaje la cookie httpOnly del refresh token.
    credentials: "include",
  });

  const authLink = new SetContextLink((prevContext) => {
    const token: string | undefined = getAccessToken();

    return {
      headers: {
        ...prevContext.headers,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    };
  });

  const errorLink = new ErrorLink(({ error, operation, forward }) => {
    if (!CombinedGraphQLErrors.is(error)) return;

    const isAuthError: boolean = error.errors.some(
      (e) => e.extensions?.code === "UNAUTHENTICATED",
    );
    if (!isAuthError) return;

    // La propia renovación no se reintenta: si falla, falló.
    if (operation.operationName === "RefreshToken") return;

    // Segundo fallo seguido: el refresh tampoco sirve, se cierra la sesión.
    if (operation.getContext().authRetried) {
      endSession(loginPath);
      return;
    }

    return from(refreshAccessToken()).pipe(
      mergeMap((renewed: boolean) => {
        if (!renewed) {
          endSession(loginPath);
          return forward(operation);
        }

        const token: string | undefined = getAccessToken();

        operation.setContext((prev: Record<string, unknown>) => ({
          ...prev,
          authRetried: true,
          headers: {
            ...((prev.headers as Record<string, string>) ?? {}),
            ...(token ? { authorization: `Bearer ${token}` } : {}),
          },
        }));

        return forward(operation);
      }),
    );
  });

  return new ApolloClient({
    cache: new InMemoryCache(),
    devtools: { enabled: process.env.NODE_ENV === "development" },
    link:
      typeof window === "undefined"
        ? ApolloLink.from([
            new SSRMultipartLink({ stripDefer: true }),
            authLink,
            httpLink,
          ])
        : ApolloLink.from([errorLink, authLink, httpLink]),
  });
};

interface Props {
  children: React.ReactNode;
  /** A dónde mandar cuando la sesión muere. Cambia entre store y console. */
  loginPath?: string;
}

const ApolloWrapper = ({ children, loginPath = "/auth/login" }: Props) => {
  return (
    <ApolloNextAppProvider makeClient={() => makeClient(loginPath)}>
      {children}
    </ApolloNextAppProvider>
  );
};

export default ApolloWrapper;
