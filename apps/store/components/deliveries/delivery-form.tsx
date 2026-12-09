"use client";

import React from "react";
import {
  fetchCustomers,
  type CourierOption,
  type DeliveryAddressValues,
  type DeliveryPaymentStatus,
  type DeliveryRow,
  type DeliveryType,
  type InventoryStockRow,
  type PosCustomer,
  type ShellBranch,
} from "@nicore/data";
import { Trash2, TriangleAlert } from "lucide-react";

import CourierSelect from "@/components/deliveries/courier-select";
import VariantPicker from "@/components/inventory/variant-picker";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Textarea from "@/components/ui/textarea";
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import {
  DELIVERY_TYPE,
  formatQuantity,
  inputToIso,
  isoToInput,
  nowForInput,
  toNumber,
} from "@/lib/delivery-labels";
import TruncatedText from "@/components/ui/truncated-text";

export interface DeliveryFormValues {
  branchUuid: string;
  type: DeliveryType;
  paymentStatus: DeliveryPaymentStatus;
  scheduledAt: string;
  courierUuid: string;
  customerUuid: string;
  address?: DeliveryAddressValues;
  lines: Array<{ variantUuid: string; quantity: number }>;
  notes: string;
}

interface Props {
  storeUuid: string;
  branches: ShellBranch[];
  couriers: CourierOption[];
  /** Con fila se corrige; sin ella se da de alta. */
  delivery: DeliveryRow | null;
  onClose: () => void;
  onSave: (values: DeliveryFormValues) => void;
  isBusy: boolean;
  error: string | null;
}

interface Line {
  variantUuid: string;
  label: string;
  sku: string;
  stock: number;
  quantity: string;
}

const LABEL = "mb-1.5 block text-xs font-semibold text-texto";

interface FormSectionProps {
  title?: string;
  children: React.ReactNode;
}

/** Bloque del formulario: filete tenue y, si lleva título, su eyebrow. */
const FormSection = ({ title, children }: FormSectionProps) => (
  <section className="space-y-3 border-t border-borde-2 pt-4">
    {title ? (
      <h3 className="text-[11px] font-bold tracking-[0.1em] text-tenue uppercase">
        {title}
      </h3>
    ) : null}
    {children}
  </section>
);

const PAYMENT_OPTIONS = [
  { value: "PAID", label: "Ya está pagada" },
  { value: "COD", label: "Contra entrega" },
  { value: "UNPAID", label: "Sin pagar" },
];

/**
 * El alta y la edición de una entrega.
 *
 * **Empieza por el tipo** y el formulario cambia con la respuesta: un retiro en
 * tienda no tiene dirección, y pedirla sería pedir un dato que no existe. Es la
 * misma decisión que en el alta de proveedores y de clientes, y por la misma
 * razón: la primera pregunta reordena todas las demás.
 *
 * **La fecha prometida se pide de entrada**, no en un apartado avanzado. Sin
 * ella la entrega no aparece en "lo de hoy" ni en "lo atrasado", que son las
 * dos únicas listas donde alguien la va a mirar; una entrega sin fecha se
 * olvida.
 *
 * **Contra entrega lleva su aviso.** Es plata que sale a la calle, y quien lo
 * marca tiene que saber que después hay que registrar el cobro.
 *
 * Al editar no se tocan los artículos: cambiar lo que va dentro de un despacho
 * ya numerado es otra entrega, no una corrección de esta.
 */
