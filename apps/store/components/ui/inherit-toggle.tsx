"use client";

type Value = boolean | null;

interface Props {
  label: string;
  /** Qué hace la opción, en una línea. */
  helper: string;
  value: Value;
  onChange: (value: Value) => void;
  /** Lo que haría la tienda, para que "Heredar" no sea una incógnita. */
  inheritedLabel: string;
  disabled?: boolean;
}

const OPTIONS: Array<{ value: Value; label: string }> = [
  { value: null, label: "Heredar" },
  { value: true, label: "Sí" },
  { value: false, label: "No" },
];

/**
 * Interruptor de tres estados para la configuración de una sucursal.
 *
 * No es un `Switch` porque **aquí hay tres respuestas, no dos**: sí, no, y
 * "heredá lo de la tienda". Un interruptor de dos posiciones obligaría a
 * inventar que apagado significa heredar, y entonces no habría forma de decir
 * "en esta sucursal, expresamente no".
 *
 * Se enseña además **qué valor heredaría**, porque si no "Heredar" es una
 * incógnita: nadie elige una opción cuyo efecto no puede ver.
 */
const InheritToggle = ({
  label,
  helper,
  value,
  onChange,
  inheritedLabel,
  disabled = false,
}: Props) => {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borde-2 py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-[640] tracking-[-0.014em] text-texto">{label}</p>
        <p className="mt-0.5 text-[13px] text-tenue">{helper}</p>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="flex shrink-0 rounded-campo border border-borde bg-superficie-3 p-0.5"
      >
        {OPTIONS.map((option) => {
          const isOn = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={isOn}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={`h-9 rounded-[7px] px-3 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violeta disabled:opacity-50 max-sm:h-11 max-sm:min-w-11 pointer-coarse:h-11 ${
                isOn
                  ? "bg-superficie text-texto shadow-sm"
                  : "text-texto-2 hover:text-texto"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {value === null ? (
        <p className="w-full text-xs text-tenue">
          Ahora mismo la tienda dice: <strong>{inheritedLabel}</strong>
        </p>
      ) : null}
    </div>
  );
};

export default InheritToggle;
