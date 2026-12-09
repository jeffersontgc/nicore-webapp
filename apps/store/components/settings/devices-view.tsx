"use client";

import React from "react";
import Link from "next/link";
import {
  fetchDeviceCatalog,
  fetchStoreDeviceReports,
  fetchStoreDevices,
  identifyDevice,
  recordDeviceProbe,
  removeStoreDevice,
  reportDeviceProblem,
  saveStoreDevice,
  type DeviceConnection,
  type DeviceKind,
  type DeviceModelRow,
  type DeviceReportRow,
  type StoreDeviceRow,
} from "@nicore/data";
import {
  ChevronLeft,
  Info,
  Loader2,
  MonitorSmartphone,
  Plus,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";

import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import PageHeader from "@/components/ui/page-header";
import EmptyState from "@/components/ui/empty-state";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import Section from "@/components/ui/section";
import StatusChip from "@/components/ui/status-chip";
import {
  DEVICE_CONNECTION,
  DEVICE_KIND,
  DEVICE_KIND_ORDER,
  DEVICE_REPORT_STATUS,
  DEVICE_SUPPORT,
} from "@/lib/device-labels";
import {
  bridge,
  diagnostics,
  useHasBridge,
  type DiscoveredDevice,
} from "@/lib/device-bridge";

/**
 * Los aparatos del mostrador.
 *
 * **Lo que esta pantalla puede y no puede hacer depende de dónde corra.** En un
 * navegador no se puede emparejar una impresora Bluetooth: Web Bluetooth solo
 * habla BLE y las térmicas usan Bluetooth clásico. Dentro de la aplicación de
 * escritorio sí, porque el proceso native publica el hasBridge.
 *
 * En vez de esconder eso o de fingir una búsqueda que nunca encuentra nada, la
 * pantalla lo dice y ofrece el camino que **sí** funciona en los dos sitios:
 * registrar el aparato a mano eligiéndolo del catálogo. Emparejar es una
 * comodidad; poder trabajar, no.
 *
 * Ver `lib/device-bridge.ts` y `pos-be/docs/devices.md`.
 */
const DevicesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [devices, setDevices] = React.useState<StoreDeviceRow[] | null>(null);
  const [reports, setReports] = React.useState<DeviceReportRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  const [panel, setPanel] = React.useState<null | "add" | "report">(null);
  const [target, setTarget] = React.useState<StoreDeviceRow | null>(null);

  const hasBridge = useHasBridge();

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void Promise.all([
      fetchStoreDevices(storeUuid),
      fetchStoreDeviceReports(storeUuid),
    ])
      .then(([lista, reportes]) => {
        if (!alive) return;
        setDevices(lista);
        setReports(reportes);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "No se pudieron cargar los aparatos.",
        );
      });

    return () => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const reload = (): void => setReloadToken((t) => t + 1);

  /**
   * Probar un aparato.
   *
   * Sin hasBridge no se puede runProbe de verdad, así que el botón no aparece: un
   * botón que siempre dice «no se pudo» solo enseña a ignorarlo.
   */
  const runProbe = async (device: StoreDeviceRow): Promise<void> => {
    const native = bridge();
    if (!native || !device.identifier) return;

    setBusy(device.uuid);
    setToast(null);
    try {
      const widthMm = Number(device.settings?.paperWidthMm ?? 80);
      const result =
        device.kind === "RECEIPT_PRINTER" || device.kind === "LABEL_PRINTER"
          ? await native.printTest(device.identifier, widthMm)
          : await native.probe(device.identifier, device.kind);

      await recordDeviceProbe({
        storeUuid,
        uuid: device.uuid,
        ok: result.ok,
        error: result.error,
      });
      setToast(
        result.ok
          ? `${device.name} respondió.`
          : `${device.name} no respondió: ${result.error ?? "sin detalle"}`,
      );
      reload();
    } catch (caught: unknown) {
      setToast(
        caught instanceof Error ? caught.message : "No se pudo runProbe.",
      );
    } finally {
      setBusy(null);
    }
  };

  const remove = async (device: StoreDeviceRow): Promise<void> => {
    setBusy(device.uuid);
    try {
      const res = await removeStoreDevice(storeUuid, device.uuid);
      setToast(res.message ?? "Aparato quitado.");
      reload();
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo remove.");
    } finally {
      setBusy(null);
    }
  };

  if (isShellLoading) {
    return (
      <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
    );
  }
  if (!store) {
    return (
      <ErrorNote message="No hay una tienda elegida. Volvé a entrar y elegí una." />
    );
  }

  const active = (devices ?? []).filter((d) => d.isActive);
  const byKind = DEVICE_KIND_ORDER.map((kind) => ({
    kind,
    items: active.filter((d) => d.kind === kind),
  })).filter((g) => g.items.length > 0);

  const openReports = reports.filter(
    (r) => r.status === "OPEN" || r.status === "IN_PROGRESS",
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-sm font-medium text-tenue transition-colors hover:text-texto"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Configuración
        </Link>
        <PageHeader
          title="Aparatos del mostrador"
          description="La impresora de tickets, el lector de códigos, la báscula y la gaveta."
          actions={
            <>
              <Button
                onClick={() => {
                  setTarget(null);
                  setPanel("add");
                }}
              >
                <Plus size={16} aria-hidden="true" />
                Agregar un aparato
              </Button>
            </>
          }
        />
      </div>

      {error ? <ErrorNote message={error} /> : null}
      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-exito/40 bg-exito-suave px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}

      {/*
        Se dice desde el principio qué se puede hacer desde acá.
        Descubrirlo a base de intentarlo es la peor forma de enterarse.
      */}
      <p
        className={`flex gap-2.5 rounded-campo px-3.5 py-3 text-sm ${
          hasBridge ? "bg-exito-suave text-texto" : "bg-superficie-2 text-tenue"
        }`}
      >
        {hasBridge ? (
          <MonitorSmartphone
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-exito-texto"
          />
        ) : (
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        )}
        <span>
          {hasBridge ? (
            <>
              Estás en la aplicación de escritorio:{" "}
              <b className="font-semibold text-texto">
                se pueden buscar y emparejar aparatos
              </b>{" "}
              desde acá.
            </>
          ) : (
            <>
              Estás en el navegador, y desde acá{" "}
              <b className="font-semibold text-texto">
                no se puede emparejar por Bluetooth ni por cable
              </b>
              : eso lo hace la aplicación de escritorio. Lo que sí podés hacer
              es{" "}
              <b className="font-semibold text-texto">
                agregar el aparato a mano
              </b>{" "}
              —eligiendo tu modelo de la lista— y reportar uno que no funcione.
              El lector de códigos anda igual: se comporta como un teclado y no
              hay nada que emparejar.
            </>
          )}
        </span>
      </p>

      {/* ─── Lo que hay ───────────────────────────────────────────────────── */}

      {devices === null ? (
        <div className="h-40 animate-pulse rounded-tarjeta bg-superficie-2" />
      ) : active.length === 0 ? (
        <EmptyState
          icon={MonitorSmartphone}
          title="Todavía no hay ningún aparato"
          description="Agregá tu impresora de tickets para que el mostrador la use al cobrar."
        />
      ) : (
        byKind.map((grupo) => (
          <Section
            key={grupo.kind}
            title={DEVICE_KIND[grupo.kind].plural}
            description={DEVICE_KIND[grupo.kind].hint}
            flush
          >
            <ul>
              {grupo.items.map((device) => (
                <li
                  key={device.uuid}
                  className="border-b border-borde px-4 py-3.5 last:border-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <b className="text-[15px] font-bold text-texto">
                          {device.name}
                        </b>
                        {device.isDefault ? (
                          <StatusChip tone="info" label="El que se usa" />
                        ) : null}
                        <span className="text-[12.5px] text-tenue">
                          {DEVICE_CONNECTION[device.connection].label}
                        </span>
                      </p>

                      <p className="text-[13px] text-tenue">
                        {device.deviceModel ? (
                          <>
                            {device.deviceModel.make} {device.deviceModel.model}
                            {" · "}
                            <span
                              className={
                                DEVICE_SUPPORT[device.deviceModel.supportStatus]
                                  .tone === "exito"
                                  ? "text-exito-texto"
                                  : "text-aviso-texto"
                              }
                            >
                              {
                                DEVICE_SUPPORT[device.deviceModel.supportStatus]
                                  .label
                              }
                            </span>
                          </>
                        ) : (
                          <span className="italic">
                            Sin modelo del catálogo: se usa a ciegas
                          </span>
                        )}
                      </p>

                      {device.identifier ? (
                        <p className="cifra text-[12px] text-tenue">
                          {device.identifier}
                        </p>
                      ) : null}

                      {device.lastError ? (
                        <p className="flex items-start gap-1.5 text-[12.5px] text-error-texto">
                          <TriangleAlert
                            size={13}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0"
                          />
                          {device.lastError}
                        </p>
                      ) : device.lastSeenAt ? (
                        <p className="text-[12.5px] text-exito-texto">
                          Respondió la última vez que se probó.
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {hasBridge && device.identifier ? (
                        <Button
                          size="md"
                          variant="secondary"
                          onClick={() => void runProbe(device)}
                          disabled={busy === device.uuid}
                        >
                          {busy === device.uuid ? (
                            <Loader2
                              size={15}
                              aria-hidden="true"
                              className="animate-spin"
                            />
                          ) : (
                            <RefreshCw size={15} aria-hidden="true" />
                          )}
                          Probar
                        </Button>
                      ) : null}
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => {
                          setTarget(device);
                          setPanel("report");
                        }}
                      >
                        Reportar un problema
                      </Button>
                      <Button
                        size="md"
                        variant="ghost"
                        onClick={() => void remove(device)}
                        disabled={busy === device.uuid}
                      >
                        Quitar
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        ))
      )}

      {/* ─── Los reportes ─────────────────────────────────────────────────── */}

      {reports.length > 0 ? (
        <Section
          title="Problemas que reportaste"
          description="Los vemos acá en Nicore y trabajamos el soporte del aparato."
          flush
        >
          <ul>
            {reports.map((r) => (
              <li
                key={r.uuid}
                className="border-b border-borde px-4 py-3 last:border-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <b className="text-sm font-semibold text-texto">
                        {[r.make, r.model].filter(Boolean).join(" ") ||
                          DEVICE_KIND[r.kind].label}
                      </b>
                      <StatusChip
                        tone={DEVICE_REPORT_STATUS[r.status].tone}
                        label={DEVICE_REPORT_STATUS[r.status].label}
                      />
                    </p>
                    <p className="text-[13px] text-tenue">«{r.symptom}»</p>
                    {r.resolutionNotes ? (
                      <p className="text-[13px] text-texto">
                        <b className="font-semibold">Nicore:</b>{" "}
                        {r.resolutionNotes}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {openReports.length === 0 && active.length > 0 ? (
        <p className="px-1 text-[13px] text-tenue">
          ¿Tenés un aparato que no aparece o que no funciona? Reportalo desde su
          fila y lo trabajamos.
        </p>
      ) : null}

      {panel === "add" ? (
        <AddDeviceDialog
          storeUuid={storeUuid}
          onClose={() => setPanel(null)}
          onSaved={(message) => {
            setPanel(null);
            setToast(message);
            reload();
          }}
        />
      ) : null}

      {panel === "report" ? (
        <ReportDialog
          storeUuid={storeUuid}
          device={target}
          onClose={() => setPanel(null)}
          onSent={(message) => {
            setPanel(null);
            setToast(message);
            reload();
          }}
        />
      ) : null}
    </div>
  );
};

/**
 * Agregar un aparato.
 *
 * Dos caminos en el mismo diálogo, y el orden importa: **primero se intenta
 * descubrir** —si hay hasBridge— y solo si no, se elige a mano. Quien tiene la
 * aplicación de escritorio no debería tener que saber su MAC de memoria.
 */
const AddDeviceDialog = ({
  storeUuid,
  onClose,
  onSaved,
}: {
  storeUuid: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) => {
  const [kind, setKind] = React.useState<DeviceKind>("RECEIPT_PRINTER");
  const [connection, setConnection] = React.useState<DeviceConnection>("USB");
  const [name, setName] = React.useState<string>("");
  const [identifier, setIdentifier] = React.useState<string>("");
  const [modelUuid, setModelUuid] = React.useState<string>("");
  const [catalog, setCatalog] = React.useState<DeviceModelRow[]>([]);
  const [found, setFound] = React.useState<DiscoveredDevice[] | null>(null);
  const [suggested, setSuggested] = React.useState<DeviceModelRow[]>([]);
  const [busy, setBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const hasBridge = useHasBridge();

  React.useEffect((): (() => void) => {
    let alive = true;
    void fetchDeviceCatalog({ kind })
      .then((rows) => {
        if (alive) setCatalog(rows);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [kind]);

  const discover = async (): Promise<void> => {
    const native = bridge();
    if (!native) return;
    setBusy(true);
    setError(null);
    try {
      const transport =
        connection === "USB"
          ? "usb"
          : connection === "SERIAL"
            ? "serial"
            : connection === "NETWORK"
              ? "network"
              : "bluetooth";
      setFound(await native.discover(transport));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo buscar.");
    } finally {
      setBusy(false);
    }
  };

  /** Al elegir un hallazgo, se le pregunta al catálogo qué puede ser. */
  const pick = async (item: DiscoveredDevice): Promise<void> => {
    setIdentifier(item.identifier);
    if (!name.trim()) setName(item.name);
    const candidates = await identifyDevice([
      item.name,
      item.identifier,
      ...(item.hints ?? []),
    ]).catch(() => []);
    setSuggested(candidates);
    if (candidates.length === 1) setModelUuid(candidates[0].uuid);
  };

  const save = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await saveStoreDevice({
        storeUuid,
        kind,
        connection,
        name: name.trim(),
        identifier: identifier.trim() || undefined,
        deviceModelUuid: modelUuid || undefined,
      });
      onSaved(res.message ?? "Aparato agregado.");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo save.");
      setBusy(false);
    }
  };

  const options = suggested.length > 0 ? suggested : catalog;

  return (
    <Modal
      title="Agregar un aparato"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => void save()}
            disabled={busy || name.trim().length < 2}
            loading={busy}
            loadingText="Guardando…"
          >
            Agregar
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <div className="space-y-3.5">
        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">Qué es</span>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as DeviceKind);
              setModelUuid("");
              setSuggested([]);
            }}
            className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
          >
            {DEVICE_KIND_ORDER.map((k) => (
              <option key={k} value={k}>
                {DEVICE_KIND[k].label}
              </option>
            ))}
          </select>
          <span className="block text-[12.5px] text-tenue">
            {DEVICE_KIND[kind].hint}
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">
            Cómo se conecta
          </span>
          <select
            value={connection}
            onChange={(e) => setConnection(e.target.value as DeviceConnection)}
            className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
          >
            {(
              [
                "USB",
                "BLUETOOTH_CLASSIC",
                "SERIAL",
                "NETWORK",
                "BLUETOOTH_LE",
                "OTHER",
              ] as DeviceConnection[]
            ).map((c) => (
              <option key={c} value={c}>
                {DEVICE_CONNECTION[c].label}
              </option>
            ))}
          </select>
          <span className="block text-[12.5px] text-tenue">
            {DEVICE_CONNECTION[connection].hint}
          </span>
        </label>

        {hasBridge ? (
          <div className="rounded-campo border border-borde bg-superficie-2 p-3">
            <Button
              size="md"
              variant="secondary"
              onClick={() => void discover()}
              disabled={busy}
            >
              {busy ? (
                <Loader2
                  size={15}
                  aria-hidden="true"
                  className="animate-spin"
                />
              ) : (
                <RefreshCw size={15} aria-hidden="true" />
              )}
              Buscar aparatos
            </Button>
            {found !== null ? (
              found.length === 0 ? (
                <p className="mt-2 text-[13px] text-tenue">
                  No se encontró nada. Comprobá que esté encendido y, si es
                  Bluetooth, que esté en modo de emparejar.
                </p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {found.map((item) => (
                    <li key={item.identifier}>
                      <button
                        type="button"
                        onClick={() => void pick(item)}
                        className={`w-full rounded-campo border px-3 py-2 text-left text-sm transition-colors ${
                          identifier === item.identifier
                            ? "border-violeta bg-violeta-suave"
                            : "border-borde bg-superficie hover:border-borde-3"
                        }`}
                      >
                        <b className="font-semibold text-texto">{item.name}</b>
                        <span className="cifra block text-[12px] text-tenue">
                          {item.identifier}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </div>
        ) : null}

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">
            Cómo lo vas a llamar
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="La del mostrador"
            className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">
            Qué modelo es
          </span>
          <select
            value={modelUuid}
            onChange={(e) => setModelUuid(e.target.value)}
            className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
          >
            <option value="">No lo sé / no está en la lista</option>
            {options.map((m) => (
              <option key={m.uuid} value={m.uuid}>
                {m.make} {m.model}
                {m.supportStatus === "PARTIAL" ? " (con reservas)" : ""}
              </option>
            ))}
          </select>
          <span className="block text-[12.5px] text-tenue">
            {suggested.length > 0
              ? "Estos se parecen a lo que encontramos."
              : "Si no lo encontrás, dejalo en blanco: se guarda igual y podés reportarlo para que lo agreguemos."}
          </span>
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">
            Identificador
          </span>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="MAC, puerto o IP"
            spellCheck={false}
            className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
          />
          <span className="block text-[12.5px] text-tenue">
            La MAC del Bluetooth, el puerto (COM3, /dev/ttyUSB0) o la IP. Es con
            lo que se vuelve a encontrar.
          </span>
        </label>
      </div>
    </Modal>
  );
};

/**
 * Reportar un aparato que no funciona.
 *
 * El síntoma pide detalle —lo exige el servidor— y no es burocracia: «no
 * imprime» no le sirve a quien va a trabajar el soporte. El diagnóstico del
 * equipo se adjunta solo, para no tener que preguntarlo por teléfono.
 */
const ReportDialog = ({
  storeUuid,
  device,
  onClose,
  onSent,
}: {
  storeUuid: string;
  device: StoreDeviceRow | null;
  onClose: () => void;
  onSent: (message: string) => void;
}) => {
  const [symptom, setSymptom] = React.useState<string>("");
  const [make, setMake] = React.useState<string>(
    device?.deviceModel?.make ?? "",
  );
  const [model, setModel] = React.useState<string>(
    device?.deviceModel?.model ?? "",
  );
  const [busy, setBusy] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  const send = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await reportDeviceProblem({
        storeUuid,
        storeDeviceUuid: device?.uuid,
        kind: device?.kind ?? "OTHER",
        connection: device?.connection ?? "OTHER",
        make: make.trim() || undefined,
        model: model.trim() || undefined,
        identifier: device?.identifier ?? undefined,
        symptom: `${symptom.trim()}\n\n[equipo] ${JSON.stringify(diagnostics())}`,
      });
      onSent(res.message ?? "Reporte enviado.");
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "No se pudo send.");
      setBusy(false);
    }
  };

  return (
    <Modal
      title={
        device
          ? `Reportar ${device.name}`
          : "Reportar un aparato que no funciona"
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => void send()}
            disabled={busy || symptom.trim().length < 20}
            loading={busy}
            loadingText="Enviando…"
          >
            Enviar el reporte
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <p className="text-sm text-tenue">
        Esto le llega al equipo de Nicore. Si el aparato se puede soportar, lo
        agregamos y te avisamos acá mismo.
      </p>

      <div className="mt-3 space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-texto">Marca</span>
            <input
              type="text"
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="Epson, Xprinter, sin marca…"
              className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold text-texto">Modelo</span>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Lo que diga la etiqueta"
              className="h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-3 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-sm font-semibold text-texto">Qué pasa</span>
          <textarea
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            rows={4}
            placeholder="Empareja bien pero al imprimir saca hojas en blanco y después se desconecta sola."
            className="w-full resize-y rounded-campo border border-borde bg-superficie px-3 py-2.5 text-base text-texto placeholder:text-tenue-2 focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave sm:text-[13px]"
          />
          <span className="block text-[12.5px] text-tenue">
            Contá qué hiciste y qué pasó. Cuanto más concreto, antes se arregla.{" "}
            {symptom.trim().length < 20 ? (
              <b className="font-semibold text-aviso-texto">
                Faltan {20 - symptom.trim().length} caracteres.
              </b>
            ) : null}
          </span>
        </label>

        <p className="text-[12.5px] text-tenue">
          Se adjunta solo qué sistema y qué versión estás usando, y el último
          error del aparato si lo hubo.
        </p>
      </div>
    </Modal>
  );
};

export default DevicesView;
