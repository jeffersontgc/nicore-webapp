"use client";

import React from "react";
import {
  saveStaff,
  type ShellBranch,
  type StaffPosition,
  type StaffProfile,
  type StaffRow,
} from "@nicore/data";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import TextField from "@/components/ui/text-field";
import { useStoreToday } from "@/hooks/use-store-today";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar.";

interface Props {
  storeUuid: string;
  /** La fila del directorio, cuando se edita desde el listado. */
  person: StaffRow | null;
  /** La ficha completa, cuando se edita desde el detalle: trae dirección y demás. */
  profile?: StaffProfile | null;
  positions: StaffPosition[];
  branches: ShellBranch[];
  onClose: () => void;
  onSaved: (message: string | null) => void;
}

/** "Ana María Pérez López" → nombre "Ana María", apellido "Pérez López". */
const splitName = (full: string): { first: string; last: string } => {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 1) return { first: full.trim(), last: "" };
  const half = Math.ceil(parts.length / 2);
  return {
    first: parts.slice(0, half).join(" "),
    last: parts.slice(half).join(" "),
  };
};

/**
 * Alta y edición de una persona.
 *
 * **Solo pide lo que hace falta para que exista.** Nombre, apellido y en qué
 * sucursal trabaja; el resto —cédula, contacto de emergencia, dirección— se
 * completa después desde su ficha. Un formulario de catorce campos obligatorios
 * termina en catorce campos rellenados con un punto.
 *
 * **La fecha de ingreso viene puesta en hoy** porque casi siempre se registra a
 * alguien el día que entra, y cambiarla es un gesto contra tenerla que buscar
 * siempre.
 *
 * **Registrar a una persona no le da acceso al sistema.** Son dos cosas
 * distintas: el expediente es de la tienda, la cuenta es de quien la usa. Se
 * dice acá para que nadie espere que el vendedor nuevo ya pueda entrar a vender.
 */
