"use client";

import React from "react";
import {
  closeCashSession,
  fetchCashMovements,
  fetchCashRegisters,
  fetchCashSession,
  fetchCashShifts,
  fetchCashSummary,
  openCashSession,
  registerCashMovement,
  type CashMovement,
  type CashRegisterOption,
  type CashSession,
  type CashSessionSummary,
  type CashShift,
} from "@nicore/data";
import { Lock, ScanBarcode } from "lucide-react";

import MovementBook from "@/components/caja/movement-book";
import ShiftDetailDialog from "@/components/caja/shift-detail-dialog";
import ShiftHistory from "@/components/caja/shift-history";
import ShiftSummary from "@/components/caja/shift-summary";
import {
  CashMovementDialog,
  CloseShiftDialog,
  OpenRegisterDialog,
} from "@/components/pos/shift-dialogs";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import { formatTime } from "@/lib/pos-visual";
import { userName } from "@/lib/cash-labels";

type Panel = null | "open" | "movement" | "close" | "detail";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";

/**
 * La pantalla de caja.
 *
 * Es el otro lado del punto de venta: el POS abre y cierra el turno con el
 * cliente enfrente, y acá se **revisa**. Por eso lo que en el POS es un diálogo
 * —el arqueo— aquí está desplegado sobre la página, y lo que en el POS no cabe
 * —el libro de la gaveta y los turnos anteriores— aquí es el contenido.
 *
 * Los tres diálogos de acción son los mismos del punto de venta, importados y
 * no copiados: abrir con un fondo distinto según la pantalla desde donde se
 * abra sería el peor error posible en esta parte del sistema.
 */
