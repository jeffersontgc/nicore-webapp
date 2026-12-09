"use client";

import React from "react";
import Link from "next/link";
import type {
  CourierOption,
  DeliveryDetail,
  DeliveryStatus,
} from "@nicore/data";
import {
  CalendarClock,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Wallet,
} from "lucide-react";

import CourierSelect from "@/components/deliveries/courier-select";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import StatusChip from "@/components/ui/status-chip";
import { useStoreToday } from "@/hooks/use-store-today";
import {
  ADVANCE_LABEL,
  DELIVERY_STATUS,
  DELIVERY_TYPE,
  formatDateTime,
  formatMinutes,
  formatQuantity,
  formatSchedule,
  lateState,
  mapLink,
  PAYMENT_STATUS,
  whatsappLink,
} from "@/lib/delivery-labels";

interface Props {
  detail: DeliveryDetail | null;
  couriers: CourierOption[];
  isOwner: boolean;
  onClose: () => void;
  onAdvance: (status: DeliveryStatus) => void;
  onAssign: (courierUuid: string) => void;
  onReschedule: () => void;
  onCollect: () => void;
  onEdit: () => void;
  isBusy: boolean;
  error: string | null;
}

/**
 * La ficha de una entrega.
 *
 * Contesta en este orden: **a dónde va y quién la lleva**, **qué falta hacer**,
 * **qué lleva dentro** y **qué le ha pasado**.
 *
 * **Los botones de paso salen del servidor**, no de una tabla en el navegador:
 * la lista `nextStatuses` viene con la ficha, y así la pantalla nunca ofrece un
 * botón que la mutación va a rechazar. Es la misma razón por la que el retiro
 * en tienda no enseña "marcar que salió".
 *
 * **El teléfono es un enlace y hay atajo de WhatsApp** porque es lo que se hace
 * de verdad antes de salir: avisar que va en camino. Y la dirección enlaza al
 * mapa, con coordenadas si las hay y con la búsqueda por texto si no.
 *
 * La línea de tiempo enseña **cuánto duró cada paso**. Es lo que dice dónde se
 * atasca el reparto: si siempre son cuatro horas entre "lista" y "salió", el
 * problema no está en la moto.
 */
