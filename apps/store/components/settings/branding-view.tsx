"use client";

import React from "react";
import Link from "next/link";
import {
  resetStoreBranding,
  updateStoreBranding,
  type StoreBranding,
} from "@nicore/data";
import { ChevronLeft, Info, RotateCcw, TriangleAlert } from "lucide-react";

import { useBranding } from "@/components/layout/branding-provider";
import { useShell } from "@/components/layout/shell-provider";
import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Section from "@/components/ui/section";
import {
  BACKGROUNDS,
  FONTS,
  contrast,
  inkOn,
  looksLikeError,
  readableEnough,
} from "@/lib/branding";

/**
 * Paleta sugerida.
 *
 * No es decoración: elegir un color en una rueda de millones da resultados
 * ilegibles la mitad de las veces. Estos ocho pasan 4.5:1 con su tinta
 * calculada, así que cualquiera es una elección segura, y quien quiera otro lo
 * escribe igual.
 *
 * **No hay un rojo, y es a propósito.** Había un carmesí acá y estaba mal
 * puesto: queda a 15 grados del rojo de los errores, así que una tienda que lo
 * eligiera confiando en que era «seguro» se quedaba con los avisos de fallo
 * camuflados. El rojo sigue disponible escribiéndolo, con su aviso.
 */
const SUGERIDOS = [
  "#4a3aff",
  "#1d4ed8",
  "#0f766e",
  "#15803d",
  "#b45309",
  "#c2410c",
  "#7e22ce",
  "#334155",
];

/**
 * Personalización: los colores y la tipografía de la tienda.
 *
 * Lo que se elige acá se ve **en la aplicación entera mientras se elige**, no en
 * una maqueta: el proveedor pinta las variables CSS en vivo, así que la barra
 * lateral, la cabecera y esta misma pantalla cambian con cada toque. Una
 * maqueta chiquita miente sobre cómo se va a ver el mostrador.
 *
 * El color del texto sobre cada fondo **no se configura**: se calcula por
 * luminancia. Dejarlo elegir sería dejar construir una tienda ilegible que
 * después nadie sabe arreglar.
 */
