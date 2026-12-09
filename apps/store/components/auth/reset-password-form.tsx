"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { isPasswordResetTokenValid, resetPassword } from "@nicore/data";
import { CheckCircle2, Link2Off, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import TextField from "@/components/ui/text-field";

/** Lo mismo que exige el backend en `ResetPasswordInput`. */
const MIN_PASSWORD = 8;

type Status = "checking" | "invalid" | "form" | "done";

const ResetPasswordFields = () => {
  const params = useSearchParams();
  const token: string = params.get("token") ?? "";

  /** `null` mientras no se sabe; el enlace sin token no llega a preguntarse. */
  const [isTokenValid, setIsTokenValid] = React.useState<boolean | null>(null);
  const [isDone, setIsDone] = React.useState<boolean>(false);
  const [password, setPassword] = React.useState<string>("");
  const [repeat, setRepeat] = React.useState<string>("");
  const [isSending, setIsSending] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  /**
   * El estado se calcula, no se guarda.
   *
   * Tenerlo en un `useState` obligaba a un efecto que lo pusiera en "inválido"
   * cuando faltaba el token, y eso es estado derivado escrito a mano: un render
   * de más y una copia que se puede desincronizar. Que no venga token se sabe
   * en el mismo render.
   */
  const status: Status = isDone
    ? "done"
    : !token
      ? "invalid"
      : isTokenValid === null
        ? "checking"
        : isTokenValid
          ? "form"
          : "invalid";

  /**
   * El enlace se comprueba al abrir la pantalla, no al enviar.
   *
   * Sin esto, alguien elegiría una contraseña, la escribiría dos veces y solo
   * entonces se enteraría de que el enlace ya había vencido. Se comprueba
   * primero para poder ofrecerle pedir otro sin haberle hecho perder el rato.
   */
  React.useEffect((): (() => void) => {
    let isCurrent = true;

    if (token) {
      isPasswordResetTokenValid(token)
        .then((isValid: boolean): void => {
          if (isCurrent) setIsTokenValid(isValid);
        })
        .catch((): void => {
          // Un fallo de red no es un enlace malo, pero no se puede distinguir
          // desde aquí. Se trata como inválido: el camino de salida —pedir
          // otro— sirve para los dos casos.
          if (isCurrent) setIsTokenValid(false);
        });
    }

    return (): void => {
      isCurrent = false;
    };
  }, [token]);

  const isTooShort: boolean = password.length > 0 && password.length < MIN_PASSWORD;
  const hasMismatch: boolean = repeat.length > 0 && password !== repeat;
  const canSubmit: boolean =
    password.length >= MIN_PASSWORD && password === repeat && !isSending;

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSending(true);

    try {
      await resetPassword(token, password);
      setIsDone(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudo cambiar la contraseña.",
      );
      setIsSending(false);
    }
  };

  if (status === "checking") {
    return (
      <div className="space-y-3" role="status" aria-live="polite">
        <div className="h-7 w-2/3 animate-pulse rounded-campo bg-superficie-2" />
        <div className="h-5 w-full animate-pulse rounded-campo bg-superficie-2" />
        <span className="sr-only">Comprobando el enlace…</span>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="space-y-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-error-suave text-error-texto">
          <Link2Off size={22} aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            Este enlace ya no sirve
          </h1>
          <p className="text-[15px] leading-relaxed text-tenue text-pretty">
            Los enlaces vencen a la hora y solo se pueden usar una vez. Pedí uno
            nuevo y volvé a intentarlo.
          </p>
        </div>

        <div className="space-y-3">
          <Button href="/auth/forgot-password" fullWidth>
            Pedir un enlace nuevo
          </Button>
          <Button href="/auth/login" variant="secondary" fullWidth>
            Volver a entrar
          </Button>
        </div>
      </div>
    );
  }

  if (status === "done") {
    return (
      <div className="space-y-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-exito-suave text-exito-texto">
          <CheckCircle2 size={22} aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            Contraseña cambiada
          </h1>
          <p
            role="status"
            className="text-[15px] leading-relaxed text-tenue text-pretty"
          >
            Ya podés entrar con la nueva. Por seguridad cerramos las sesiones que
            tenías abiertas en otros dispositivos.
          </p>
        </div>

        <Button href="/auth/login" fullWidth>
          Entrar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[26px] leading-tight font-[660] tracking-[-0.028em] text-texto">
          Elegí tu contraseña nueva
        </h1>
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
          label="Contraseña nueva"
          name="password"
          isPassword
          autoComplete="new-password"
          required
          autoFocus
          value={password}
          onChange={(e: React.ChangeEvent<HTMLInputElement>): void =>
            setPassword(e.target.value)
          }
          // El mínimo se dice como requisito del campo, no como consejo.
          error={isTooShort ? `Mínimo ${MIN_PASSWORD} caracteres` : undefined}
          helper={
            isTooShort ? undefined : `Mínimo ${MIN_PASSWORD} caracteres`
          }
        />

        <TextField
          label="Repetila"
          name="password-repeat"
          isPassword
          autoComplete="new-password"
          required
          value={repeat}
          onChange={(e: React.ChangeEvent<HTMLInputElement>): void =>
            setRepeat(e.target.value)
          }
          error={hasMismatch ? "Las dos contraseñas no coinciden" : undefined}
        />

        <Button
          type="submit"
          fullWidth
          disabled={!canSubmit}
          loading={isSending}
          loadingText="Guardando…"
        >
          Cambiar contraseña
        </Button>
      </form>
    </div>
  );
};

/**
 * `useSearchParams` obliga a un límite de Suspense para que la página siga
 * pudiendo prerenderizarse; sin él, Next la fuerza a dinámica entera.
 */
const ResetPasswordForm = () => {
  return (
    <React.Suspense
      fallback={<div className="h-[320px]" aria-hidden="true" />}
    >
      <ResetPasswordFields />
    </React.Suspense>
  );
};

export default ResetPasswordForm;
