import type { VatReturn, VatSalesLine } from "@nicore/data";

import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import StatCard from "@/components/ui/stat-card";
import StatGrid from "@/components/ui/stat-grid";
import Table, { type Column } from "@/components/ui/table";
import { formatMoney } from "@/lib/accounting-labels";
import { TAX_CLASSIFICATION_LABEL } from "@/lib/fiscal-labels";

interface Props {
  vat: VatReturn;
}

const LINE_COLUMNS: Column<VatSalesLine>[] = [
  {
    key: "classification",
    header: "Clasificación",
    render: (line) => TAX_CLASSIFICATION_LABEL[line.classification],
  },
  {
    key: "salesBase",
    header: "Ventas",
    align: "right",
    hideBelow: "sm",
    render: (line) => <Money amount={line.salesBase} />,
  },
  {
    key: "returnsBase",
    header: "Devoluciones",
    align: "right",
    hideBelow: "sm",
    render: (line) => <Money amount={line.returnsBase} />,
  },
  {
    key: "netBase",
    header: "Base neta",
    align: "right",
    render: (line) => <Money amount={line.netBase} />,
  },
  {
    key: "netVat",
    header: "IVA neto",
    align: "right",
    render: (line) => <Money amount={line.netVat} />,
  },
];

const getBalanceHint = (vat: VatReturn): string =>
  vat.vatPayable > 0
    ? "A pagar a la DGI"
    : vat.vatInFavor > 0
      ? "Saldo a favor"
      : "Sin saldo";

/** Liquidación de IVA: débito de ventas menos crédito neto de compras. */
const VatReturnSection = ({ vat }: Props) => {
  const balanceTone = vat.vatPayable > 0 ? "danger" : "success";

  return (
    <Section
      title="IVA del mes"
      description={`${vat.saleCount} ventas y ${vat.saleReturnCount} devoluciones de venta.`}
      flush
    >
      <StatGrid columns={3} className="m-4">
        <StatCard
          bare
          label="Débito fiscal"
          value={<Money amount={vat.debitVat} />}
          hint="IVA de ventas, menos devoluciones"
        />
        <StatCard
          bare
          label="Crédito fiscal neto"
          value={<Money amount={vat.netCreditVat} />}
          hint={`${formatMoney(vat.creditVat)} de compras y gastos, menos ${formatMoney(vat.purchaseReturnsVat)} de devoluciones`}
        />
        <StatCard
          bare
          label={vat.vatInFavor > 0 ? "Saldo a favor" : "Saldo a pagar"}
          value={<Money amount={vat.vatPayable > 0 ? vat.vatPayable : vat.vatInFavor} />}
          hint={getBalanceHint(vat)}
          tone={balanceTone}
        />
      </StatGrid>

      <Table
        columns={LINE_COLUMNS}
        rows={vat.lines}
        rowKey={(line) => line.classification}
        caption="Ventas del mes por clasificación fiscal"
        minWidth="28rem"
      />

      <div className="space-y-1 border-t border-borde px-4 py-3 text-xs text-tenue">
        <p>
          IVA de compras que quedó como costo y no es crédito:{" "}
          <Money amount={vat.nonCreditableVat} />.
        </p>
        <p>
          El saldo a favor de meses anteriores no está incluido: se digita en la
          casilla correspondiente de la declaración.
        </p>
      </div>
    </Section>
  );
};

export default VatReturnSection;
