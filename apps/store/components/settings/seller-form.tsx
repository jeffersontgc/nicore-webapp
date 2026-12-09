"use client";

import React from "react";
import { createSeller, fetchBranches, type Branch } from "@nicore/data";
import { Info } from "lucide-react";

import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";

interface Props {
  storeUuid: string;
  onClose: () => void;
  onDone: (message: string) => void;
}

const MIN_PASSWORD = 8;

/**
 * Alta de un vendedor.
 *
 * Crea **dos cosas de una vez** y conviene decirlo en la pantalla: la cuenta con
 * la que entra y su ficha de empleado. Van juntas porque quien cobra en el
 * mostrador necesita las dos —la cuenta para entrar y la ficha para que su venta
 * tenga a quién atribuirse— y separarlas dejaba vendedores sin expediente, que
 * es lo que rompía las comisiones.
 *
 * La contraseña la pone el dueño y la entrega a mano. No hay invitación por
 * correo: en una ferretería de barrio el vendedor no tiene correo propio, y
 * atarlo a uno hacía imposible el alta.
 */
const SellerForm = ({ storeUuid, onClose, onDone }: Props) => {
  const [firstname, setFirstname] = React.useState<string>("");
  const [lastname, setLastname] = React.useState<string>("");
  const [email, setEmail] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");
  const [phone, setPhone] = React.useState<string>("");
  const [identityDocument, setIdentityDocument] = React.useState<string>("");
  const [employeeCode, setEmployeeCode] = React.useState<string>("");
  const [branchUuid, setBranchUuid] = React.useState<string>("");

  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchBranches()
      .then((data) => {
        if (!alive) return;
        const activas = data.filter((branch) => branch.status === "ACTIVE");
        setBranches(activas);
        // Con una sola sucursal no hay nada que elegir: se elige sola.
        if (activas.length === 1) setBranchUuid(activas[0].uuid);
      })
      .catch(() => {
        // El alta funciona sin sucursal —queda asignado a la tienda—, así que un
        // fallo acá no debe cerrar el formulario.
      });
    return () => {
      alive = false;
    };
  }, []);

  const listo =
    firstname.trim().length >= 2 &&
    lastname.trim().length >= 2 &&
    email.trim().includes("@") &&
    password.length >= MIN_PASSWORD;

  const submit = async (): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      const result = await createSeller({
        storeUuid,
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() || undefined,
        identityDocument: identityDocument.trim() || undefined,
        employeeCode: employeeCode.trim() || undefined,
        storeBranchUuid: branchUuid || undefined,
      });
      onDone(
        result.message ??
          `${firstname.trim()} ${lastname.trim()} ya puede entrar y cobrar.`,
      );
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "No se pudo dar el alta.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      title="Nuevo vendedor"
      subtitle="Entra a la aplicación y cobra en el punto de venta."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={() => void submit()}
            loading={isBusy}
            loadingText="Dando de alta…"
            disabled={!listo}
          >
            Dar de alta
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Se crean dos cosas: la{" "}
            <b className="font-semibold text-texto">cuenta</b> con la que entra y
            su <b className="font-semibold text-texto">ficha de empleado</b>. La
            ficha es la que permite atribuirle ventas y calcularle comisiones.
          </span>
        </p>

        {error ? (
          <p
            role="alert"
            className="rounded-campo border border-error/40 bg-error-suave px-3.5 py-2.5 text-sm text-texto"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={firstname}
            onChange={(e) => setFirstname(e.target.value)}
            autoFocus
          />
          <TextField
            label="Apellido"
            value={lastname}
            onChange={(e) => setLastname(e.target.value)}
          />
          <TextField
            label="Correo"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            helper="Con esto entra. No hace falta que sea un correo que use."
          />
          <TextField
            label="Contraseña"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            helper={`Al menos ${MIN_PASSWORD} caracteres. Se la entregás vos.`}
          />
          <TextField
            label="Teléfono"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="cifra"
          />
          <TextField
            label="Cédula"
            value={identityDocument}
            onChange={(e) => setIdentityDocument(e.target.value)}
            className="cifra"
          />
          <TextField
            label="Código de empleado"
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value)}
            helper="Si el negocio los usa."
          />
          {branches.length > 1 ? (
            <Select
              label="Sucursal"
              placeholder="Toda la tienda"
              value={branchUuid}
              onChange={setBranchUuid}
              options={branches.map((branch) => ({
                value: branch.uuid,
                label: branch.name,
              }))}
            />
          ) : null}
        </div>
      </div>
    </Modal>
  );
};

export default SellerForm;
