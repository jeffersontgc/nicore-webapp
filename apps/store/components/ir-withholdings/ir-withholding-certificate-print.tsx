import type { IrWithholdingCertificate } from "@nicore/data";

import {
  CANCELLED_LABEL,
  formatMoney,
  formatRate,
} from "@/components/sale-document/sale-document-print.helpers";
import { formatDate } from "@/lib/fechas";

const CERTIFICATE_CURRENCY = "NIO";

const SOURCE_LABEL: Record<IrWithholdingCertificate["sourceType"], string> = {
  PURCHASE: "Factura de compra",
  EXPENSE: "Gasto",
};

interface CertificateRowProps {
  label: string;
  value: React.ReactNode;
  isStrong?: boolean;
}

const CertificateRow = ({ label, value, isStrong = false }: CertificateRowProps) => (
  <div
    className={`flex justify-between gap-4 border-b border-dashed py-1.5 ${isStrong ? "font-bold" : ""}`}
  >
    <dt>{label}</dt>
    <dd className="text-right">{value}</dd>
  </div>
);

interface IrWithholdingCertificatePrintProps {
  certificate: IrWithholdingCertificate;
}

/**
 * Constancia de retención en papel carta, con los seis datos mínimos del
 * art. 57: retenedor, retenido, concepto, base, monto y alícuota. Sin colores
 * de tema: el papel va en negro sobre blanco.
 */
const IrWithholdingCertificatePrint = ({
  certificate,
}: IrWithholdingCertificatePrintProps) => {
  const money = (value: number): string =>
    formatMoney(value, CERTIFICATE_CURRENCY);
  const { issuer } = certificate;
  const isVoided: boolean = certificate.status === "VOIDED";

  return (
    <div className="mx-auto max-w-[170mm] font-sans text-[13px] leading-snug">
      <header className="text-center">
        <h1 className="text-lg font-bold tracking-wide">
          CONSTANCIA DE RETENCIÓN EN LA FUENTE
        </h1>
        <p className="text-[15px] font-bold">No. {certificate.number}</p>
        <p>Fecha: {formatDate(certificate.withheldOn)}</p>
        {isVoided ? (
          <p className="mt-2 text-3xl font-bold">{CANCELLED_LABEL}</p>
        ) : null}
      </header>

      <section className="mt-5">
        <h2 className="font-bold uppercase">Retenedor</h2>
        <p>{issuer.legalName ?? issuer.tradeName}</p>
        {issuer.legalName ? <p>{issuer.tradeName}</p> : null}
        <p>RUC: {issuer.taxId}</p>
        {issuer.address ? <p>{issuer.address}</p> : null}
      </section>

      <section className="mt-4">
        <h2 className="font-bold uppercase">Sujeto retenido</h2>
        <p>{certificate.partyName}</p>
        <p>RUC o cédula: {certificate.partyTaxId}</p>
      </section>

      <dl className="mt-5 border-t border-dashed">
        <CertificateRow
          label="Concepto"
          value={`${certificate.code} · ${certificate.concept}`}
        />
        <CertificateRow
          label="Base de la retención (sin IVA)"
          value={money(certificate.baseAmount)}
        />
        <CertificateRow label="Alícuota" value={formatRate(certificate.rate)} />
        <CertificateRow
          label="Monto retenido"
          value={money(certificate.amount)}
          isStrong
        />
      </dl>

      <p className="mt-4">
        {SOURCE_LABEL[certificate.sourceType]}: {certificate.documentNumber}
        {certificate.supplierDocumentNumber
          ? ` · documento del proveedor ${certificate.supplierDocumentNumber}`
          : ""}
      </p>
      {certificate.replacesNumber ? (
        <p>Reemplaza la constancia {certificate.replacesNumber}.</p>
      ) : null}
      {isVoided ? (
        <p>
          Anulada
          {certificate.voidedOn ? ` el ${formatDate(certificate.voidedOn)}` : ""}
          {certificate.voidReason ? `: ${certificate.voidReason}` : "."}
        </p>
      ) : null}

      <div className="mt-16 grid grid-cols-2 gap-10 text-center">
        <p className="border-t pt-1">Firma del retenedor</p>
        <p className="border-t pt-1">Recibí conforme</p>
      </div>
    </div>
  );
};

export default IrWithholdingCertificatePrint;
