"use client";

import React from "react";
import { Check, Laptop, Monitor, Smartphone, Tablet } from "lucide-react";

type ShellKey = "sidebar" | "launcher" | "rail";
type DeviceKey = "desktop" | "laptop" | "tablet" | "phone";

interface Proposal {
  key: ShellKey;
  name: string;
  tagline: string;
  worksFor: string;
  costs: string;
  fits: string[];
}

const PROPOSALS: Proposal[] = [
  {
    key: "sidebar",
    name: "A · Barra lateral",
    tagline: "Los once módulos siempre a la vista, agrupados.",
    worksFor:
      "Es lo que cualquier dueño reconoce de otro sistema que haya usado. Los once destinos caben con etiqueta y agrupados, sin inventar nada, y el módulo activo se ve sin buscarlo.",
    costs:
      "248 px permanentes. En una tableta de 10\" en vertical es un cuarto de la pantalla, y Vender se queda estrecho. Se pliega a 64 px, pero entonces quedan iconos sueltos.",
    fits: [
      "El dueño trabaja más en escritorio que en tableta",
      "Se entra y sale de módulos todo el día",
      "Prioridad: que nadie se pierda",
    ],
  },
  {
    key: "launcher",
    name: "B · Acción primero",
    tagline: "La pantalla entera para vender; el resto, tras un botón.",
    worksFor:
      "Parte de que el 90 % del turno se pasa en Vender. No hay navegación ocupando espacio: barra superior delgada, lanzador con los once módulos detrás de un botón, y en táctil una barra inferior de cinco que el pulgar alcanza sin estirarse.",
    costs:
      "El dueño que administra pasa por el lanzador cada vez. Los módulos que no están en la barra inferior se descubren peor: hay que saber que existen.",
    fits: [
      "La tableta en el mostrador es el dispositivo principal",
      "Vendedores que solo cobran y consultan precios",
      "Prioridad: velocidad de la venta",
    ],
  },
  {
    key: "rail",
    name: "C · Riel con panel",
    tagline: "Riel fijo con etiquetas, y las subsecciones en su propio panel.",
    worksFor:
      "Los módulos de Nicore no son planos: Inventario tiene existencias, movimientos, ajustes y traslados; Configuración tiene sucursales, cajas, usuarios e impuestos. Aquí esas subsecciones tienen sitio propio sin robarle espacio al nivel de arriba.",
    costs:
      "Son dos columnas de navegación, más armazón que las otras dos. El riel obliga a etiquetas de una sola palabra y no admite encabezados de grupo.",
    fits: [
      "Inventario y Configuración se usan a fondo",
      "Pantallas anchas la mayor parte del tiempo",
      "Prioridad: no perder el sitio dentro de un módulo",
    ],
  },
];

interface Device {
  key: DeviceKey;
  label: string;
  width: number;
  height: number;
  icon: React.ComponentType<{ size?: number }>;
}

const DEVICES: Device[] = [
  { key: "desktop", label: "Escritorio", width: 1440, height: 900, icon: Monitor },
  { key: "laptop", label: "Portátil", width: 1180, height: 800, icon: Laptop },
  { key: "tablet", label: "Tableta", width: 820, height: 1100, icon: Tablet },
  { key: "phone", label: "Teléfono", width: 390, height: 780, icon: Smartphone },
];

/**
 * Comparador de propuestas de armazón.
 *
 * Cada propuesta se carga en un `<iframe>` a un ancho de dispositivo real y no
 * en un `<div>` reescalado: las media queries miran el viewport, así que dentro
 * de un div estrecho seguiría pintándose el diseño de escritorio y la
 * comparación en tableta o teléfono sería mentira.
 *
 * El iframe se escala con `transform` para que quepa en pantalla sin cambiar el
 * viewport que ve el documento de dentro.
 */
