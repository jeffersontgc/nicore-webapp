import Section from "@/components/ui/section";
import type { PortfolioCounts, SubscriptionStatus } from "@/types/dashboard";

interface Props {
  portfolio: PortfolioCounts;
}

interface StatusRow {
  status: SubscriptionStatus;
  label: string;
  count: number;
  color: string;
}

/** Cartera por estado. Los cinco estados suman el total, sin excepción. */
const PortfolioBlock = ({ portfolio }: Props) => {
  const rows: StatusRow[] = [
    { status: "ACTIVE", label: "Al día", count: portfolio.active, color: "bg-exito" },
    { status: "TRIAL", label: "En prueba", count: portfolio.trial, color: "bg-info" },
    { status: "OVERDUE", label: "En mora", count: portfolio.overdue, color: "bg-aviso" },
    { status: "SUSPENDED", label: "Suspendidas", count: portfolio.suspended, color: "bg-error" },
    { status: "CANCELLED", label: "Canceladas", count: portfolio.cancelled, color: "bg-tenue" },
  ];

  const total: number = portfolio.total;

  return (
    <Section
      title="Cartera"
      description={`${total} ${total === 1 ? "tienda" : "tiendas"} en total`}
      href="/tiendas"
    >
      {total === 0 ? (
        <p className="py-4 text-center text-sm text-tenue">
          Todavía no hay tiendas dadas de alta.
        </p>
      ) : (
        <>
          {/* Una sola barra apilada: se lee la proporción de un vistazo */}
          <div className="mb-4 flex h-2 overflow-hidden rounded-full bg-superficie-2">
            {rows
              .filter((r) => r.count > 0)
              .map((r) => (
                <div
                  key={r.status}
                  className={r.color}
                  style={{ width: `${(r.count / total) * 100}%` }}
                  title={`${r.label}: ${r.count}`}
                />
              ))}
          </div>

          <ul className="space-y-2">
            {rows.map((r) => (
              <li
                key={r.status}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex items-center gap-2 text-tenue">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${r.color}`}
                  />
                  {r.label}
                </span>
                <span className="cifra font-semibold text-texto">{r.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
};

export default PortfolioBlock;
