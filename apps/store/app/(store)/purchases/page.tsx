import { Suspense } from "react";
import type { Metadata } from "next";

import PurchasesView from "@/components/purchases/purchases-view";

export const metadata: Metadata = { title: "Compras · Nicore" };

/**
 * La vista lee `?proveedor=` de la URL —de ahí entra el enlace de la ficha del
 * proveedor—, y `useSearchParams` obliga a envolverla en `Suspense`.
 */
const PurchasesPage = () => {
  return (
    <Suspense
      fallback={
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="h-24 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-72 animate-pulse rounded-tarjeta bg-superficie-2" />
          <span className="sr-only">Cargando compras…</span>
        </div>
      }
    >
      <PurchasesView />
    </Suspense>
  );
};

export default PurchasesPage;
