"use client";

import React from "react";
import Link from "next/link";
import {
  fetchStoreConfig,
  updateStoreSettings,
  type StoreConfig,
} from "@nicore/data";
import { Check, ChevronLeft, Expand, Info } from "lucide-react";

import PosPreview from "@/components/settings/pos-preview";
import { POS_TEMPLATES } from "@/components/pos/templates";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";

/**
 * Elegir la disposición del punto de venta.
 *
 * Las seis hacen lo mismo; lo que cambia es la ergonomía, y eso **no se juzga
 * leyendo una descripción**. Por eso cada tarjeta lleva su boceto y, sobre
 * todo, el botón de verla a pantalla completa: en la previsualización se puede
 * agregar al carrito, descontar, fiar y cobrar con datos de mentira, que es la
 * única forma de saber si conviene antes de ponérsela al cajero.
 *
 * El cambio es **inmediato para el mostrador**: la siguiente vez que el punto
 * de venta se abra o se recargue, ya está la nueva. No se interrumpe una venta
 * en curso.
 */
const PosTemplatesView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [config, setConfig] = React.useState<StoreConfig | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [previewId, setPreviewId] = React.useState<string | null>(null);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let alive = true;

    void fetchStoreConfig(storeUuid)
      .then((data) => {
        if (!alive) return;
        setConfig(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLoadError(
          error instanceof Error ? error.message : "No se pudo cargar.",
        );
      });

    return () => {
      alive = false;
    };
  }, [storeUuid, reloadToken]);

  const selectedId = config?.selectedTemplate ?? "default_template";

  const choose = async (id: string): Promise<void> => {
    if (id === selectedId) return;
    setBusyId(id);
    setToast(null);
    try {
      await updateStoreSettings({
        storeUuid,
        selectedTemplate: id as StoreConfig["selectedTemplate"],
      });
      const nombre = POS_TEMPLATES.find((t) => t.id === id)?.name ?? id;
      setToast(
        `Listo: el punto de venta va a abrir con «${nombre}». Si hay una caja abierta, el cambio entra al recargar.`,
      );
      setReloadToken((t) => t + 1);
    } catch (error: unknown) {
      setToast(
        error instanceof Error ? error.message : "No se pudo guardar.",
      );
    } finally {
      setBusyId(null);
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
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-texto">
            Plantillas del punto de venta
          </h1>
          <p className="text-[15px] text-tenue">
            Cómo se ve el mostrador. Las seis hacen lo mismo; cambia dónde está
            cada cosa.
          </p>
        </header>
      </div>

      {loadError ? (
        <ErrorNote message={loadError} onRetry={() => setReloadToken((t) => t + 1)} />
      ) : null}

      {toast ? (
        <p
          role="status"
          className="rounded-campo border border-exito/40 bg-exito/10 px-3.5 py-2.5 text-sm text-texto"
        >
          {toast}
        </p>
      ) : null}

      <p className="flex gap-2.5 rounded-campo bg-superficie-2 px-3.5 py-3 text-sm text-tenue">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>
          Ninguna cambia lo que se puede hacer: en las seis se busca, se
          descuenta, se pausa, se fía y se cobra igual.{" "}
          <b className="font-semibold text-texto">
            Probala a pantalla completa antes de elegir
          </b>
          : ahí se puede cargar el carrito y cobrar con datos de mentira.
        </span>
      </p>

      <ul className="grid gap-3 lg:grid-cols-2">
        {POS_TEMPLATES.map((t) => {
          const elegida = t.id === selectedId;

          return (
            <li key={t.id}>
              <article
                className={`flex h-full flex-col gap-3 rounded-tarjeta border bg-superficie p-4 transition-colors ${
                  elegida ? "border-violeta" : "border-borde"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Sketch id={t.id} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[17px] font-bold tracking-tight text-texto">
                        {t.name}
                      </h2>
                      {elegida ? (
                        <span className="flex items-center gap-1 rounded-full bg-exito/15 px-2.5 py-0.5 text-[11.5px] font-bold text-exito">
                          <Check size={12} aria-hidden="true" />
                          En uso
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[13.5px] text-tenue">
                      {t.tagline}
                    </p>
                  </div>
                </div>

                <p className="text-[13.5px] leading-relaxed text-tenue">
                  {t.detail}
                </p>

                <ul className="flex flex-wrap gap-1.5">
                  {t.traits.map((trait) => (
                    <li
                      key={trait}
                      className="rounded-full bg-superficie-2 px-2.5 py-1 text-[12px] font-medium text-tenue"
                    >
                      {trait}
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Button
                    variant="ghost"
                    onClick={() => setPreviewId(t.id)}
                  >
                    <Expand size={16} aria-hidden="true" />
                    Verla a pantalla completa
                  </Button>

                  {elegida ? null : (
                    <Button
                      loading={busyId === t.id}
                      loadingText="Guardando…"
                      onClick={() => void choose(t.id)}
                    >
                      Usar esta
                    </Button>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {previewId ? (
        <PosPreview
          initialId={previewId}
          selectedId={selectedId}
          onClose={() => setPreviewId(null)}
          onChoose={(id) => {
            void choose(id);
          }}
        />
      ) : null}
    </div>
  );
};

/**
 * El boceto de cada disposición.
 *
 * Bloques y no una captura: una captura envejece al primer cambio de la
 * pantalla y hay que mantener seis. Lo que el boceto tiene que contestar es
 * dónde va el catálogo y dónde el carrito, y para eso bastan dos rectángulos.
 */
const Sketch = ({ id }: { id: string }) => {
  const cat = "bg-violeta/25";
  const cart = "bg-violeta";
  const bar = "bg-tenue/25";

  const layout: Record<string, React.ReactNode> = {
    default_template: (
      <>
        <span className={`col-span-3 row-span-3 rounded-sm ${cat}`} />
        <span className={`col-span-2 row-span-3 rounded-sm ${cart}`} />
      </>
    ),
    template_1: (
      <>
        <span className={`col-span-3 rounded-sm ${bar}`} />
        <span className={`col-span-2 row-span-3 rounded-sm ${cart}`} />
        <span className={`col-span-3 row-span-2 rounded-sm ${cat}`} />
      </>
    ),
    template_2: (
      <>
        <span className={`col-span-2 row-span-3 rounded-sm ${bar}`} />
        <span className={`col-span-3 row-span-3 rounded-sm ${cart}`} />
      </>
    ),
    template_3: (
      <>
        <span className={`col-span-3 row-span-3 rounded-sm ${cart}`} />
        <span className={`col-span-2 row-span-3 rounded-sm ${cat}`} />
      </>
    ),
    template_4: (
      <>
        <span className={`col-span-5 row-span-2 rounded-sm ${cat}`} />
        <span className={`col-span-5 rounded-sm ${cart}`} />
      </>
    ),
    template_5: (
      <>
        <span className={`col-span-3 row-span-3 rounded-sm ${bar}`} />
        <span className={`col-span-2 row-span-3 rounded-sm ${cart}`} />
      </>
    ),
  };

  return (
    <span
      aria-hidden="true"
      className="grid h-16 w-24 shrink-0 grid-cols-5 grid-rows-3 gap-1 rounded-campo border border-borde bg-superficie-2 p-1.5"
    >
      {layout[id] ?? layout.default_template}
    </span>
  );
};

export default PosTemplatesView;
