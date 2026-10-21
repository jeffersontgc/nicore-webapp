"use client";

import React from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { CheckCircle2, Plus, Wrench } from "lucide-react";

import Card from "@/components/ui/card";
import EmptyNote from "@/components/ui/empty-note";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Select from "@/components/ui/select";
import StatusChip from "@/components/ui/status-chip";
import useDebounce from "@/hooks/useDebounce";
import {
  DEVICE_MODELS,
  DEVICE_REPORTS,
  RESOLVE_DEVICE_REPORT,
  SAVE_DEVICE_MODEL,
} from "@/utils/querys";
import type {
  DeviceModelRow,
  DeviceModelsData,
  DeviceReportRow,
  DeviceReportsData,
  DeviceReportStatus,
} from "@/types/platform";

const KIND_LABEL: Record<string, string> = {
  RECEIPT_PRINTER: "Impresora de tickets",
  LABEL_PRINTER: "Impresora de etiquetas",
  BARCODE_SCANNER: "Lector de códigos",
  SCALE: "Báscula",
  CASH_DRAWER: "Gaveta",
  CUSTOMER_DISPLAY: "Visor del cliente",
  OTHER: "Otro",
};

const CONNECTION_LABEL: Record<string, string> = {
  BLUETOOTH_CLASSIC: "Bluetooth",
  BLUETOOTH_LE: "Bluetooth LE",
  USB: "USB",
  SERIAL: "Serie",
  NETWORK: "Red",
  OTHER: "Otra",
};

const SUPPORT: Record<
  string,
  { label: string; tone: "exito" | "aviso" | "error" | "neutro" }
> = {
  SUPPORTED: { label: "Funciona", tone: "exito" },
  PARTIAL: { label: "Con reservas", tone: "aviso" },
  REQUESTED: { label: "Pedido", tone: "neutro" },
  UNSUPPORTED: { label: "No se soporta", tone: "error" },
};

const REPORT_STATE: Record<
  DeviceReportStatus,
  { label: string; tone: "exito" | "aviso" | "info" | "neutro" }
> = {
  OPEN: { label: "Sin revisar", tone: "aviso" },
  IN_PROGRESS: { label: "En curso", tone: "info" },
  RESOLVED: { label: "Resuelto", tone: "exito" },
  DECLINED: { label: "No se soportará", tone: "neutro" },
};

