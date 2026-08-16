"use client";

import React from "react";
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
  const [sending, setSending] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // El proxy manda aquí con ?reason=session_expired cuando el access venció y
  // el refresh tampoco servía.
  const expired: boolean = params.get("reason") === "session_expired";

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError(null);
    setSending(true);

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
      setSending(false);
      // El foco vuelve al primer campo: si no, tras el fallo queda en el botón
      // y hay que tabular hacia atrás para corregir.
      emailRef.current?.focus();
    }
  };

  const canSubmit: boolean =
    email.trim().length > 0 && password.length > 0 && !sending;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {expired && !error ? (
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
          className="flex items-start gap-2.5 rounded-campo border border-error/30 bg-error/10 px-4 py-3 text-sm font-medium text-error"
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
        // No hay enlace de "olvidé mi contraseña" porque hoy no hay nada
        // detrás: el backend no tiene `forgotPassword` ni `resetPassword`, ni
        // el dueño puede cambiarle la clave a su vendedor (docs/routing.md).
        // Esto dice la verdad de lo que pasa hoy en vez de prometer un correo
        // que nadie manda.
        helper="¿No la recordás? Escribile a Nicore para que te la restablezcan."
      />

      <Button
        type="submit"
        fullWidth
        disabled={!canSubmit}
        loading={sending}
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
