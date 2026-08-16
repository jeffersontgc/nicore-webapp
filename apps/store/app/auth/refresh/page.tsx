"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { endSession, refreshAccessToken } from "@nicore/data";

/** Marca del último intento, para detectar que estamos rebotando. */
const ATTEMPT_KEY = "nicore:refresh";

/** Dos renovaciones seguidas en menos de esto solo pueden ser un bucle. */
const LOOP_WINDOW_MS = 8000;

/**
 * Renovación silenciosa. Aquí manda el proxy cuando el access token venció
 * pero la cookie del refresh sigue viva.
 *
 * No monta Apollo a propósito: `refreshAccessToken` usa `fetch` directo para no
 * pasar por el error link y entrar en bucle.
 *
 * El proxy ya evita el rebote —solo manda aquí si el token está vencido, no si
 * es ilegible—, pero esta pantalla lleva su propio tope: si vuelve a pisarse a
 * los pocos segundos, algo quedó mal y es mejor cerrar la sesión que renovar
 * para siempre contra un target que nunca acepta.
 */
const RefreshRunner = () => {
  const router = useRouter();
  const params = useSearchParams();

  React.useEffect((): void => {
    const target: string = params.get("next") ?? "/dashboard";
    const now: number = Date.now();
    const previous: number = Number(
      window.sessionStorage.getItem(ATTEMPT_KEY) ?? 0,
    );

    // Rebote: ya pasamos por aquí hace nada y volvimos. Renovar de nuevo daría
    // otro token que el target tampoco va a aceptar.
    if (previous && now - previous < LOOP_WINDOW_MS) {
      window.sessionStorage.removeItem(ATTEMPT_KEY);
      endSession("/auth/login?reason=session_expired");
      return;
    }

    window.sessionStorage.setItem(ATTEMPT_KEY, String(now));

    void refreshAccessToken().then((renewed: boolean): void => {
      if (!renewed) {
        window.sessionStorage.removeItem(ATTEMPT_KEY);
        endSession("/auth/login?reason=session_expired");
        return;
      }
      router.replace(target);
    });
  }, [params, router]);

  return (
    <p className="text-sm text-tenue" role="status">
      Renovando tu sesión…
    </p>
  );
};

const RefreshPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6 flex min-h-screen items-center justify-center">
      <React.Suspense fallback={null}>
        <RefreshRunner />
      </React.Suspense>
    </div>
  );
};

export default RefreshPage;
