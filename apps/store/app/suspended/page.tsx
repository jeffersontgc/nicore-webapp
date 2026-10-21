import type { Metadata } from "next";

import SuspensionView from "@/components/suspension/suspension-view";

export const metadata: Metadata = {
  title: "Tienda suspendida · Nicore",
  robots: { index: false, follow: false },
};

/**
 * Pantalla de tienda suspendida.
 *
 * Vive fuera del grupo `(store)` porque no lleva el shell de la aplicación: no
 * hay navegación que ofrecer cuando no se puede entrar a ningún módulo. Y fuera
 * de `(auth)` porque aquí sí hay sesión, solo que restringida.
 *
 * Tampoco monta `ApolloWrapper`: su única consulta va con `fetch` directo. Ver
 * `fetchMySuspension` en `@nicore/data`.
 */
const SuspendidaPage = () => {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] [@media(max-height:560px)]:py-6 sm:px-10">
      <div className="w-full max-w-[30rem] motion-safe:animate-[auth-in_280ms_ease-out]">
        <SuspensionView />
      </div>
    </main>
  );
};

export default SuspendidaPage;
