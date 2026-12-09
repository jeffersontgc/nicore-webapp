"use client";

import React from "react";
import {
  createSaleReturn,
  findReturnableSale,
  type PaymentMethod,
  type ReturnableSale,
} from "@nicore/data";
import { AlertTriangle, Search, Undo2 } from "lucide-react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import Textarea from "@/components/ui/textarea";
import TextField from "@/components/ui/text-field";
import {
  formatDate,
  formatMoney,
  formatQuantity,
  splitRefund,
} from "@/lib/return-labels";
import TruncatedText from "@/components/ui/truncated-text";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo registrar la devolución.";

interface Props {
  storeUuid: string;
  methods: PaymentMethod[];
  onClose: () => void;
  onDone: (message: string | null) => void;
}

/**
 * Devolver mercadería de una venta ya cobrada.
 *
 * ## El recorrido es el del mostrador
 *
 * El cliente llega con el ticket. Se teclea el número, aparece lo que compró, se
 * marca lo que trae, se escribe por qué y se confirma. Tres pasos y no un
 * formulario: **buscar, elegir, confirmar**, en ese orden, porque hasta que no se
 * sabe qué venta es no hay nada que preguntar.
 *
 * ## Lo que la pantalla dice antes de confirmar
 *
 * **A dónde va la plata.** Si la venta era al fiado y el cliente sigue debiendo,
 * la devolución le baja la deuda; solo lo que sobre sale en dinero. Se calcula
 * acá con la misma regla del servidor y se anuncia, porque prometerle efectivo a
 * quien sigue debiendo y desdecirse al confirmar es la peor forma de enterarse.
 *
 * **Cuánto queda de cada línea.** Un cliente que ya devolvió dos de los cinco
 * tubos solo puede devolver tres, y el campo lo topa ahí en vez de dejar que el
 * servidor lo rechace al final.
 *
 * **Que el importe es lo que pagó, no el precio de hoy.** Con un descuento de
 * por medio no son la misma cifra, y la que vale es la primera.
 */