const DeliveryDetailDialog = ({
  detail,
  couriers,
  isOwner,
  onClose,
  onAdvance,
  onAssign,
  onReschedule,
  onCollect,
  onEdit,
  isBusy,
  error,
}: Props) => {
  const { timeZone } = useStoreToday();
  if (!detail) {
    return (
      <Modal title="Entrega" onClose={onClose}>
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-16 animate-pulse rounded-tarjeta bg-superficie-2" />
          <div className="h-32 animate-pulse rounded-tarjeta bg-superficie-2" />
          <span className="sr-only">Cargando la entrega…</span>
        </div>
      </Modal>
    );
  }

  const { delivery, lines, timeline, nextStatuses, otherOpenForCustomer } =
    detail;
  const late = lateState(delivery.minutesLate, delivery.isOpen);
  const map = mapLink(delivery.latitude, delivery.longitude, delivery.address);
  const whatsapp = whatsappLink(delivery.recipientPhone);
  const needsCollect =
    delivery.paymentStatus === "COD" && delivery.status === "DELIVERED";

  return (
    <Modal
      title={delivery.deliveryNumber}
      subtitle={`${DELIVERY_TYPE[delivery.type].label}${
        delivery.branchName ? ` · sale de ${delivery.branchName}` : ""
      }`}
      badge={
        <StatusChip
          tone={DELIVERY_STATUS[delivery.status].tone}
          label={DELIVERY_STATUS[delivery.status].label}
        />
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Cerrar
          </Button>
          {delivery.isOpen ? (
            <Button variant="ghost" onClick={onEdit} disabled={isBusy}>
              Editar
            </Button>
          ) : null}
          {needsCollect ? (
            <Button onClick={onCollect} disabled={isBusy}>
              <Wallet size={16} aria-hidden="true" />
              Registrar el cobro
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm font-medium text-error"
          >
            {error}
          </p>
        ) : null}

        {/* ─── A dónde va ──────────────────────────────────────────────── */}

        <div className="space-y-2 rounded-campo border border-borde bg-superficie-2 p-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-texto">
                {delivery.recipientName ?? "Sin nombre de quien recibe"}
              </p>
              {delivery.customerUuid ? (
                <Link
                  href={`/customers/${delivery.customerUuid}`}
                  className="text-xs text-tenue underline decoration-dotted transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  {delivery.customerName ?? "Ver el cliente"}
                </Link>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <StatusChip
                tone={PAYMENT_STATUS[delivery.paymentStatus].tone}
                label={PAYMENT_STATUS[delivery.paymentStatus].label}
              />
              {late ? <StatusChip tone={late.tone} label={late.label} /> : null}
            </div>
          </div>

          {delivery.address ? (
            <p className="flex items-start gap-1.5 text-sm text-texto">
              <MapPin
                size={14}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-tenue"
              />
              <span className="min-w-0">
                {map ? (
                  <a
                    href={map}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-dotted transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                  >
                    {delivery.address}
                  </a>
                ) : (
                  delivery.address
                )}
                {delivery.city ? (
                  <span className="text-tenue"> · {delivery.city}</span>
                ) : null}
                {delivery.reference ? (
                  <span className="block text-xs text-tenue">
                    {delivery.reference}
                  </span>
                ) : null}
              </span>
            </p>
          ) : null}

          {delivery.recipientPhone ? (
            <p className="flex flex-wrap items-center gap-3 text-sm">
              <a
                href={`tel:${delivery.recipientPhone.replace(/\s/g, "")}`}
                className="cifra inline-flex items-center gap-1.5 text-texto transition-colors hover:text-violeta-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
              >
                <Phone size={13} aria-hidden="true" />
                {delivery.recipientPhone}
              </a>
              {whatsapp ? (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-exito transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                >
                  <MessageCircle size={13} aria-hidden="true" />
                  Avisar por WhatsApp
                </a>
              ) : null}
            </p>
          ) : null}

          {otherOpenForCustomer > 0 ? (
            // Juntar dos viajes al mismo sitio es el ahorro más grande que
            // tiene un reparto de barrio, y solo se aprovecha si alguien avisa.
            <p className="rounded-campo border border-violeta/30 bg-violeta-suave px-3 py-2 text-[13px] font-medium text-violeta-texto">
              Este cliente tiene {otherOpenForCustomer}{" "}
              {otherOpenForCustomer === 1 ? "entrega" : "entregas"} más sin
              cerrar. Puede que valga un solo viaje.
            </p>
          ) : null}
        </div>

        {/* ─── Cuándo y quién ──────────────────────────────────────────── */}

        <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-3">
          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Prometida
            </dt>
            <dd className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold text-texto">
              <CalendarClock
                size={14}
                aria-hidden="true"
                className="shrink-0 text-tenue"
              />
              {formatSchedule(delivery.scheduledAt, timeZone)}
            </dd>
            {delivery.isOpen ? (
              <dd>
                <button
                  type="button"
                  onClick={onReschedule}
                  disabled={isBusy}
                  className="text-xs font-medium text-violeta-texto underline decoration-dotted transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:opacity-50"
                >
                  Cambiar la fecha
                </button>
              </dd>
            ) : null}
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Quién la lleva
            </dt>
            {delivery.isOpen ? (
              <dd className="mt-0.5">
                <CourierSelect
                  couriers={couriers}
                  ariaLabel="Quién lleva la entrega"
                  value={delivery.courierUuid ?? ""}
                  onChange={onAssign}
                  disabled={isBusy}
                  className="h-11 text-sm"
                />
              </dd>
            ) : (
              <dd className="mt-0.5 truncate text-[15px] font-semibold text-texto">
                {delivery.courierName ?? "Nadie"}
              </dd>
            )}
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              {needsCollect || delivery.paymentStatus === "COD"
                ? "Hay que cobrar"
                : "La venta"}
            </dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-texto">
              {delivery.paymentStatus === "COD" ? (
                <span className="cifra">
                  <Money amount={delivery.amountToCollect} />
                </span>
              ) : delivery.saleTotal !== null ? (
                <span className="cifra">
                  <Money amount={delivery.saleTotal} />
                </span>
              ) : (
                "Sin venta"
              )}
            </dd>
            {delivery.saleNumber ? (
              <dd className="cifra truncate text-xs text-tenue">
                {delivery.saleNumber}
              </dd>
            ) : null}
          </div>
        </dl>

        {/* ─── Qué falta hacer ─────────────────────────────────────────── */}

        {nextStatuses.length > 0 ? (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
              Qué sigue
            </p>
            <div className="flex flex-wrap gap-2">
              {nextStatuses
                // Cancelar es del dueño: ofrecérselo a quien no puede darlo es
                // ofrecer un botón que va a devolver un error.
                .filter((status) => status !== "CANCELLED" || isOwner)
                .map((status) => (
                  <Button
                    key={status}
                    size="md"
                    variant={
                      status === "DELIVERED"
                        ? "primary"
                        : ["FAILED", "CANCELLED", "RETURNED"].includes(status)
                          ? "ghost"
                          : "secondary"
                    }
                    onClick={() => onAdvance(status)}
                    disabled={isBusy}
                  >
                    {ADVANCE_LABEL[status]}
                  </Button>
                ))}
            </div>
          </div>
        ) : null}

        {/* ─── Qué lleva ───────────────────────────────────────────────── */}

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            <Package size={13} aria-hidden="true" />
            Qué lleva
          </p>
          <ul className="divide-y divide-borde overflow-hidden rounded-campo border border-borde">
            {lines.map((line) => (
              <li
                key={line.variantUuid}
                className="flex items-center justify-between gap-3 bg-superficie px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-texto">
                    {line.productName}
                    {line.variantName ? (
                      <span className="text-tenue"> · {line.variantName}</span>
                    ) : null}
                  </p>
                  <p className="cifra truncate text-xs text-tenue">
                    {line.sku ?? ""}
                    {/* Cuando la venta pidió más de lo que va en este viaje, la
                        entrega es parcial y conviene que se vea sin abrir la
                        venta. */}
                    {line.soldQuantity !== null &&
                    line.soldQuantity > line.quantity
                      ? ` · de ${formatQuantity(line.soldQuantity)} vendidos`
                      : ""}
                  </p>
                </div>
                <b className="cifra shrink-0 font-semibold text-texto">
                  {formatQuantity(line.quantity)}
                  {line.unit ? (
                    <span className="ml-1 text-xs font-normal text-tenue">
                      {line.unit}
                    </span>
                  ) : null}
                </b>
              </li>
            ))}
          </ul>
        </div>

        {/* ─── Qué le ha pasado ────────────────────────────────────────── */}

        <div>
          <p className="mb-1.5 text-[11px] font-semibold tracking-[0.1em] text-tenue uppercase">
            Qué le ha pasado
          </p>
          <ol className="space-y-0">
            {timeline.map((event, index) => (
              <li
                key={`${event.createdAt}-${index}`}
                className="flex gap-3 border-l-2 border-borde pb-3 pl-3.5 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <StatusChip
                      tone={DELIVERY_STATUS[event.toStatus].tone}
                      label={DELIVERY_STATUS[event.toStatus].label}
                    />
                    <span className="cifra text-xs text-tenue">
                      {formatDateTime(event.createdAt)}
                    </span>
                    {event.minutesInPrevious !== null &&
                    event.minutesInPrevious > 0 ? (
                      <span className="text-xs text-tenue">
                        · {formatMinutes(event.minutesInPrevious)} después
                      </span>
                    ) : null}
                  </p>
                  {event.reason ? (
                    <p className="text-[13px] text-texto">{event.reason}</p>
                  ) : null}
                  {event.userName ? (
                    <p className="text-xs text-tenue">{event.userName}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </div>

        {delivery.minutesToDeliver !== null ? (
          <p className="rounded-campo border border-borde bg-superficie-2 px-3.5 py-2.5 text-[13px] text-tenue">
            Desde que se creó hasta que se entregó pasaron{" "}
            <b className="font-semibold text-texto">
              {formatMinutes(delivery.minutesToDeliver)}
            </b>
            .
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default DeliveryDetailDialog;