const BrandingView = () => {
  const { context, isLoading: isShellLoading } = useShell();
  const { saved, preview, commit } = useBranding();
  const store = context?.stores[0] ?? null;
  const storeUuid = store?.uuid ?? "";

  const [draft, setDraft] = React.useState<StoreBranding | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  /**
   * El borrador arranca de lo guardado, la primera vez que llega.
   *
   * Se deriva de una clave y no se copia en un efecto: con un `setState` dentro
   * de un efecto, cada respuesta del servidor pisaría lo que el dueño lleva
   * elegido sin guardar.
   */
  const guardadoKey = saved
    ? `${saved.primaryColor}|${saved.buttonColor}|${saved.fontFamily}`
    : "";
  const [semilla, setSemilla] = React.useState<string>("");
  if (saved && semilla === "" && guardadoKey !== "") {
    setSemilla(guardadoKey);
    setDraft(saved);
  }

  /** Cambiar el borrador pinta la aplicación al instante. */
  const cambiar = (parche: Partial<StoreBranding>): void => {
    if (!draft) return;
    const siguiente = { ...draft, ...parche };
    setDraft(siguiente);
    preview(siguiente);
    setToast(null);
  };

  // Contra **lo guardado**, no contra lo que se está pintando: durante la
  // previsualización lo pintado es el propio borrador.
  const sinGuardar =
    draft !== null &&
    saved !== null &&
    (draft.primaryColor !== saved.primaryColor ||
      draft.buttonColor !== saved.buttonColor ||
      draft.fontFamily !== saved.fontFamily ||
      draft.background !== saved.background);

  const guardar = async (): Promise<void> => {
    if (!draft) return;
    setIsBusy(true);
    setError(null);
    try {
      const res = await updateStoreBranding({
        storeUuid,
        primaryColor: draft.primaryColor,
        buttonColor: draft.buttonColor,
        fontFamily: draft.fontFamily,
        background: draft.background,
      });
      setToast(res.message ?? "Guardado.");
      commit(draft);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "No se pudo guardar.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const volverANicore = async (): Promise<void> => {
    if (!draft) return;
    setIsBusy(true);
    setError(null);
    try {
      const res = await resetStoreBranding(storeUuid);
      setToast(res.message ?? "Listo.");
      const nicore = {
        ...draft,
        primaryColor: "#4a3aff",
        buttonColor: "#4a3aff",
        fontFamily: "geist",
        background: "white",
      };
      setDraft(nicore);
      commit(nicore);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : "No se pudo restablecer.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const descartar = (): void => {
    preview(null);
    setDraft(saved);
    setToast(null);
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
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-texto">
              Personalización
            </h1>
            <p className="text-[15px] text-tenue">
              Los colores y la letra de tu tienda. Se ven acá mismo mientras los
              elegís.
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={() => void volverANicore()}
            disabled={isBusy}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Volver a los de Nicore
          </Button>
        </header>
      </div>

      {error ? <ErrorNote message={error} /> : null}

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
          Lo que elijas se aplica a{" "}
          <b className="font-semibold text-texto">toda la aplicación</b>, el
          punto de venta incluido. El color del texto sobre cada fondo lo
          calculamos nosotros para que siempre se pueda leer.
        </span>
      </p>

      {draft ? (
        <>
          <Section
            title="Colores"
            description="Elegí uno de la paleta o escribí el tuyo."
          >
            <div className="grid gap-5 p-4 lg:grid-cols-2">
              <ColorField
                label="Color de la marca"
                helper="El de los acentos: la opción activa del menú, lo que está seleccionado, los enlaces y los focos."
                value={draft.primaryColor}
                onChange={(primaryColor) => cambiar({ primaryColor })}
              />
              <ColorField
                label="Color de los botones"
                helper="El de las acciones: cobrar, guardar, dar de alta. Suele ser el mismo, no tiene por qué."
                value={draft.buttonColor}
                onChange={(buttonColor) => cambiar({ buttonColor })}
              />
            </div>
          </Section>

          <Section
            title="Fondo"
            description="El fondo de la pantalla. Son cinco, no un color libre: los textos y los bordes se calculan contra él."
            flush
          >
            <ul className="grid gap-2.5 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {BACKGROUNDS.map((fondo) => {
                const elegido = draft.background === fondo.id;
                return (
                  <li key={fondo.id}>
                    <button
                      type="button"
                      aria-pressed={elegido}
                      onClick={() => cambiar({ background: fondo.id })}
                      className={`flex h-full w-full items-center gap-3 rounded-tarjeta border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                        elegido
                          ? "border-violeta bg-violeta-suave"
                          : "border-borde bg-superficie hover:border-violeta/40"
                      }`}
                    >
                      {/* La muestra enseña el fondo **con una tarjeta encima**,
                          que es lo que de verdad se ve: un cuadrito de color
                          suelto no dice si el contenido se va a leer. */}
                      <span
                        aria-hidden="true"
                        className="flex h-11 w-14 shrink-0 items-end justify-center rounded-campo border border-borde p-1"
                        style={{ background: fondo.muestra.fondo }}
                      >
                        <span
                          className="flex h-7 w-full items-center justify-center rounded-[4px] text-[10px] font-bold"
                          style={{
                            background: fondo.muestra.tarjeta,
                            color: fondo.muestra.texto,
                          }}
                        >
                          C$
                        </span>
                      </span>
                      <span className="min-w-0 space-y-0.5">
                        <span className="flex items-baseline gap-2">
                          <span className="text-[15px] font-bold text-texto">
                            {fondo.name}
                          </span>
                          {elegido ? (
                            <span className="text-[11.5px] font-bold text-violeta-texto">
                              En uso
                            </span>
                          ) : null}
                        </span>
                        <span className="block text-[12.5px] text-tenue">
                          {fondo.tagline}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section
            title="Letra"
            description="La tipografía de toda la aplicación. Las seis se leen bien en un mostrador."
            flush
          >
            <ul className="grid gap-2.5 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {FONTS.map((font) => {
                const elegida = draft.fontFamily === font.id;
                return (
                  <li key={font.id}>
                    <button
                      type="button"
                      aria-pressed={elegida}
                      onClick={() => cambiar({ fontFamily: font.id })}
                      style={{ fontFamily: `var(${font.variable})` }}
                      className={`flex h-full w-full flex-col gap-1.5 rounded-tarjeta border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                        elegida
                          ? "border-violeta bg-violeta-suave"
                          : "border-borde bg-superficie hover:border-violeta/40"
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[17px] font-bold text-texto">
                          {font.name}
                        </span>
                        {elegida ? (
                          <span className="text-[11.5px] font-bold text-violeta-texto">
                            En uso
                          </span>
                        ) : null}
                      </span>
                      <span className="text-[12.5px] text-tenue">
                        {font.tagline}
                      </span>
                      {/* La muestra lleva cifras porque es lo que más se lee en
                          esta aplicación: un total mal alineado se nota. */}
                      <span className="cifra mt-1 text-[15px] text-texto">
                        C$ 1,240.50 · SKU 0O1l · 30/08
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title="Cómo se va a ver">
            <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="rounded-tarjeta bg-primary p-5 text-on-primary">
                <p className="text-[11px] font-semibold tracking-[0.1em] uppercase opacity-80">
                  {store.name}
                </p>
                <p className="mt-1 text-xl font-bold tracking-tight">
                  Así se ve un fondo de marca
                </p>
                <p className="cifra mt-2 text-sm opacity-90">
                  Total del día · C$ 12,480.00
                </p>
              </div>

              <div className="grid gap-2">
                <button
                  type="button"
                  className="h-12 rounded-campo bg-button px-6 text-[15px] font-semibold text-on-button"
                >
                  Cobrar
                </button>
                <button
                  type="button"
                  className="h-12 rounded-campo border border-borde px-6 text-[15px] font-semibold text-texto"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </Section>

          {/* La barra de guardar **solo existe si hay algo que guardar**: va
              pegada abajo y taparía contenido, así que no se queda ahí para
              decir que no pasa nada. Aparece cuando se toca un color y se va
              cuando se guarda; eso ya cuenta lo que hay que saber. */}
          {sinGuardar ? (
            <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-tarjeta border border-borde bg-superficie p-3 shadow-lg">
              <p className="min-w-0 flex-1 text-sm text-tenue">
                Estás viendo los cambios sin guardar.
              </p>
              <Button variant="ghost" onClick={descartar} disabled={isBusy}>
                Descartar
              </Button>
              <Button
                onClick={() => void guardar()}
                loading={isBusy}
                loadingText="Guardando…"
              >
                Guardar
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <p className="px-1 py-10 text-center text-sm text-tenue">Cargando…</p>
      )}
    </div>
  );
};

/**
 * Un color: la paleta, el selector del sistema y el código escrito.
 *
 * Tres formas de lo mismo porque tres personas distintas lo hacen distinto: la
 * mayoría toca un cuadrito, quien tiene una marca escribe su código exacto, y
 * quien quiere afinar abre la rueda del sistema.
 */
const ColorField = ({
  label,
  helper,
  value,
  onChange,
}: {
  label: string;
  helper: string;
  value: string;
  onChange: (hex: string) => void;
}) => {
  const id = React.useId();
  const valido = /^#[0-9a-fA-F]{6}$/.test(value);
  const legible = valido && readableEnough(value);
  const razon = valido ? contrast(value, inkOn(value)) : 0;
  const comoError = valido && looksLikeError(value);

  return (
    <div className="space-y-2.5">
      <div className="space-y-1">
        <span className="block text-sm font-semibold text-texto">{label}</span>
        <p className="text-[12.5px] text-tenue">{helper}</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUGERIDOS.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={`Usar el color ${hex}`}
            aria-pressed={value.toLowerCase() === hex}
            onClick={() => onChange(hex)}
            style={{ background: hex }}
            className={`h-11 w-11 rounded-campo border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
              value.toLowerCase() === hex
                ? "border-texto"
                : "border-transparent hover:scale-105"
            }`}
          />
        ))}
      </div>

      <div className="flex items-center gap-2">
        {/* El selector nativo del sistema: no hay que reinventar una rueda de
            color, y la del sistema operativo la sabe usar todo el mundo. */}
        <input
          type="color"
          id={id}
          value={valido ? value : "#4a3aff"}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label}: elegir con la rueda`}
          className="h-11 w-14 cursor-pointer rounded-campo border border-borde bg-superficie-2 p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label}: código`}
          spellCheck={false}
          className="cifra h-11 w-32 rounded-campo border border-borde bg-superficie-2 px-3 text-sm text-texto uppercase focus:border-violeta focus:bg-superficie focus:outline-2 focus:outline-offset-0 focus:outline-violeta"
        />
      </div>

      {!valido ? (
        <p className="flex items-start gap-1.5 text-[12.5px] text-error">
          <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          Escribí el color en formato <b className="cifra">#rrggbb</b>, con las
          seis cifras.
        </p>
      ) : !legible ? (
        <p className="flex items-start gap-1.5 text-[12.5px] text-aviso">
          <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          Con este color el texto encima queda flojo ({razon.toFixed(1)}:1;
          hacen falta 4.5). Se puede guardar, pero se va a leer mal.
        </p>
      ) : comoError ? (
        <p className="flex items-start gap-1.5 text-[12.5px] text-aviso">
          <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          Casi el mismo rojo que usamos para decir que algo falló. Con la tienda
          de este color, un aviso de error deja de saltar a la vista. Se puede
          guardar; es tu marca.
        </p>
      ) : null}
    </div>
  );
};

export default BrandingView;