const StaffForm = ({
  storeUuid,
  person,
  profile,
  positions,
  branches,
  onClose,
  onSaved,
}: Props) => {
  const { today } = useStoreToday();
  const split = person ? splitName(person.fullName) : { first: "", last: "" };

  const [firstname, setFirstname] = React.useState<string>(split.first);
  const [lastname, setLastname] = React.useState<string>(split.last);
  const [employeeCode, setEmployeeCode] = React.useState<string>(
    person?.employeeCode ?? "",
  );
  const [identityDocument, setIdentityDocument] = React.useState<string>(
    profile?.identityDocument ?? "",
  );
  const [phone, setPhone] = React.useState<string>(person?.phone ?? "");
  const [email, setEmail] = React.useState<string>(person?.email ?? "");
  const [birthDate, setBirthDate] = React.useState<string>(
    profile?.birthDate ?? "",
  );
  const [hireDate, setHireDate] = React.useState<string>(
    person?.hireDate ?? today(),
  );
  const [address, setAddress] = React.useState<string>(profile?.address ?? "");
  const [emergencyName, setEmergencyName] = React.useState<string>(
    profile?.emergencyContactName ?? "",
  );
  const [emergencyPhone, setEmergencyPhone] = React.useState<string>(
    profile?.emergencyContactPhone ?? "",
  );
  const [positionUuid, setPositionUuid] = React.useState<string>("");
  const [branchUuids, setBranchUuids] = React.useState<string[]>(
    person === null && branches.length === 1 ? [branches[0].uuid] : [],
  );

  const [error, setError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const canSave = firstname.trim().length >= 2 && lastname.trim().length >= 2;

  const save = (): void => {
    setIsBusy(true);
    setError(null);
    void saveStaff({
      storeUuid,
      ...(person && { uuid: person.uuid }),
      firstname: firstname.trim(),
      lastname: lastname.trim(),
      ...(employeeCode.trim() && { employeeCode: employeeCode.trim() }),
      ...(identityDocument.trim() && {
        identityDocument: identityDocument.trim(),
      }),
      ...(phone.trim() && { phone: phone.trim() }),
      ...(email.trim() && { email: email.trim() }),
      ...(birthDate && { birthDate }),
      ...(hireDate && { hireDate }),
      ...(address.trim() && { address: address.trim() }),
      ...(emergencyName.trim() && {
        emergencyContactName: emergencyName.trim(),
      }),
      ...(emergencyPhone.trim() && {
        emergencyContactPhone: emergencyPhone.trim(),
      }),
      ...(positionUuid && { positionUuid }),
      ...(branchUuids.length > 0 && { branchUuids }),
    })
      .then((result) => onSaved(result.message))
      .catch((failure: unknown) => setError(errorText(failure)))
      .finally(() => setIsBusy(false));
  };

  return (
    <Modal
      title={person ? `Editar a ${person.fullName}` : "Nueva persona"}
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
            loadingText="Guardando…"
          >
            Guardar
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={firstname}
            onChange={(e) => setFirstname(e.target.value)}
            autoComplete="given-name"
            placeholder="Ana María"
          />
          <TextField
            label="Apellido"
            value={lastname}
            onChange={(e) => setLastname(e.target.value)}
            autoComplete="family-name"
            placeholder="Pérez López"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Código"
            value={employeeCode}
            onChange={(e) => setEmployeeCode(e.target.value)}
            placeholder="EMP-004"
            helper="Opcional. El número que ya usás en tus planillas."
          />
          <TextField
            label="Cédula"
            value={identityDocument}
            onChange={(e) => setIdentityDocument(e.target.value)}
            placeholder="001-010190-1000A"
            helper="Opcional, pero hace falta para cualquier constancia."
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Teléfono"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="8888 8888"
          />
          <TextField
            label="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="ana@ejemplo.com"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="staff-hire"
              className="block text-sm font-semibold text-texto"
            >
              Cuándo entró
            </label>
            <input
              id="staff-hire"
              type="date"
              value={hireDate}
              onChange={(e) => setHireDate(e.target.value)}
              className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
            <p className="text-xs text-tenue">
              De acá sale la antigüedad y el cálculo de las prestaciones.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="staff-birth"
              className="block text-sm font-semibold text-texto"
            >
              Fecha de nacimiento
            </label>
            <input
              id="staff-birth"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="cifra h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="staff-position"
            className="block text-sm font-semibold text-texto"
          >
            Qué cargo
          </label>
          <select
            id="staff-position"
            value={positionUuid}
            onChange={(e) => setPositionUuid(e.target.value)}
            className="h-12 w-full rounded-campo border border-borde bg-superficie px-3 text-base text-texto focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
          >
            <option value="">
              {person?.positionName
                ? `Dejar ${person.positionName}`
                : "Sin cargo asignado"}
            </option>
            {positions
              .filter((position) => position.isActive)
              .map((position) => (
                <option key={position.uuid} value={position.uuid}>
                  {position.name}
                  {position.departmentName ? ` · ${position.departmentName}` : ""}
                </option>
              ))}
          </select>
          {person ? (
            <p className="text-xs text-tenue">
              Cambiar el cargo cierra el anterior y guarda la fecha: el
              historial queda.
            </p>
          ) : null}
        </div>

        {branches.length > 0 ? (
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-texto">
              En qué sucursales trabaja
            </span>
            <div
              role="group"
              aria-label="Sucursales"
              className="flex flex-wrap gap-1.5"
            >
              {branches.map((branch) => {
                const isOn = branchUuids.includes(branch.uuid);
                return (
                  <button
                    key={branch.uuid}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() =>
                      setBranchUuids((current) =>
                        isOn
                          ? current.filter((uuid) => uuid !== branch.uuid)
                          : [...current, branch.uuid],
                      )
                    }
                    className={`h-11 rounded-campo border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      isOn
                        ? "border-violeta bg-violeta-suave text-violeta-texto"
                        : "border-borde bg-superficie text-texto hover:border-violeta"
                    }`}
                  >
                    {branch.name}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-tenue">
              {person
                ? "Si no marcás ninguna, se quedan las que ya tenía."
                : "De esto depende dónde puede fichar su entrada."}
            </p>
          </div>
        ) : null}

        <details className="rounded-campo border border-borde px-3 py-2.5">
          <summary className="cursor-pointer text-sm font-semibold text-texto">
            Dirección y contacto de emergencia
          </summary>
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="staff-address"
                className="block text-sm font-semibold text-texto"
              >
                Dónde vive
              </label>
              <textarea
                id="staff-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                placeholder="Barrio, calle, señas"
                className="w-full rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue focus:border-violeta focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="A quién avisar"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="María López"
              />
              <TextField
                label="Su teléfono"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                type="tel"
                inputMode="tel"
                placeholder="8888 8888"
              />
            </div>
          </div>
        </details>

        {!person ? (
          <p className="rounded-campo bg-superficie-2 px-3 py-2.5 text-xs text-tenue">
            Esto crea el expediente, no una cuenta para entrar al sistema. El
            acceso se da aparte, desde configuración: son dos cosas distintas y
            no todo el que trabaja acá necesita vender.
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default StaffForm;
