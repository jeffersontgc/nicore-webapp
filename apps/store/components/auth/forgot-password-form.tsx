"use client";

import React from "react";
import Link from "next/link";
import { forgotPassword } from "@nicore/data";
import { ArrowLeft, MailCheck, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import TextField from "@/components/ui/text-field";

/**
 * Solicitud del enlace de restablecimiento.
 *
 * **Al enviar, la pantalla cambia entera en vez de mostrar un aviso.** Es
 * deliberado: dejar el formulario a la vista con un mensajito arriba invita a
 * volver a pulsar "Enviar" creyendo que no salió, y cada pulsación quema el
 * enlace anterior —el backend invalida los vivos al emitir uno nuevo—, así que
 * quien insiste se queda con el enlace del último correo y probando los
 * anteriores. Sustituir la pantalla cierra esa puerta.
 *
 * El mensaje **no dice si el correo existe**, y no es un descuido de redacción:
 * el backend responde igual en los dos casos para que este formulario no se
 * pueda usar como comprobador de direcciones. Contarlo aquí lo delataría igual.
 */
const ForgotPasswordForm = () => {
  const [email, setEmail] = React.useState<string>("");
  const [isSending, setIsSending] = React.useState<boolean>(false);
  const [isSent, setIsSent] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSending(true);

    try {
      await forgotPassword(email.trim());
      setIsSent(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudo enviar el correo.",
      );
      setIsSending(false);
    }
  };

  if (isSent) {
    return (
      <div className="space-y-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-violeta-suave text-violeta-texto">
          <MailCheck size={22} aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            Revisá tu correo
          </h1>
          <p
            role="status"
            className="text-[15px] leading-relaxed text-tenue text-pretty"
          >
            Si <strong className="font-semibold text-texto">{email.trim()}</strong>{" "}
            tiene una cuenta, ya salió un correo con el enlace para elegir
            contraseña nueva. Vence en una hora.
          </p>
        </div>

        <p className="rounded-campo border border-borde bg-superficie-2 px-4 py-3 text-sm leading-relaxed text-tenue">
          Si no aparece, revisá el correo no deseado.
        </p>

        <Button href="/auth/login" variant="secondary" fullWidth>
          Volver a entrar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="text-[26px] leading-tight font-[660] tracking-[-0.028em] text-texto">
          Recuperar contraseña
        </h1>
        <p className="text-[15px] leading-relaxed text-tenue text-pretty">
          Escribí tu correo y te mandamos un enlace para elegir una nueva.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error-suave px-4 py-3 text-sm font-medium text-error-texto"
          >
            <TriangleAlert
              size={17}
              aria-hidden="true"
              className="mt-px shrink-0"
            />
            {error}
          </p>
        ) : null}

        <TextField
          label="Correo"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          autoFocus
          placeholder="vos@tutienda.ni"
          value={email}
          onChange={(e: React.ChangeEvent<HTMLInputElement>): void =>
            setEmail(e.target.value)
          }
        />

        <Button
          type="submit"
          fullWidth
          disabled={!email.trim() || isSending}
          loading={isSending}
          loadingText="Enviando…"
        >
          Enviar enlace
        </Button>
      </form>

      <Link
        href="/auth/login"
        className="inline-flex items-center gap-1.5 rounded-campo text-sm font-medium text-violeta-texto transition-colors hover:text-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Volver a entrar
      </Link>
    </div>
  );
};

export default ForgotPasswordForm;
