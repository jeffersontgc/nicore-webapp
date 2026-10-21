"use client";

import React from "react";
import { useMutation } from "@apollo/client/react";
import { FileStack } from "lucide-react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Money from "@/components/ui/money";
import { formatDate } from "@/lib/store-labels";
import { GENERATE_CHARGES } from "@/utils/querys";
import type { GenerateChargesData } from "@/types/billing";

interface Props {
  onGenerated: () => void;
}

/**
 * Generación de los cargos del período.
 *
 * Va en dos pasos —ensayo y confirmación— a propósito: esto emite deuda a
 * nombre de clientes reales, y el ensayo deja verla antes de que exista. El
 * backend calcula lo mismo en ambos casos; con `dryRun` no escribe.
 *
 * Correrla dos veces no duplica nada: la base tiene un índice único por tienda
 * y período. Ver `pos-be/docs/plans-and-billing.md`.
 */
const GenerateChargesPanel = ({ onGenerated }: Props) => {
  const [preview, setPreview] =
    React.useState<GenerateChargesData["generatePlatformCharges"] | null>(null);

  const [generate, { loading, error, reset }] =
    useMutation<GenerateChargesData>(GENERATE_CHARGES);

  const run = async (dryRun: boolean): Promise<void> => {
    const result = await generate({ variables: { input: { dryRun } } }).catch(
      () => null,
    );
    const data = result?.data?.generatePlatformCharges;
    if (!data) return;

    if (dryRun) {
      setPreview(data);
      return;
    }

    setPreview(null);
    onGenerated();
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-start gap-3">
          <FileStack
            size={18}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-tenue"
          />
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-texto">
              Cargos del período
            </h2>
            <p className="text-xs text-tenue">
              Emite el cargo mensual a las tiendas que ya cumplieron su período
              y a las pruebas vencidas. Correrlo dos veces no duplica nada.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="secondary"
            type="button"
            loading={loading && !preview}
            loadingText="Calculando…"
            onClick={() => void run(true)}
          >
            Ver qué se emitiría
          </Button>

          {preview && preview.generated > 0 ? (
            <Button
              type="button"
              loading={loading}
              loadingText="Emitiendo…"
              onClick={() => void run(false)}
            >
              Emitir {preview.generated}
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="px-5 pb-4">
          <ErrorNote
            message={error.message}
            onRetry={() => {
              reset();
              setPreview(null);
            }}
          />
        </div>
      ) : null}

      {preview ? (
        <div className="border-t border-borde px-5 py-4">
          {preview.generated === 0 ? (
            <p className="text-sm text-tenue">
              No hay nada que emitir: ninguna tienda cumplió su período todavía.
            </p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                <span className="text-tenue">
                  Se emitirían{" "}
                  <span className="cifra font-semibold text-texto">
                    {preview.generated}
                  </span>{" "}
                  cargos por{" "}
                  <span className="font-semibold text-texto">
                    <Money amount={preview.totalAmount} />
                  </span>
                </span>

                {preview.trialsConverted > 0 ? (
                  <span className="text-info">
                    {preview.trialsConverted} prueba
                    {preview.trialsConverted === 1 ? "" : "s"} pasa
                    {preview.trialsConverted === 1 ? "" : "n"} a cobrar
                  </span>
                ) : null}

                {/* Sin precio no se emite: un cargo en cero es deuda que nadie
                    va a cobrar y que ensucia la lista de mora. */}
                {preview.skippedWithoutPrice > 0 ? (
                  <span className="text-aviso">
                    {preview.skippedWithoutPrice} sin precio pactado — se saltan
                  </span>
                ) : null}
              </div>

              <ul className="divide-y divide-borde">
                {preview.rows.map((row) => (
                  <li
                    key={row.storeUuid}
                    className="flex items-center justify-between gap-4 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-texto">
                        {row.storeName}
                      </span>
                      <span className="cifra text-xs text-tenue">
                        {formatDate(row.periodStart)} →{" "}
                        {formatDate(row.periodEnd)} · vence{" "}
                        {formatDate(row.dueDate)}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold text-texto">
                      <Money amount={row.amount} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
    </Card>
  );
};

export default GenerateChargesPanel;