const fecha = (iso: string): string =>
  new Intl.DateTimeFormat("es-NI", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

/**
 * El soporte de hardware, del lado de Nicore.
 *
 * Es **la otra mitad del reporte**. Una tienda avisa de que su impresora no
 * funciona y ese aviso tiene que llegar a alguien: sin esta pantalla, reportar
 * sería echar un papel a un buzón sin fondo, y a la segunda vez nadie reporta
 * nada y se compra otra máquina.
 *
 * Dos bloques, en el orden en que se trabajan: **la cola** de lo que espera
 * respuesta arriba, y **el catálogo** debajo, que es de donde sale la solución
 * —añadir el modelo que faltaba—.
 *
 * Ver `pos-be/docs/devices.md`.
 */
const DevicesView = () => {
  /*
   * Se entra viéndolo todo, no solo lo sin revisar.
   *
   * Con el filtro en «sin revisar», marcar «lo estoy viendo» hacía que la fila
   * desapareciera de la pantalla justo cuando se empezaba a trabajar, y había
   * que cambiar de filtro para poder cerrarla. El servidor ya devuelve los
   * abiertos arriba, así que ver todo no estorba y el trabajo no se interrumpe.
   */
  const [state, setState] = React.useState<DeviceReportStatus | "">("");
  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch: string = useDebounce(search, 300);

  const [active, setActive] = React.useState<DeviceReportRow | null>(null);
  const [notes, setNotes] = React.useState<string>("");
  const [toast, setToast] = React.useState<string | null>(null);
  const [panelError, setPanelError] = React.useState<string | null>(null);

  /*
   * El aviso se va solo a los cinco segundos.
   *
   * Confirma algo que además ya se ve en la propia lista —el chip cambió, el
   * modelo apareció en el catálogo—, así que dejarlo fijo no añade nada y a los
   * dos minutos está describiendo algo que pasó hace rato.
   */
  React.useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const reports = useQuery<DeviceReportsData>(DEVICE_REPORTS, {
    variables: { status: state || null },
    fetchPolicy: "cache-and-network",
  });
  const models = useQuery<DeviceModelsData>(DEVICE_MODELS, {
    variables: { search: debouncedSearch || null },
    fetchPolicy: "cache-and-network",
  });

  const [resolveReport, resolving] = useMutation(RESOLVE_DEVICE_REPORT);
  const [saveModel, saving] = useMutation(SAVE_DEVICE_MODEL);

  const move = async (
    report: DeviceReportRow,
    next: DeviceReportStatus,
    withNotes?: string,
  ): Promise<void> => {
    setPanelError(null);
    try {
      await resolveReport({
        variables: {
          input: { uuid: report.uuid, status: next, notes: withNotes || null },
        },
      });
      setToast(`Reporte de ${report.make ?? "el aparato"} → ${REPORT_STATE[next].label}.`);
      setActive(null);
      setNotes("");
      await reports.refetch();
    } catch (caught: unknown) {
      setPanelError(
        caught instanceof Error ? caught.message : "No se pudo actualizar.",
      );
    }
  };

  /**
   * Añadir al catálogo lo que faltaba, desde el propio reporte.
   *
   * Es el gesto que cierra el círculo: la marca y el modelo ya vienen escritos
   * en el reporte, así que copiarlos a mano en otra pantalla sería pedirle a
   * alguien que transcriba lo que ya tiene delante.
   */
  const addFromReport = async (report: DeviceReportRow): Promise<void> => {
    setPanelError(null);
    try {
      await saveModel({
        variables: {
          input: {
            kind: report.kind,
            connection: report.connection,
            protocol: "ESC_POS",
            make: report.make ?? "Sin marca",
            model: report.model ?? "Sin modelo",
            supportStatus: "PARTIAL",
            notes: `Añadido desde el reporte de una tienda: «${report.symptom.slice(0, 200)}»`,
          },
        },
      });
      setToast("Modelo añadido al catálogo como soporte parcial.");
      await models.refetch();
    } catch (caught: unknown) {
      setPanelError(
        caught instanceof Error ? caught.message : "No se pudo añadir.",
      );
    }
  };

  const rows: DeviceReportRow[] = reports.data?.deviceReports ?? [];
  const catalog: DeviceModelRow[] = models.data?.deviceModels ?? [];
  const pending = rows.filter(
    (r) => r.status === "OPEN" || r.status === "IN_PROGRESS",
  ).length;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Soporte de hardware
        </h1>
        <p className="text-sm text-tenue">
          Los aparatos que no funcionaron en alguna tienda, y el catálogo de lo
          que sabemos manejar.
        </p>
      </header>

      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-exito/40 bg-exito/10 px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}
      {panelError ? <ErrorNote message={panelError} /> : null}

      {/* ─── La cola ─────────────────────────────────────────────────────── */}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-[15px] font-bold text-texto">
              Reportes de las tiendas
            </h2>
            <p className="text-[13px] text-tenue">
              {pending > 0
                ? `${pending} esperando respuesta. Cada uno es una tienda que hoy no puede imprimir.`
                : "Nada esperando respuesta."}
            </p>
          </div>
          <div className="w-48 shrink-0">
            <Select
              label="Estado"
              hideLabel
              value={state}
              placeholder="Todos"
              onChange={(e) =>
                setState(e.target.value as DeviceReportStatus | "")
              }
              options={[
                { value: "OPEN", label: "Sin revisar" },
                { value: "IN_PROGRESS", label: "En curso" },
                { value: "RESOLVED", label: "Resueltos" },
                { value: "DECLINED", label: "No se soportarán" },
              ]}
            />
          </div>
        </div>

        {reports.loading && rows.length === 0 ? (
          <Loader />
        ) : reports.error ? (
          <ErrorNote message={reports.error.message} />
        ) : rows.length === 0 ? (
          <EmptyNote>
            Ningún reporte. Cuando una tienda avise de un aparato que no
            funciona, aparece acá.
          </EmptyNote>
        ) : (
          <ul className="divide-y divide-borde">
            {rows.map((report) => (
              <li key={report.uuid} className="px-4 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <b className="text-[15px] font-bold text-texto">
                        {[report.make, report.model].filter(Boolean).join(" ") ||
                          KIND_LABEL[report.kind]}
                      </b>
                      <StatusChip
                        tone={REPORT_STATE[report.status].tone}
                        label={REPORT_STATE[report.status].label}
                      />
                      <span className="text-[12.5px] text-tenue">
                        {KIND_LABEL[report.kind]} ·{" "}
                        {CONNECTION_LABEL[report.connection]} ·{" "}
                        {fecha(report.createdAt)}
                      </span>
                    </p>

                    <p className="text-[13.5px] text-texto">
                      «{report.symptom.split("\n")[0]}»
                    </p>

                    {report.identifier ? (
                      <p className="cifra text-[12px] text-tenue">
                        {report.identifier}
                      </p>
                    ) : null}

                    {/* Lo que capturó la aplicación. Sin esto, trabajar el
                        soporte empieza por llamar a la tienda a preguntar. */}
                    {report.diagnostics ? (
                      <details className="text-[12px] text-tenue">
                        <summary className="cursor-pointer">
                          Qué había en el equipo
                        </summary>
                        <pre className="cifra mt-1 overflow-x-auto rounded-campo bg-superficie-2 p-2">
                          {JSON.stringify(report.diagnostics, null, 2)}
                        </pre>
                      </details>
                    ) : null}

                    {report.resolutionNotes ? (
                      <p className="text-[13px] text-texto">
                        <b className="font-semibold">Respuesta:</b>{" "}
                        {report.resolutionNotes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    {report.status === "OPEN" ? (
                      <button
                        type="button"
                        disabled={resolving.loading}
                        onClick={() => void move(report, "IN_PROGRESS")}
                        className="flex h-9 items-center gap-1.5 rounded-campo border border-borde bg-superficie px-3 text-sm font-semibold text-texto transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                      >
                        <Wrench size={14} aria-hidden="true" />
                        Lo estoy viendo
                      </button>
                    ) : null}

                    {report.status !== "RESOLVED" &&
                    report.status !== "DECLINED" ? (
                      <>
                        <button
                          type="button"
                          disabled={saving.loading}
                          onClick={() => void addFromReport(report)}
                          className="flex h-9 items-center gap-1.5 rounded-campo border border-borde bg-superficie px-3 text-sm font-semibold text-texto transition-colors hover:border-violeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        >
                          <Plus size={14} aria-hidden="true" />
                          Añadir al catálogo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActive(report);
                            setNotes("");
                          }}
                          className="flex h-9 items-center gap-1.5 rounded-campo bg-violeta px-3 text-sm font-semibold text-sobre-violeta transition-colors hover:bg-violeta-hondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          Cerrar
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {/*
                  Cerrar pide nota, y va aquí mismo en vez de en un diálogo:
                  es una frase, y sacar una capa encima para escribir una frase
                  es más ceremonia que ayuda.
                */}
                {active?.uuid === report.uuid ? (
                  <div className="mt-3 space-y-2 rounded-campo border border-borde bg-superficie-2 p-3">
                    <label className="block space-y-1">
                      <span className="text-[13px] font-semibold text-texto">
                        Qué le decimos a la tienda
                      </span>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={2}
                        placeholder="Se añadió el modelo al catálogo. Actualizá la aplicación y volvé a emparejarla."
                        className="w-full rounded-campo border border-borde bg-superficie px-3 py-2 text-sm text-texto"
                      />
                      <span className="block text-[12px] text-tenue">
                        Quien lo abrió lo va a leer en su pantalla. Un «no se va
                        a soportar» sin motivo hace que la próxima vez no
                        reporten nada.
                      </span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={notes.trim().length < 4 || resolving.loading}
                        onClick={() => void move(report, "RESOLVED", notes)}
                        className="h-9 rounded-campo bg-violeta px-3 text-sm font-semibold text-sobre-violeta disabled:opacity-50"
                      >
                        Resuelto
                      </button>
                      <button
                        type="button"
                        disabled={notes.trim().length < 4 || resolving.loading}
                        onClick={() => void move(report, "DECLINED", notes)}
                        className="h-9 rounded-campo border border-borde bg-superficie px-3 text-sm font-semibold text-texto disabled:opacity-50"
                      >
                        No se va a soportar
                      </button>
                      <button
                        type="button"
                        onClick={() => setActive(null)}
                        className="h-9 rounded-campo px-3 text-sm font-medium text-tenue"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ─── El catálogo ─────────────────────────────────────────────────── */}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borde px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-[15px] font-bold text-texto">
              Hardware que sabemos manejar
            </h2>
            <p className="text-[13px] text-tenue">
              Lo que se le ofrece a las tiendas al emparejar. Los «no se
              soporta» solo se ven acá.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Marca, modelo o patrón"
            aria-label="Buscar en el catálogo"
            className="h-10 w-56 shrink-0 rounded-campo border border-borde bg-superficie px-3 text-sm text-texto placeholder:text-tenue/70"
          />
        </div>

        {models.loading && catalog.length === 0 ? (
          <Loader />
        ) : catalog.length === 0 ? (
          <EmptyNote>Nada con esa búsqueda. Probá con la marca.</EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] text-sm">
              <thead>
                <tr className="border-b border-borde text-left text-[11.5px] tracking-[0.06em] text-tenue uppercase">
                  <th className="px-4 py-2.5 font-semibold">Aparato</th>
                  <th className="px-4 py-2.5 font-semibold">Tipo</th>
                  <th className="px-4 py-2.5 font-semibold">Conexión</th>
                  <th className="px-4 py-2.5 font-semibold">Habla</th>
                  <th className="px-4 py-2.5 font-semibold">Soporte</th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((model) => (
                  <tr key={model.uuid} className="border-b border-borde last:border-0">
                    <td className="px-4 py-2.5">
                      <span className="block font-medium text-texto">
                        {model.make} {model.model}
                      </span>
                      {model.notes ? (
                        <span className="block text-[12px] text-tenue">
                          {model.notes}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 text-tenue">
                      {KIND_LABEL[model.kind]}
                      {model.paperWidthMm ? ` · ${model.paperWidthMm} mm` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-tenue">
                      {CONNECTION_LABEL[model.connection]}
                    </td>
                    <td className="cifra px-4 py-2.5 text-tenue">
                      {model.protocol.replace("_", "/")}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusChip
                        tone={SUPPORT[model.supportStatus].tone}
                        label={SUPPORT[model.supportStatus].label}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default DevicesView;
