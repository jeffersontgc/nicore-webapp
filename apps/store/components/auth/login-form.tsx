"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "@nicore/data";
import { Clock, TriangleAlert } from "lucide-react";

import Button from "@/components/ui/button";
import TextField from "@/components/ui/text-field";

const LoginFormFields = () => {
  const params = useSearchParams();

  const emailRef = React.useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");
  const [isSending, setIsSending] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // El proxy manda aquí con ?reason=session_expired cuando el access venció y
  // el refresh tampoco servía.
  const hasExpired: boolean = params.get("reason") === "session_expired";

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setIsSending(true);

    try {
      await signIn({ email: email.trim(), password });

      // Navegación dura y no `router.push`: obliga al proxy a leer la cookie
      // recién escrita antes de servir el panel, y de paso deja el árbol de
      // React limpio.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa deliberada, ver arriba
      window.location.href = "/dashboard";
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "No se pudo iniciar sesión.",
      );
      setIsSending(false);
      // El foco vuelve al primer campo: si no, tras el fallo queda en el botón
      // y hay que tabular hacia atrás para corregir.
      emailRef.current?.focus();
    }
  };

  const canSubmit: boolean =
    email.trim().length > 0 && password.length > 0 && !isSending;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {hasExpired && !error ? (
        <p
          role="status"
          className="flex items-start gap-2.5 rounded-campo bg-violeta-suave px-4 py-3 text-sm text-violeta-texto"
        >
          <Clock size={17} aria-hidden="true" className="mt-px shrink-0" />
          Tu sesión venció por inactividad. Entrá de nuevo.
        </p>
      ) : null}

      {/* Rojo y triángulo: el color solo deja fuera a quien no lo distingue. */}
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
        ref={emailRef}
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

      <div className="space-y-2">
        <TextField
          label="Contraseña"
          name="password"
          isPassword
          autoComplete="current-password"
          required
          value={password}
          onChange={(e: React.ChangeEvent<HTMLInputElement>): void =>
            setPassword(e.target.value)
          }
        />
        {/* Debajo del campo y no en el pie: es donde se mira en el momento en
            que uno se da cuenta de que no la recuerda. */}
        <Link
          href="/auth/forgot-password"
          className="inline-block rounded-campo text-sm font-medium text-violeta-texto transition-colors hover:text-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </div>

      <Button
        type="submit"
        fullWidth
        disabled={!canSubmit}
        loading={isSending}
        loadingText="Entrando…"
      >
        Entrar
      </Button>
    </form>
  );
};

/**
 * Formulario de entrada a la tienda.
 *
 * `useSearchParams` obliga a un límite de Suspense para que la página siga
 * pudiendo prerenderizarse; sin él, Next la fuerza a dinámica entera.
 *
 * El respaldo no es `null` sino el hueco del formulario ya dibujado: sin él la
 * pantalla salta de alto en cuanto hidrata, que es justo lo que se ve al
 * abrirla en un teléfono lento.
 */
const LoginForm = () => {
  return (
    <React.Suspense fallback={<div className="h-[292px]" aria-hidden="true" />}>
      <LoginFormFields />
    </React.Suspense>
  );
};

export default LoginForm;