const CashView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const branch = context?.branches[0] ?? null;
  const isOwner = context?.isOwner ?? false;

  const [session, setSession] = React.useState<CashSession | null>(null);
  const [summary, setSummary] = React.useState<CashSessionSummary | null>(null);
  const [movements, setMovements] = React.useState<CashMovement[] | null>(null);
  const [registers, setRegisters] = React.useState<CashRegisterOption[]>([]);
  const [shifts, setShifts] = React.useState<CashShift[]>([]);

  const [isResolved, setIsResolved] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [panel, setPanel] = React.useState<Panel>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  // El turno que se está mirando en el diálogo de detalle. Es otro turno que
  // el abierto: el historial se revisa sin perder de vista el de ahora.
  const [inspected, setInspected] = React.useState<CashShift | null>(null);
  const [inspectedSummary, setInspectedSummary] =
    React.useState<CashSessionSummary | null>(null);
  const [inspectedBook, setInspectedBook] = React.useState<
    CashMovement[] | null
  >(null);

  /**
   * Cada acción que cambia la caja incrementa esto y la carga vuelve a correr.
   *
   * Es un contador y no una función `reload()` llamada desde el efecto porque
   * escribir estado en el cuerpo de un efecto encadena renders. Aquí la acción
   * —abrir, retirar, cerrar— solo dice "esto quedó viejo", y el efecto es el
   * único que lee y escribe.
   */
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const reload = (): void => setReloadToken((token) => token + 1);

  React.useEffect((): (() => void) => {
    if (!store || !branch) return () => undefined;
    let active = true;

    void (async () => {
      try {
        const [open, list, history] = await Promise.all([
          fetchCashSession(store.uuid, branch.uuid),
          fetchCashRegisters(store.uuid),
          fetchCashShifts({ storeUuid: store.uuid, take: 30 }),
        ]);
        if (!active) return;
        setSession(open);
        setRegisters(list);
        setShifts(history.data);
        setLoadError(null);

        if (open) {
          const [count, book] = await Promise.all([
            fetchCashSummary(store.uuid, open.uuid),
            fetchCashMovements(store.uuid, open.uuid),
          ]);
          if (!active) return;
          setSummary(count);
          setMovements(book);
        } else {
          setSummary(null);
          setMovements(null);
        }
      } catch (error: unknown) {
        if (active) setLoadError(errorText(error));
      } finally {
        if (active) setIsResolved(true);
      }
    })();

    return (): void => {
      active = false;
    };
  }, [store, branch, reloadToken]);

  // ─── Acciones ───────────────────────────────────────────────────────────

  const openRegister = async (
    cashRegisterUuid: string,
    openingAmount: number,
  ): Promise<void> => {
    if (!store) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      await openCashSession({
        storeUuid: store.uuid,
        cashRegisterUuid,
        openingAmount,
      });
      setPanel(null);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const saveMovement = async (
    movementType: "WITHDRAWAL" | "DEPOSIT",
    amount: number,
    reason: string,
  ): Promise<void> => {
    if (!store || !session) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      await registerCashMovement({
        storeUuid: store.uuid,
        cashSessionUuid: session.uuid,
        movementType,
        amount,
        reason,
      });
      setPanel(null);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const closeShift = async (
    countedAmount: number,
    notes: string,
  ): Promise<void> => {
    if (!store || !session) return;
    setIsBusy(true);
    setPanelError(null);
    try {
      await closeCashSession({
        storeUuid: store.uuid,
        cashSessionUuid: session.uuid,
        countedAmount,
        notes: notes || undefined,
      });
      setPanel(null);
      reload();
    } catch (error: unknown) {
      setPanelError(errorText(error));
    } finally {
      setIsBusy(false);
    }
  };

  const inspect = async (shift: CashShift): Promise<void> => {
    if (!store) return;
    setInspected(shift);
    setInspectedSummary(null);
    setInspectedBook(null);
    setPanel("detail");
    const [count, book] = await Promise.all([
      fetchCashSummary(store.uuid, shift.uuid).catch(() => null),
      fetchCashMovements(store.uuid, shift.uuid).catch(() => []),
    ]);
    setInspectedSummary(count);
    setInspectedBook(book);
  };

  // ─── Pintado ────────────────────────────────────────────────────────────

  if (isShellLoading || !isResolved) {
    return (
      <div className="space-y-4" role="status" aria-live="polite">
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
        <div className="h-64 animate-pulse rounded-tarjeta bg-superficie-2" />
        <span className="sr-only">Cargando la caja…</span>
      </div>
    );
  }

  if (!store || !branch) {
    return (
      <ErrorNote message="Todavía no hay una tienda con sucursal asignada a esta cuenta." />
    );
  }

  const activeRegisters = registers.filter((r) => r.isActive);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">Caja</h1>
          <p className="text-sm text-tenue">
            El turno de {branch.name}: lo que hay en la gaveta, de dónde salió y
            cómo cerraron los turnos anteriores.
          </p>
        </div>

        {session ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setPanelError(null);
                setPanel("movement");
              }}
            >
              Retiro o ingreso
            </Button>
            <Button
              size="md"
              onClick={() => {
                setPanelError(null);
                setPanel("close");
              }}
            >
              Cerrar turno
            </Button>
          </div>
        ) : null}
      </header>

      {loadError ? (
        <ErrorNote message={loadError} onRetry={() => void reload()} />
      ) : null}

      {session && summary ? (
        <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <Section
            title={`Turno de ${userName(session.openedByUser)}`}
            description={`${session.cashRegister?.name ?? "Caja"} · abierto a las ${formatTime(session.openedAt)} · ${summary.saleCount} ${summary.saleCount === 1 ? "venta" : "ventas"}`}
          >
            <ShiftSummary summary={summary} />
          </Section>

          <Section
            title="El libro de la gaveta"
            description="Cada entrada y cada salida del turno, en orden, con el saldo después de cada una."
            aside={
              <Button size="md" variant="secondary" href="/pos">
                <ScanBarcode size={16} aria-hidden="true" />
                Ir a vender
              </Button>
            }
            flush
          >
            <MovementBook movements={movements ?? []} />
          </Section>
        </div>
      ) : (
        <Card className="px-6 py-8 text-center">
          <div className="mx-auto mb-3.5 grid h-14 w-14 place-items-center rounded-full bg-superficie-2 text-tenue">
            <Lock size={24} aria-hidden="true" />
          </div>
          <h2 className="mb-1.5 text-lg font-bold tracking-tight text-texto">
            La caja está cerrada
          </h2>

          {activeRegisters.length === 0 ? (
            <>
              <p className="mx-auto mb-5 max-w-md text-[14.5px] leading-relaxed text-tenue">
                {isOwner
                  ? "Esta sucursal todavía no tiene ninguna caja registradora. Se crea una vez y después solo se abre y se cierra cada turno."
                  : "Esta sucursal todavía no tiene ninguna caja registradora. Pedile al dueño que cree una en Configuración."}
              </p>
              {isOwner ? (
                <Button href="/config/cajas">Crear una caja</Button>
              ) : null}
            </>
          ) : (
            <>
              <p className="mx-auto mb-5 max-w-md text-[14.5px] leading-relaxed text-tenue">
                No se vende sin caja abierta: esas ventas quedarían fuera del
                arqueo y del corte del día. Abrila contando el fondo con el que
                arranca el turno.
              </p>
              <Button
                onClick={() => {
                  setPanelError(null);
                  setPanel("open");
                }}
              >
                Abrir la caja
              </Button>
            </>
          )}
        </Card>
      )}

      <Section
        title="Turnos anteriores"
        description="Se listan por su apertura: el turno que abre de noche y cierra de madrugada pertenece al día en que abrió."
        aside={
          shifts.length > 0 ? (
            <span className="text-xs text-tenue">
              {shifts.length} {shifts.length === 1 ? "turno" : "turnos"}
            </span>
          ) : null
        }
        flush
      >
        <ShiftHistory shifts={shifts} onOpenShift={(s) => void inspect(s)} />
      </Section>

      {panel === "open" ? (
        <OpenRegisterDialog
          registers={activeRegisters}
          onClose={() => setPanel(null)}
          onOpen={(uuid, amount) => void openRegister(uuid, amount)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "movement" ? (
        <CashMovementDialog
          onClose={() => setPanel(null)}
          onSave={(type, amount, reason) =>
            void saveMovement(type, amount, reason)
          }
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "close" && summary ? (
        <CloseShiftDialog
          expected={summary.expectedAmount}
          onClose={() => setPanel(null)}
          onConfirm={(counted, notes) => void closeShift(counted, notes)}
          isBusy={isBusy}
          error={panelError}
        />
      ) : null}

      {panel === "detail" && inspected ? (
        <ShiftDetailDialog
          shift={inspected}
          summary={inspectedSummary}
          movements={inspectedBook}
          onClose={() => {
            setPanel(null);
            setInspected(null);
          }}
        />
      ) : null}
    </div>
  );
};

export default CashView;
