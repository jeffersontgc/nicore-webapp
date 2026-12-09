"use client";

import type { DocumentLine } from "@nicore/data";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Table, { type Column } from "@/components/ui/table";
import { formatQuantity, signedQuantity } from "@/lib/inventory-labels";
import TruncatedText from "@/components/ui/truncated-text";

interface Props {
  title: string;
  subtitle?: string;
  /** `count` compara sistema contra contado; `transfer`, enviado contra recibido. */
  kind: "count" | "transfer";
  lines: DocumentLine[] | null;
  onClose: () => void;
}

/**
 * Las líneas de un ajuste o de un traslado.
 *
 * Un solo componente para los dos porque la tabla es la misma pregunta con otros
 * nombres: **qué se esperaba, qué hubo y cuánto se perdió por el camino**. Lo
 * único que cambia son los encabezados, así que duplicar el componente sería
 * duplicar el formato de las cifras y la lógica del signo.
 */
const DocumentLinesDialog = ({
  title,
  subtitle,
  kind,
  lines,
  onClose,
}: Props) => {
  const isCount = kind === "count";

  const columns: Column<DocumentLine>[] = [
    {
      key: "producto",
      header: "Producto",
      render: (line) => (
        <div className="min-w-0">
          <TruncatedText className="text-texto">{line.productName}</TruncatedText>
          <p className="cifra truncate text-xs text-tenue">{line.sku}</p>
        </div>
      ),
    },
    {
      key: "esperado",
      header: isCount ? "El sistema decía" : "Pedido",
      align: "right",
      render: (line) => (
        <span className="cifra whitespace-nowrap text-tenue">
          {formatQuantity(line.expected)} {line.unit}
        </span>
      ),
    },
    {
      key: "real",
      header: isCount ? "Contado" : "Enviado",
      align: "right",
      render: (line) => (
        <span className="cifra font-semibold whitespace-nowrap text-texto">
          {formatQuantity(line.actual)}
        </span>
      ),
    },
    ...(isCount
      ? []
      : [
          {
            key: "recibido",
            header: "Recibido",
            align: "right" as const,
            render: (line: DocumentLine) => (
              <span className="cifra font-semibold whitespace-nowrap text-texto">
                {formatQuantity(line.received)}
              </span>
            ),
          },
        ]),
    {
      key: "diferencia",
      header: "Diferencia",
      align: "right",
      render: (line) =>
        line.difference === 0 ? (
          <span className="text-xs font-medium text-exito-texto">Cuadró</span>
        ) : (
          <b
            className={`cifra font-semibold whitespace-nowrap ${
              line.difference < 0 ? "text-error-texto" : "text-exito-texto"
            }`}
          >
            {signedQuantity(line.difference)}
          </b>
        ),
    },
    ...(isCount
      ? [
          {
            key: "motivo",
            header: "Motivo",
            hideBelow: "md" as const,
            render: (line: DocumentLine) => (
              <TruncatedText className="text-tenue">{line.reason ?? "—"}</TruncatedText>
            ),
          },
        ]
      : []),
  ];

  return (
    <Modal
      title={title}
      subtitle={subtitle}
      size="lg"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {lines === null ? (
        <div className="space-y-2" role="status" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-11 animate-pulse rounded-campo bg-superficie-2"
            />
          ))}
          <span className="sr-only">Cargando las líneas…</span>
        </div>
      ) : (
        <div className="overflow-hidden rounded-campo border border-borde">
          <Table
            columns={columns}
            rows={lines}
            rowKey={(line) => line.variantUuid}
            caption="Líneas del documento con lo esperado, lo real y su diferencia"
            minWidth="40rem"
          />
        </div>
      )}
    </Modal>
  );
};

export default DocumentLinesDialog;
