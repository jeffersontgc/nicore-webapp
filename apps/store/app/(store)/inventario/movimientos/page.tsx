import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import LedgerView from "@/components/inventario/ledger-view";

export const metadata: Metadata = { title: "Movimientos · Nicore" };

const MovimientosPage = () => {
  return (
    <div className="space-y-4">
      <Link
        href="/inventario"
        className="inline-flex items-center gap-1 text-xs font-semibold text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Inventario
      </Link>

      <LedgerView />
    </div>
  );
};

export default MovimientosPage;
