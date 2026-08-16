import { ArrowUpRight, HandCoins, Receipt, Wallet } from "lucide-react";

import Money from "@/components/ui/money";

interface StatProps {
  label: string;
  value: React.ReactNode;
  hint: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const Stat = ({ label, value, hint, icon: Icon }: StatProps) => (
  <div className="rounded-tarjeta border border-borde bg-superficie p-4">
    <div className="flex items-start justify-between gap-2">
      <span className="text-xs font-semibold tracking-[0.06em] text-tenue uppercase">
        {label}
      </span>
      <Icon size={16} className="shrink-0 text-tenue" aria-hidden="true" />
    </div>
    <p className="mt-2 text-2xl font-bold tracking-tight text-texto">{value}</p>
    <p className="mt-0.5 text-xs text-tenue">{hint}</p>
  </div>
);

const SALES = [
  { id: "0412", client: "Mostrador", total: 1250.0, time: "14:32" },
  { id: "0411", client: "Doña Marta", total: 380.5, time: "14:18" },
  { id: "0410", client: "Ferretería El Sol", total: 6420.0, time: "13:55" },
  { id: "0409", client: "Mostrador", total: 95.0, time: "13:40" },
  { id: "0408", client: "Chepita López", total: 1875.25, time: "13:12" },
];

/**
 * Contenido de relleno para comparar las tres propuestas.
 *
 * Es el mismo en las tres a propósito: lo que se está eligiendo es el armazón
 * de navegación, y si cada una enseñara una pantalla distinta la comparación
 * mediría otra cosa.
 */
const DemoContent = () => {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-texto">Inicio</h1>
          <p className="text-sm text-tenue">Jueves 16 de agosto · Sucursal Centro</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-exito/10 px-3 py-1 text-xs font-semibold text-exito">
          <span className="h-1.5 w-1.5 rounded-full bg-exito" aria-hidden="true" />
          Caja abierta
        </span>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Vendido hoy"
          value={<Money amount={18420.75} compact />}
          hint="32 ventas"
          icon={Receipt}
        />
        <Stat
          label="En caja"
          value={<Money amount={9310.5} compact />}
          hint="Desde las 8:00"
          icon={Wallet}
        />
        <Stat
          label="Fiado por cobrar"
          value={<Money amount={24180.0} compact />}
          hint="7 clientes vencidos"
          icon={HandCoins}
        />
      </div>

      <section className="rounded-tarjeta border border-borde bg-superficie">
        <header className="flex items-center justify-between border-b border-borde px-4 py-3">
          <h2 className="text-sm font-semibold text-texto">Últimas ventas</h2>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-violeta-texto">
            Ver todas
            <ArrowUpRight size={13} aria-hidden="true" />
          </span>
        </header>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-borde text-left">
              <th className="px-4 py-2 text-xs font-semibold text-tenue">N.º</th>
              <th className="px-4 py-2 text-xs font-semibold text-tenue">Cliente</th>
              <th className="px-4 py-2 text-xs font-semibold text-tenue">Hora</th>
              <th className="px-4 py-2 text-right text-xs font-semibold text-tenue">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {SALES.map((sale) => (
              <tr key={sale.id} className="border-b border-borde last:border-0">
                <td className="cifra px-4 py-2.5 text-tenue">{sale.id}</td>
                <td className="px-4 py-2.5 font-medium text-texto">
                  {sale.client}
                </td>
                <td className="cifra px-4 py-2.5 text-tenue">{sale.time}</td>
                <td className="px-4 py-2.5 text-right font-semibold text-texto">
                  <Money amount={sale.total} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default DemoContent;