const ReturnForm = ({ storeUuid, methods, onClose, onDone }: Props) => {
  const [search, setSearch] = React.useState<string>("");
  const [sale, setSale] = React.useState<ReturnableSale | null>(null);
  const [notFound, setNotFound] = React.useState<boolean>(false);
  const [isSearching, setIsSearching] = React.useState<boolean>(false);

  /** `saleItemUuid` → cuánto se devuelve. */
  const [picked, setPicked] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState<string>("");
  const [methodUuid, setMethodUuid] = React.useState<string>("");
  const [reference, setReference] = React.useState<string>("");

  const [error, setError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const find = (): void => {
    if (search.trim().length === 0) return;
    setIsSearching(true);
    setError(null);
    setNotFound(false);

    void findReturnableSale({ storeUuid, saleNumber: search.trim() })
      .then((found) => {
        setSale(found);
        setNotFound(found === null);
        setPicked({});
        setReason("");
      })
      .catch((failure: unknown) => setError(errorText(failure)))
      .finally(() => setIsSearching(false));
  };

  // ─── Lo que se está devolviendo ───────────────────────────────────────────

  const lines = (sale?.lines ?? []).map((line) => {
    const typed = picked[line.saleItemUuid] ?? "";
    const asked = parseFloat(typed.replace(",", ".")) || 0;
    // Se topa en lo que queda: es el mismo tope que aplica el servidor, y
    // aplicarlo acá evita que el error llegue al confirmar.
    const quantity = Math.max(0, Math.min(asked, line.returnable));
    return { line, typed, quantity, amount: quantity * line.refundPerUnit };
  });

  const chosen = lines.filter((row) => row.quantity > 0);
  const amount = Math.round(
    chosen.reduce((sum, row) => sum + row.amount, 0) * 100,
  ) / 100;

  const split = splitRefund(amount, sale?.owed ?? 0);
  const needsMethod = split.inMoney > 0.005;

  const canSave =
    sale !== null &&
    sale.blockedReason === null &&
    chosen.length > 0 &&
    reason.trim().length >= 4 &&
    (!needsMethod || methodUuid !== "");

  const save = (): void => {
    if (!sale) return;
    setIsBusy(true);
    setError(null);

    void createSaleReturn({
      storeUuid,
      saleUuid: sale.saleUuid,
      lines: chosen.map((row) => ({
        saleItemUuid: row.line.saleItemUuid,
        quantity: row.quantity,
      })),
      reason: reason.trim(),
      ...(needsMethod && { refundMethodUuid: methodUuid }),
      ...(reference.trim() && { reference: reference.trim() }),
    })
      .then((result) => onDone(result.message))
      .catch((failure: unknown) => setError(errorText(failure)))
      .finally(() => setIsBusy(false));
  };

  return (
    <Modal
      title="Devolver mercadería"
      subtitle={
        sale
          ? `${sale.saleNumber} · ${sale.soldAt ? formatDate(sale.soldAt) : "sin fecha"}`
          : "Buscá la venta por el número del ticket"
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={save}
            disabled={isBusy || !canSave}
            loading={isBusy}
            loadingText="Registrando…"
          >
            <Undo2 size={16} aria-hidden="true" />
            {amount > 0 ? `Devolver C$ ${formatMoney(amount)}` : "Devolver"}
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <div className="space-y-4">
        {/* ─── 1. La venta ─────────────────────────────────────────────── */}

        <div className="space-y-1.5">
          <label
            htmlFor="ret-search"
            className="block text-sm font-semibold text-texto"
          >
            Número del ticket
          </label>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue"
              />
              <input
                id="ret-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    find();
                  }
                }}
                autoComplete="off"
                autoFocus
                placeholder="V-000123, o solo 123"
                className="cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie pr-3 pl-11 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
              />
            </div>
            <Button
              variant="secondary"
              onClick={find}
              disabled={isSearching || search.trim().length === 0}
              loading={isSearching}
              loadingText="Buscando…"
            >
              Buscar
            </Button>
          </div>
          <p className="text-xs text-tenue">
            El número suelto sirve: nadie teclea los ceros del ticket.
          </p>
        </div>

        {notFound ? (
          <p
            role="status"
            className="rounded-campo bg-aviso-suave px-3 py-2.5 text-sm text-texto"
          >
            No hay ninguna venta con ese número. Revisá el ticket: puede ser de
            otra sucursal.
          </p>
        ) : null}

        {sale?.blockedReason ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-campo bg-error-suave px-3 py-2.5 text-sm text-texto"
          >
            <AlertTriangle
              size={16}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-error-texto"
            />
            {sale.blockedReason}
          </p>
        ) : null}

        {/* ─── 2. Qué trae ─────────────────────────────────────────────── */}

        {sale && !sale.blockedReason ? (
          <>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-campo bg-superficie-2 px-3 py-2.5 text-sm sm:grid-cols-4">
              {[
                {
                  label: "Cliente",
                  value: sale.customerName ?? "De paso",
                },
                { label: "Atendió", value: sale.sellerName ?? "—" },
                {
                  label: "Total",
                  value: <Money amount={sale.total} />,
                },
                {
                  label: sale.owed > 0 ? "Todavía debe" : "Devuelto antes",
                  value:
                    sale.owed > 0 ? (
                      <b className="font-semibold text-aviso-texto">
                        <Money amount={sale.owed} />
                      </b>
                    ) : (
                      <Money amount={sale.returnedTotal} />
                    ),
                },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.04em] text-tenue uppercase">
                    {item.label}
                  </dt>
                  <TruncatedText className="text-texto">{item.value}</TruncatedText>
                </div>
              ))}
            </dl>

            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-texto">
                Qué trae el cliente
              </span>

              <ul className="divide-y divide-borde rounded-campo border border-borde">
                {lines.map((row) => {
                  const gone = row.line.returnable <= 0;
                  return (
                    <li
                      key={row.line.saleItemUuid}
                      className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${
                        gone ? "opacity-55" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <TruncatedText className="text-sm font-medium text-texto">
                          {row.line.productName}
                        </TruncatedText>
                        <p className="cifra truncate text-xs text-tenue">
                          {formatQuantity(row.line.soldQuantity)} vendidas ·
                          C$ {formatMoney(row.line.refundPerUnit)} cada una
                          {row.line.alreadyReturned > 0
                            ? ` · ${formatQuantity(row.line.alreadyReturned)} devueltas antes`
                            : ""}
                        </p>
                      </div>

                      {gone ? (
                        <span className="text-xs text-tenue">
                          nada que devolver
                        </span>
                      ) : (
                        <span className="flex shrink-0 items-center gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.typed}
                            aria-label={`Cuántas de ${row.line.productName}`}
                            onChange={(e) =>
                              setPicked((current) => ({
                                ...current,
                                [row.line.saleItemUuid]: e.target.value,
                              }))
                            }
                            placeholder="0"
                            className="cifra h-[38px] max-sm:h-11 pointer-coarse:h-11 w-20 rounded-campo border border-borde bg-superficie px-2.5 text-right text-[13px] max-sm:text-base pointer-coarse:text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPicked((current) => ({
                                ...current,
                                [row.line.saleItemUuid]: String(
                                  row.line.returnable,
                                ),
                              }))
                            }
                            className="h-11 rounded-campo border border-borde px-2.5 text-xs font-semibold whitespace-nowrap text-tenue transition-colors hover:border-violeta hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                          >
                            las {formatQuantity(row.line.returnable)}
                          </button>
                          <b className="cifra w-24 text-right text-sm font-semibold text-texto">
                            {row.quantity > 0 ? (
                              <Money amount={row.amount} />
                            ) : (
                              <span className="text-tenue">—</span>
                            )}
                          </b>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-tenue">
                El importe es lo que el cliente pagó por unidad, con su descuento
                ya aplicado — no el precio de hoy.
              </p>
            </div>

            {/* ─── 3. A dónde va la plata ────────────────────────────────── */}

            {amount > 0 ? (
              <div className="space-y-2 rounded-campo border border-violeta/40 bg-violeta-suave/40 px-3 py-2.5">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-texto">
                    Se devuelven
                  </span>
                  <b className="cifra text-base font-bold text-texto">
                    <Money amount={amount} />
                  </b>
                </p>

                {split.againstDebt > 0 ? (
                  <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-tenue">
                    <span>Bajan la deuda del cliente</span>
                    <b className="cifra font-semibold text-exito-texto">
                      <Money amount={split.againstDebt} />
                    </b>
                  </p>
                ) : null}

                {split.inMoney > 0 ? (
                  <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-tenue">
                    <span>Se le entregan</span>
                    <b className="cifra font-semibold text-aviso-texto">
                      <Money amount={split.inMoney} />
                    </b>
                  </p>
                ) : null}

                {split.againstDebt > 0 && split.inMoney === 0 ? (
                  <p className="text-xs text-tenue">
                    No sale plata de la caja: la venta era al fiado y el cliente
                    sigue debiendo, así que la devolución le baja la deuda.
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* ─── 4. Con qué se le devuelve ─────────────────────────────── */}

            {needsMethod ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ret-method"
                    className="block text-sm font-semibold text-texto"
                  >
                    Con qué se le devuelve
                  </label>
                  <select
                    id="ret-method"
                    value={methodUuid}
                    onChange={(e) => setMethodUuid(e.target.value)}
                    className="h-[38px] max-sm:h-11 pointer-coarse:h-11 w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] max-sm:text-base pointer-coarse:text-base text-texto focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
                  >
                    <option value="">Elegí uno</option>
                    {methods.map((method) => (
                      <option key={method.uuid} value={method.uuid}>
                        {method.name}
                      </option>
                    ))}
                  </select>
                  {methods.find((m) => m.uuid === methodUuid)?.type ===
                  "CASH" ? (
                    <p className="text-xs text-aviso-texto">
                      Sale de la gaveta: se registra el retiro para que el arqueo
                      cuadre, y no puede pasar de lo que hay dentro.
                    </p>
                  ) : (
                    <p className="text-xs text-tenue">
                      Si no es efectivo, el conteo del turno no cambia.
                    </p>
                  )}
                </div>

                <TextField
                  label="Referencia"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Nota de crédito 442"
                  helper="Opcional. El número del comprobante o de la transferencia."
                />
              </div>
            ) : null}

            {/* ─── 5. Por qué ────────────────────────────────────────────── */}

            <div className="space-y-1.5">
              <Textarea
                label="Por qué vuelve"
                id="ret-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="Se equivocó de medida; trae el tubo sin usar"
              />
              <p className="text-xs text-tenue">
                Al menos cuatro caracteres. Sin motivo, es mercadería que
                reaparece y plata que sale sin que nadie pueda explicarlo en tres
                meses.
              </p>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
};

export default ReturnForm;
