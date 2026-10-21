"use client";

import React from "react";
import { TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Money from "@/components/ui/money";
import type { OverdueStoreRow } from "@/types/billing";

interface Props {
  store: OverdueStoreRow;
  saving: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

const MIN_REASON = 10;

/**
 * Confirmación de suspensión.
 *
 * Pide un motivo porque **el dueño lo va a leer**: es lo único que ve en su
 * pantalla de bloqueo, junto con el saldo. Un motivo vacío deja a un cliente
 * sin poder facturar y sin saber a quién llamar.
 *
 * Se confirma en un diálogo y no con un clic directo: suspender corta el
 * servicio de un negocio que está trabajando.
 */
const SuspendDialog = ({ store, saving, onCancel, onConfirm }: Props) => {
  // El padre lo monta con `key={store.storeUuid}`: al cambiar de tienda React
  // lo remonta y el motivo de la anterior no queda, sin efecto que lo limpie.
  const [reason, setReason] = React.useState<string>("");

  const tooShort: boolean = reason.trim().length < MIN_REASON;

  return (
    <Modal
      onClose={onCancel}
      badge={
        <TriangleAlert size={18} aria-hidden="true" className="text-error" />
      }
      title={`Suspender ${store.storeName}`}
      subtitle={
        <>
          Debe <Money amount={store.totalDue} /> desde hace {store.daysOverdue}{" "}
          {store.daysOverdue === 1 ? "día" : "días"}.
        </>
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onCancel}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            type="button"
            disabled={tooShort}
            loading={saving}
            loadingText="Suspendiendo…"
            onClick={() => onConfirm(reason.trim())}
          >
            Suspender
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {/* Enmarcado en rojo y no en texto tenue: es la consecuencia real de
            pulsar el botón, y en tenue se lee como una nota al pie. */}
        <p className="rounded-campo border border-error/25 bg-error/5 px-3 py-2.5 text-xs text-texto">
          Sus empleados dejan de entrar. El dueño solo verá el motivo y podrá
          descargar su histórico.
        </p>

        <div className="space-y-1.5">
          <label
            htmlFor="motivo-suspension"
            className="block text-xs font-semibold text-texto"
          >
            Motivo
          </label>
          <textarea
            id="motivo-suspension"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Dos meses sin pagar. Llamar al 8888-7777 para regularizar."
            className="w-full rounded-campo border border-borde bg-superficie px-3 py-2 text-sm text-texto placeholder:text-tenue/70 focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          />
          <p className="text-xs text-tenue">
            Lo lee el dueño en su pantalla de bloqueo. Escribí ahí el contacto
            para regularizar.
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default SuspendDialog;