const DeliveryForm = ({
  storeUuid,
  branches,
  couriers,
  delivery,
  onClose,
  onSave,
  isBusy,
  error,
}: Props) => {
  const isEditing = delivery !== null;

  const [branchUuid, setBranchUuid] = React.useState<string>(
    branches[0]?.uuid ?? "",
  );
  const [type, setType] = React.useState<DeliveryType>(
    delivery?.type ?? "LOCAL_DELIVERY",
  );
  const [paymentStatus, setPaymentStatus] =
    React.useState<DeliveryPaymentStatus>(delivery?.paymentStatus ?? "UNPAID");
  const [scheduledAt, setScheduledAt] = React.useState<string>(
    delivery ? isoToInput(delivery.scheduledAt) : nowForInput(),
  );
  const [courierUuid, setCourierUuid] = React.useState<string>(
    delivery?.courierUuid ?? "",
  );
  const [notes, setNotes] = React.useState<string>("");

  const [recipientName, setRecipientName] = React.useState<string>(
    delivery?.recipientName ?? "",
  );
  const [recipientPhone, setRecipientPhone] = React.useState<string>(
    delivery?.recipientPhone ?? "",
  );
  const [address, setAddress] = React.useState<string>(delivery?.address ?? "");
  const [city, setCity] = React.useState<string>(delivery?.city ?? "");
  const [reference, setReference] = React.useState<string>(
    delivery?.reference ?? "",
  );

  const [customerUuid, setCustomerUuid] = React.useState<string>(
    delivery?.customerUuid ?? "",
  );
  const [customers, setCustomers] = React.useState<PosCustomer[]>([]);
  const [lines, setLines] = React.useState<Line[]>([]);

  React.useEffect((): (() => void) => {
    let active = true;
    fetchCustomers(storeUuid)
      .then((list) => {
        if (active) setCustomers(list);
      })
      .catch(() => undefined);
    return (): void => {
      active = false;
    };
  }, [storeUuid]);

  const needsAddress = type !== "PICKUP";
  const total = lines.reduce((sum, line) => sum + toNumber(line.quantity), 0);
  const canSave =
    branchUuid.length > 0 &&
    (isEditing || lines.length > 0) &&
    (!needsAddress || (recipientName.trim() && address.trim()));

  const addLine = (row: InventoryStockRow): void => {
    setLines((current) => [
      ...current,
      {
        variantUuid: row.variantUuid,
        label: `${row.productName}${row.variantName ? ` · ${row.variantName}` : ""}`,
        sku: row.sku,
        stock: row.quantity,
        quantity: "1",
      },
    ]);
  };

  /**
   * Cuando el cliente elegido tiene teléfono y el campo está vacío, se copia.
   *
   * Es el dato que más se usa del reparto y el que más se olvida escribir; si
   * ya está en la ficha del cliente, volver a pedirlo es hacer trabajo dos
   * veces.
   */
  const pickCustomer = (uuid: string): void => {
    setCustomerUuid(uuid);
    const customer = customers.find((c) => c.uuid === uuid);
    if (!customer) return;
    if (!recipientName.trim()) {
      setRecipientName(
        customer.businessName?.trim() ||
          [customer.firstname, customer.lastname].filter(Boolean).join(" "),
      );
    }
    if (!recipientPhone.trim() && customer.phone) {
      setRecipientPhone(customer.phone);
    }
  };

  return (
    <Modal
      title={isEditing ? `Editar ${delivery.deliveryNumber}` : "Nueva entrega"}
      subtitle={
        isEditing
          ? "Los artículos no se cambian: eso sería otra entrega."
          : "A dónde va, qué lleva y para cuándo."
      }
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Volver
          </Button>
          <Button
            onClick={() =>
              onSave({
                branchUuid,
                type,
                paymentStatus,
                scheduledAt: scheduledAt ? inputToIso(scheduledAt) : "",
                courierUuid,
                customerUuid,
                ...(needsAddress && {
                  address: {
                    recipientName: recipientName.trim(),
                    recipientPhone: recipientPhone.trim() || undefined,
                    address: address.trim(),
                    city: city.trim() || undefined,
                    reference: reference.trim() || undefined,
                  },
                }),
                lines: lines.map((line) => ({
                  variantUuid: line.variantUuid,
                  quantity: toNumber(line.quantity),
                })),
                notes: notes.trim(),
              })
            }
            disabled={!canSave}
            loading={isBusy}
            loadingText="Guardando…"
          >
            {isEditing ? "Guardar" : "Crear la entrega"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/30 bg-error-suave px-3.5 py-2.5 text-sm font-medium text-error-texto"
          >
            {error}
          </p>
        ) : null}

        <div className="grid items-start gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className={LABEL}>Cómo llega</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                ["LOCAL_DELIVERY", "PICKUP", "THIRD_PARTY"] as DeliveryType[]
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={type === option}
                  onClick={() => setType(option)}
                  className={`h-12 rounded-campo border px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                    type === option
                      ? "border-violeta bg-violeta-suave text-violeta-texto"
                      : "border-borde bg-superficie text-texto-2 hover:border-borde-3 hover:bg-superficie-2"
                  }`}
                >
                  {DELIVERY_TYPE[option].short}
                </button>
              ))}
            </div>
            {type === "PICKUP" ? (
              <p className="mt-1.5 text-xs text-tenue">
                El cliente viene a buscarlo, así que no hace falta dirección.
              </p>
            ) : null}
          </fieldset>

          <div className="space-y-3">
            {branches.length > 1 && !isEditing ? (
              <Select
                label="Sale de"
                value={branchUuid}
                onChange={setBranchUuid}
                hasEmptyOption={false}
                options={branches.map((branch) => ({
                  value: branch.uuid,
                  label: branch.name,
                }))}
              />
            ) : null}

            <TextField
              label="Para cuándo"
              id="ent-scheduled"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              helper={
                scheduledAt
                  ? "De aquí sale la lista de lo de hoy y lo atrasado."
                  : "Sin fecha no aparece en lo de hoy ni en lo atrasado."
              }
            />
          </div>
        </div>

        {needsAddress ? (
          <>
            <FormSection title="Quién recibe">
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Select
                  label="Cliente"
                  value={customerUuid}
                  onChange={pickCustomer}
                  disabled={isEditing}
                  placeholder="Sin cliente registrado"
                  options={customers.map((customer) => ({
                    value: customer.uuid,
                    label:
                      customer.businessName?.trim() ||
                      [customer.firstname, customer.lastname]
                        .filter(Boolean)
                        .join(" "),
                  }))}
                />
                <TextField
                  label="Quién recibe"
                  id="ent-recipient"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  autoComplete="off"
                  placeholder="Doña Chepa"
                />
                <div className="sm:col-span-2">
                  <TextField
                    label="Teléfono"
                    id="ent-phone"
                    type="tel"
                    inputMode="tel"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    autoComplete="off"
                    placeholder="8888-0000"
                    helper="Casi ninguna dirección de barrio se encuentra sin llamar."
                  />
                </div>
              </div>
            </FormSection>

            <FormSection title="Dónde">
              <TextField
                label="Ciudad o barrio"
                id="ent-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                autoComplete="off"
                placeholder="Managua"
              />
              <Textarea
                label="Dirección"
                id="ent-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                placeholder="Del parque 2 cuadras al sur"
              />
              <TextField
                label="Cómo se encuentra"
                id="ent-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                autoComplete="off"
                placeholder="Portón verde, frente a la pulpería"
                helper="Es lo que de verdad usa quien va conduciendo."
              />
            </FormSection>
          </>
        ) : null}

        {!isEditing ? (
          <FormSection title="Qué lleva">
            <VariantPicker
              storeUuid={storeUuid}
              branchUuid={branchUuid}
              chosen={lines.map((line) => line.variantUuid)}
              onPick={addLine}
              label="Buscá el producto"
              placeholder="Por nombre o código…"
            />

            {lines.length === 0 ? (
              <p className="text-xs text-tenue">
                Todavía no hay nada. Una entrega vacía no se puede preparar ni
                recibir.
              </p>
            ) : (
              <ul className="divide-y divide-borde overflow-hidden rounded-campo border border-borde bg-superficie">
                {lines.map((line, index) => (
                  <li
                    key={line.variantUuid}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <TruncatedText className="text-sm font-medium text-texto">
                        {line.label}
                      </TruncatedText>
                      <p className="cifra truncate text-xs text-tenue">
                        {line.sku} · hay {formatQuantity(line.stock)}
                      </p>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={line.quantity}
                      aria-label={`Cantidad de ${line.label}`}
                      onChange={(e) =>
                        setLines((current) =>
                          current.map((item, i) =>
                            i === index
                              ? { ...item, quantity: e.target.value }
                              : item,
                          ),
                        )
                      }
                      className="cifra h-11 w-20 rounded-campo border border-borde bg-superficie px-2 text-right text-base text-texto transition-colors hover:border-borde-3 focus:border-violeta focus:ring-3 focus:ring-violeta-suave focus:outline-hidden"
                    />
                    <Button
                      variant="dangerGhost"
                      iconOnly
                      aria-label={`Quitar ${line.label}`}
                      onClick={() =>
                        setLines((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {lines.length > 0 ? (
              <p className="text-xs text-tenue">
                {lines.length} {lines.length === 1 ? "artículo" : "artículos"} ·{" "}
                {formatQuantity(total)} en total
              </p>
            ) : null}
          </FormSection>
        ) : null}

        <FormSection title="Cobro y reparto">
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Select
              label="Cómo se cobra"
              value={paymentStatus}
              onChange={(next) =>
                setPaymentStatus(next as DeliveryPaymentStatus)
              }
              hasEmptyOption={false}
              options={PAYMENT_OPTIONS}
            />
            <CourierSelect
              label="Quién la lleva"
              couriers={couriers}
              value={courierUuid}
              onChange={setCourierUuid}
              placeholder="Se asigna después"
            />
          </div>

          {paymentStatus === "COD" ? (
            <p className="flex items-start gap-2 rounded-campo border border-aviso/30 bg-aviso-suave px-3.5 py-2.5 text-[13px] text-aviso-texto">
              <TriangleAlert
                size={16}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>
                Sale mercadería y vuelve plata. Cuando el repartidor regrese hay
                que registrar el cobro desde la ficha de la entrega; hasta
                entonces cuenta como dinero en la calle.
              </span>
            </p>
          ) : null}
        </FormSection>

        <FormSection>
          <Textarea
            label="Notas"
            id="ent-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Llamar antes de llegar. No tocar el timbre."
            helper="Se pueden buscar: es donde queda la seña del sitio."
          />
        </FormSection>
      </div>
    </Modal>
  );
};

export default DeliveryForm;
