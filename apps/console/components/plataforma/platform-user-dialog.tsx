"use client";

import React from "react";
import { useMutation } from "@apollo/client/react";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import TextField from "@/components/ui/text-field";
import { CREATE_PLATFORM_USER } from "@/utils/querys";
import type { CreatePlatformUserInput } from "@/types/platform";

interface Props {
  onClose: () => void;
  onDone: () => void;
}

/**
 * Contraseña mínima del personal de plataforma.
 *
 * Son doce y no ocho como la de un dueño de tienda: esta cuenta abre la
 * administración de todos los negocios a la vez.
 */
const MIN_PASSWORD = 12;

const PlatformUserDialog = ({ onClose, onDone }: Props) => {
  const [firstname, setFirstname] = React.useState<string>("");
  const [lastname, setLastname] = React.useState<string>("");
  const [email, setEmail] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");
  const [phone, setPhone] = React.useState<string>("");

  const [createUser, { loading, error }] = useMutation(CREATE_PLATFORM_USER);

  const invalid: boolean =
    !firstname.trim() ||
    !lastname.trim() ||
    !email.trim() ||
    password.length < MIN_PASSWORD;

  const handleSubmit = async (): Promise<void> => {
    const input: CreatePlatformUserInput = {
      firstname: firstname.trim(),
      lastname: lastname.trim(),
      email: email.trim(),
      password,
      phone: phone.trim() || undefined,
    };

    const result = await createUser({ variables: { input } }).catch(() => null);
    if (result?.data) onDone();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="usuario-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo/40 p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="w-full max-w-md rounded-modal border border-borde bg-superficie shadow-lg">
        <header className="border-b border-borde px-5 py-4">
          <h2
            id="usuario-titulo"
            className="text-sm font-semibold tracking-tight text-texto"
          >
            Nuevo usuario de plataforma
          </h2>
          <p className="text-xs text-tenue">
            Entra al console y administra todas las tiendas.
          </p>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={firstname}
            onChange={(e) => setFirstname(e.target.value)}
          />
          <TextField
            label="Apellido"
            value={lastname}
            onChange={(e) => setLastname(e.target.value)}
          />
          <div className="sm:col-span-2">
            <TextField
              label="Correo"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={
                password && password.length < MIN_PASSWORD
                  ? `Mínimo ${MIN_PASSWORD} caracteres`
                  : undefined
              }
              helper={`Mínimo ${MIN_PASSWORD} caracteres: esta cuenta abre la administración de todas las tiendas.`}
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              label="Teléfono"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              helper="Opcional"
            />
          </div>

          {error ? (
            <div className="sm:col-span-2">
              <ErrorNote message={error.message} />
            </div>
          ) : null}
        </div>

        <footer className="flex justify-end gap-3 border-t border-borde px-5 py-4">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={invalid}
            loading={loading}
            loadingText="Creando…"
            onClick={() => void handleSubmit()}
          >
            Crear usuario
          </Button>
        </footer>
      </div>
    </div>
  );
};

export default PlatformUserDialog;