const LayoutLab = () => {
  const [shell, setShell] = React.useState<ShellKey>("sidebar");
  const [device, setDevice] = React.useState<DeviceKey>("desktop");
  const [frameWidth, setFrameWidth] = React.useState<number>(0);

  const frameRef = React.useRef<HTMLDivElement | null>(null);

  const current = PROPOSALS.find((p) => p.key === shell) as Proposal;
  const size = DEVICES.find((d) => d.key === device) as Device;

  // El factor de escala se recalcula al cambiar de dispositivo o de tamaño de
  // ventana: el iframe se pinta a su ancho real y se encoge visualmente.
  React.useEffect((): (() => void) => {
    const measure = (): void => {
      if (frameRef.current) setFrameWidth(frameRef.current.clientWidth);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const scale =
    frameWidth > 0 ? Math.min(1, (frameWidth - 2) / size.width) : 1;

  return (
    <div className="min-h-dvh bg-fondo">
      <header className="border-b border-borde bg-superficie">
        <div className="mx-auto max-w-[1540px] px-5 py-5">
          <p className="text-xs font-semibold tracking-[0.08em] text-tenue uppercase">
            Propuestas de armazón · aplicación de tienda
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-texto">
            Elegí cómo se navega el store
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-tenue text-pretty">
            Las tres muestran la misma pantalla a propósito: lo que se compara
            es la navegación, no el contenido. Probalas en cada tamaño antes de
            decidir.
          </p>
        </div>

        {/* Pestañas de propuesta */}
        <div className="mx-auto max-w-[1540px] px-5">
          <div
            role="tablist"
            aria-label="Propuestas"
            className="-mb-px flex gap-1 overflow-x-auto"
          >
            {PROPOSALS.map((proposal) => {
              const isActive = proposal.key === shell;
              return (
                <button
                  key={proposal.key}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setShell(proposal.key)}
                  className={`flex h-12 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-violeta ${
                    isActive
                      ? "border-violeta text-violeta-texto"
                      : "border-transparent text-tenue hover:text-texto"
                  }`}
                >
                  {isActive ? <Check size={15} aria-hidden="true" /> : null}
                  {proposal.name}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1540px] px-5 py-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          {/* ── Vista previa ────────────────────────────────────────────── */}
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {DEVICES.map(({ key, label, width, icon: Icon }) => {
                const isActive = key === device;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setDevice(key)}
                    className={`flex h-10 items-center gap-2 rounded-campo border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                      isActive
                        ? "border-violeta bg-violeta-suave text-violeta-texto"
                        : "border-borde bg-superficie text-tenue hover:text-texto"
                    }`}
                  >
                    <Icon size={16} />
                    {label}
                    <span className="cifra text-xs opacity-60">{width}</span>
                  </button>
                );
              })}
            </div>

            <div
              ref={frameRef}
              className="overflow-hidden rounded-tarjeta border border-borde bg-superficie-2"
              style={{ height: size.height * scale + 2 }}
            >
              <iframe
                key={`${shell}-${device}`}
                src={`/lab/layouts/preview?shell=${shell}`}
                title={`Vista previa de ${current.name}`}
                width={size.width}
                height={size.height}
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                  border: 0,
                  display: "block",
                }}
              />
            </div>

            <p className="mt-2 text-xs text-tenue">
              Vista a {size.width}×{size.height} px, reducida al{" "}
              <span className="cifra">{Math.round(scale * 100)}%</span> para que
              quepa. Dentro es interactiva: probá el menú y los botones.
            </p>
          </div>

          {/* ── Ficha de la propuesta ───────────────────────────────────── */}
          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-tarjeta border border-borde bg-superficie p-5">
              <h2 className="text-lg font-bold tracking-tight text-texto">
                {current.name}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-tenue text-pretty">
                {current.tagline}
              </p>
            </div>

            <div className="rounded-tarjeta border border-exito/25 bg-exito/5 p-5">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-exito uppercase">
                A favor
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-texto text-pretty">
                {current.worksFor}
              </p>
            </div>

            <div className="rounded-tarjeta border border-aviso/30 bg-aviso/5 p-5">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-aviso uppercase">
                Lo que cuesta
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-texto text-pretty">
                {current.costs}
              </p>
            </div>

            <div className="rounded-tarjeta border border-borde bg-superficie p-5">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-tenue uppercase">
                Elegila si…
              </h3>
              <ul className="mt-2 space-y-2">
                {current.fits.map((fit) => (
                  <li
                    key={fit}
                    className="flex gap-2 text-sm leading-relaxed text-texto"
                  >
                    <Check
                      size={15}
                      className="mt-0.5 shrink-0 text-violeta-texto"
                      aria-hidden="true"
                    />
                    {fit}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default LayoutLab;
