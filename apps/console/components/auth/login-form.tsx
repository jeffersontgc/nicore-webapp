"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInConsole } from "@nicore/data";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";

const LoginFormFields = () => {
  const router = useRouter();
  const params = useSearchParams();

  const [email, setEmail] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");
  const [showPassword, setShowPassword] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // El proxy manda aquí con ?reason=session_expired cuando no pudo renovar.
  const sessionExpired: boolean = params.get("reason") === "session_expired";

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await signInConsole({ email: email.trim(), password });
      // Navegación dura y no `router.push`: fuerza que el proxy vuelva a leer
      // la cookie recién escrita antes de servir el panel.
      window.location.assign("/dashboard");
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "No se pudo iniciar sesión.",
      );
      setIsSubmitting(false);
    }
  };

  const canSubmit: boolean =
    email.trim().length > 0 && password.length > 0 && !isSubmitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {sessionExpired && !error ? (
        <p
          role="status"
          className="rounded-campo bg-violeta-suave px-3.5 py-2.5 text-sm text-violeta-texto"
        >
          Tu sesión venció. Iniciá sesión de nuevo.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-campo border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm text-error"
        >
          <TriangleAlert
            size={16}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          {error}
        </p>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-xs font-semibold tracking-wide text-tenue uppercase"
        >
          Correo
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event: React.ChangeEvent<HTMLInputElement>): void =>
            setEmail(event.target.value)
          }
          className="w-full rounded-campo border border-borde bg-superficie px-3.5 py-2.5 text-sm text-texto outline-none transition-colors placeholder:text-tenue focus:border-violeta focus:ring-2 focus:ring-violeta/20"
          placeholder="admin@nicore.ni"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-xs font-semibold tracking-wide text-tenue uppercase"
        >
          Contraseña
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event: React.ChangeEvent<HTMLInputElement>): void =>
              setPassword(event.target.value)
            }
            className="w-full rounded-campo border border-borde bg-superficie py-2.5 pr-11 pl-3.5 text-sm text-texto outline-none transition-colors focus:border-violeta focus:ring-2 focus:ring-violeta/20"
          />
          <button
            type="button"
            onClick={(): void => setShowPassword((value: boolean): boolean => !value)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 flex items-center px-3.5 text-tenue transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
          >
            {showPassword ? (
              <EyeOff size={17} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Eye size={17} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-campo bg-violeta px-4 py-2.5 text-sm font-semibold text-sobre-violeta transition-colors hover:bg-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Entrando…" : "Entrar"}
      </button>

      <p className="text-center text-xs text-tenue">
        ¿Sos dueño o vendedor de una tienda? Entrá por la aplicación de tienda.
      </p>
    </form>
  );
};

/**
 * `useSearchParams` obliga a un límite de Suspense para que la página pueda
 * prerenderizarse; sin él, Next la fuerza a dinámica entera.
 */
const LoginForm = () => {
  return (
    <React.Suspense fallback={null}>
      <LoginFormFields />
    </React.Suspense>
  );
};

export default LoginForm;
