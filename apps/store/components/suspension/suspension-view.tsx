"use client";

import React from "react";
import {
  endSession,
  fetchMySuspension,
  refreshAccessToken,
  type SuspensionDetail,
} from "@nicore/data";
import {
  CalendarClock,
  CircleCheck,
  Lock,
  LogOut,
  RefreshCw,
  TriangleAlert,
  Users,
} from "lucide-react";

import Button from "@/components/ui/button";
import Logo from "@/components/layout/logo";
import Money from "@/components/ui/money";

type Status = "checking" | "suspended" | "released" | "error";

/** Días transcurridos desde una fecha, sin decimales. */
const daysSince = (iso: string | null): number | null => {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days < 0 ? 0 : days;
};

/**
 * Formatea una fecha en largo.
 *
 * Las que llegan como `YYYY-MM-DD` se parsean al mediodía: `new Date("2026-08-16")`
 * es medianoche UTC, que en Nicaragua (UTC−6) cae el día anterior y enseñaría
 * una fecha equivocada.
 */
const formatLongDate = (iso: string | null): string => {
  if (!iso) return "—";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T12:00:00`)
    : new Date(iso);
  return new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

interface FactProps {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  children: React.ReactNode;
  hint?: string;
}

const Fact = ({ icon: Icon, label, children, hint }: FactProps) => (
  <div className="flex gap-3 rounded-campo border border-borde bg-superficie px-4 py-3.5">
    <Icon size={17} className="mt-0.5 shrink-0 text-tenue" aria-hidden="true" />
    <div className="min-w-0">
      <dt className="text-[11px] font-bold tracking-[0.07em] text-tenue uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-[15px] font-semibold text-texto">{children}</dd>
      {hint ? <p className="mt-0.5 text-xs text-tenue">{hint}</p> : null}
    </div>
  </div>
);

/**
 * Pantalla de tienda suspendida.
 *
 * Es la única a la que llega un dueño con la tienda cortada, y por eso **no
 * puede ser un callejón sin salida**. Antes decía "tu tienda está suspendida" y
 * ahí terminaba: sin motivo, sin saldo, sin forma de cerrar sesión y sin manera
 * de volver a entrar después de pagar. Aquí hay tres salidas:
 *
 * 1. **Se revisa sola al abrir.** Si la tienda ya volvió a operar, saca al
 *    usuario sin que tenga que hacer nada.
 * 2. **Se puede revisar a mano**, para quien acaba de pagar y no quiere esperar.
 * 3. **Se puede cerrar sesión**, que es lo mínimo en cualquier pantalla.
 *
 * El **orden de la reverificación es lo delicado**. La suspensión viaja dentro
 * del access token, en `rst`, y el proxy decide con eso. Reactivar la tienda en
 * la base no cambia el token que el navegador ya tiene, así que mandar a
 * `/dashboard` sin más deja al proxy leyendo `rst: true` y devolviendo aquí: un
 * bucle. Por eso primero se renueva el token —el backend reevalúa la suspensión
 * en cada rotación y emite uno limpio— y solo después se navega.
 */
const SuspensionView = () => {
  const [status, setStatus] = React.useState<Status>("checking");
  const [detail, setDetail] = React.useState<SuspensionDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isChecking, setIsChecking] = React.useState<boolean>(false);

  /**
   * Aplica lo que dijo el servidor.
   *
   * Está separado de la consulta porque lo llaman dos sitios —el efecto de
   * apertura y el botón— y porque así el efecto no invoca `setState` de forma
   * síncrona, que es lo que React 19 marca como error.
   */
  const applyResult = React.useCallback(
    async (suspension: SuspensionDetail | null): Promise<void> => {
      if (suspension) {
        setDetail(suspension);
        setStatus("suspended");
        return;
      }

      // Ya no está suspendida. Primero el token nuevo, después la navegación:
      // al revés, el proxy leería el `rst` viejo y rebotaría de vuelta aquí.
      setStatus("released");

      if (await refreshAccessToken()) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- recarga completa deliberada: el proxy tiene que releer la cookie nueva
        window.location.href = "/dashboard";
        return;
      }

      // Sin refresh vivo no hay forma de limpiar el `rst`. Entrar de nuevo sí
      // emite un token correcto.
      endSession("/auth/login");
    },
    [],
  );

  const handleFailure = React.useCallback((failure: unknown): void => {
    setError(
      failure instanceof Error
        ? failure.message
        : "No se pudo comprobar el estado de tu tienda.",
    );
    setStatus("error");
  }, []);

  /**
   * Se comprueba contra el backend al abrir, no contra el token.
   *
   * El token puede estar desfasado —lo está siempre que alguien reactiva la
   * tienda mientras la sesión sigue viva—, así que la verdad se pide al
   * servidor. Esto es lo que hace que refrescar la página baste para salir de
   * aquí cuando ya se pagó.
   */
  React.useEffect((): (() => void) => {
    let isCurrent = true;

    fetchMySuspension()
      .then((suspension: SuspensionDetail | null): void => {
        if (isCurrent) void applyResult(suspension);
      })
      .catch((failure: unknown): void => {
        if (isCurrent) handleFailure(failure);
      });

    return (): void => {
      isCurrent = false;
    };
  }, [applyResult, handleFailure]);

  const handleCheckNow = async (): Promise<void> => {
    setIsChecking(true);
    setError(null);
    try {
      await applyResult(await fetchMySuspension());
    } catch (failure) {
      handleFailure(failure);
    }
    setIsChecking(false);
  };

  const handleSignOut = (): void => endSession("/auth/login");

  // ─── Comprobando y transición ───────────────────────────────────────────────

  if (status === "checking" || status === "released") {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        {status === "released" ? (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-exito-suave text-exito-texto">
              <CircleCheck size={22} aria-hidden="true" />
            </span>
            <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
              Tu tienda ya está activa
            </h1>
            <p className="text-[15px] text-tenue">Entrando…</p>
          </>
        ) : (
          <>
            <div className="h-12 w-12 animate-pulse rounded-tarjeta bg-superficie-2" />
            <div className="h-7 w-2/3 animate-pulse rounded-campo bg-superficie-2" />
            <div className="h-5 w-full animate-pulse rounded-campo bg-superficie-2" />
            <span className="sr-only">Comprobando el estado de tu tienda…</span>
          </>
        )}
      </div>
    );
  }

  // ─── No se pudo comprobar ───────────────────────────────────────────────────

  if (status === "error" || !detail) {
    return (
      <div className="space-y-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-error-suave text-error-texto">
          <TriangleAlert size={22} aria-hidden="true" />
        </span>

        <div className="space-y-2">
          <h1 className="text-[23px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            No se pudo comprobar tu tienda
          </h1>
          <p
            role="alert"
            className="text-[15px] leading-relaxed text-tenue text-pretty"
          >
            {error ?? "Intentá de nuevo en un momento."}
          </p>
        </div>

        <div className="space-y-3">
          <Button
            type="button"
            fullWidth
            loading={isChecking}
            loadingText="Comprobando…"
            onClick={() => void handleCheckNow()}
          >
            Reintentar
          </Button>
          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={handleSignOut}
          >
            Cerrar sesión
          </Button>
        </div>
      </div>
    );
  }

  // ─── Suspendida ─────────────────────────────────────────────────────────────

  const suspendedDays = daysSince(detail.suspendedAt);
  const overdueDays = daysSince(detail.oldestDueDate);

  return (
    <div className="space-y-7">
      <header className="space-y-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-tarjeta bg-error-suave text-error-texto">
          <Lock size={22} aria-hidden="true" />
        </span>

        <div className="space-y-1.5">
          <h1 className="text-[26px] leading-tight font-[660] tracking-[-0.028em] text-texto">
            Tu tienda está suspendida
          </h1>
          <p className="text-[15px] text-tenue">
            {detail.storeName} · plan {detail.planName}
          </p>
        </div>
      </header>

      {/* El motivo va primero y enmarcado: es lo que escribió quien suspendió y
          normalmente trae el teléfono al que hay que llamar. Enterrarlo entre
          las cifras es dejar al dueño sin saber a quién acudir. */}
      <section className="rounded-tarjeta border border-error/25 bg-error-suave px-5 py-4">
        <h2 className="text-[11px] font-bold tracking-[0.07em] text-error-texto uppercase">
          Motivo
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-texto text-pretty">
          {detail.reason}
        </p>
      </section>

      <section>
        <h2 className="sr-only">Detalle de la suspensión</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact
            icon={TriangleAlert}
            label="Saldo pendiente"
            hint={
              overdueDays !== null && overdueDays > 0
                ? `El cargo más viejo venció hace ${overdueDays} ${overdueDays === 1 ? "día" : "días"}`
                : undefined
            }
          >
            <Money amount={detail.totalDue} />
          </Fact>

          <Fact
            icon={CalendarClock}
            label="Suspendida desde"
            hint={
              suspendedDays !== null
                ? `Hace ${suspendedDays} ${suspendedDays === 1 ? "día" : "días"}`
                : undefined
            }
          >
            {formatLongDate(detail.suspendedAt)}
          </Fact>

          {detail.oldestDueDate ? (
            <Fact icon={CalendarClock} label="Vencimiento más antiguo">
              {formatLongDate(detail.oldestDueDate)}
            </Fact>
          ) : null}

          <Fact icon={Users} label="Tus vendedores">
            No pueden entrar
          </Fact>
        </dl>
      </section>

      {/* Qué pasa con los datos. Es la pregunta que se hace todo el mundo al ver
          un bloqueo, y no contestarla convierte una gestión de cobro en una
          discusión sobre secuestro de datos. */}
      <section className="rounded-tarjeta border border-borde bg-superficie-2 px-5 py-4">
        <h2 className="text-sm font-semibold text-texto">
          Tus datos están intactos
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-tenue text-pretty">
          Ventas, inventario, clientes y fiado siguen guardados tal como los
          dejaste. Al ponerte al día, la tienda vuelve a operar con todo en su
          sitio: no se borra nada mientras esté suspendida.
        </p>
      </section>

      <section className="space-y-3">
        <Button
          type="button"
          fullWidth
          loading={isChecking}
          loadingText="Comprobando…"
          onClick={() => void handleCheckNow()}
        >
          <RefreshCw size={17} aria-hidden="true" />
          Ya pagué, volver a comprobar
        </Button>

        <Button
          type="button"
          variant="secondary"
          fullWidth
          onClick={handleSignOut}
        >
          <LogOut size={17} aria-hidden="true" />
          Cerrar sesión
        </Button>

        <p className="pt-1 text-center text-sm text-tenue">
          Esta pantalla se revisa sola cada vez que la abrís.
        </p>
      </section>

      <footer className="border-t border-borde pt-5">
        <Logo tone="light" size={22} />
      </footer>
    </div>
  );
};

export default SuspensionView;
