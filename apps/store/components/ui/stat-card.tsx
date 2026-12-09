import type { LucideIcon } from "lucide-react";

import Card from "@/components/ui/card";

/** Tono del pie. Es color de estado, nunca de marca. Ver docs/brand.md § 3. */
export type StatTone = "neutral" | "success" | "warning" | "danger";

interface Props {
  label: string;
  /** Ya formateado: la tarjeta no decide si es dinero, cuenta o porcentaje. */
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: StatTone;
  icon?: LucideIcon;
  /** Celda sin marco, para dentro de `StatGrid` (la grilla pone superficie y hairlines). */
  bare?: boolean;
  /** El valor es texto (un nombre, un período), no una cifra: sin mono. */
  isText?: boolean;
}

const TONE: Record<StatTone, string> = {
  neutral: "text-tenue",
  success: "text-exito-texto",
  warning: "text-aviso-texto",
  danger: "text-error-texto",
};

/**
 * Una cifra con su etiqueta (`.kpi` del prototipo): eyebrow en mayúsculas y
 * el número grande en mono, que es lo que manda en la jerarquía.
 *
 * El valor llega formateado desde fuera para que no haya dos criterios de
 * redondeo —uno aquí y otro en las tablas— sobre el mismo número. Baja de
 * tamaño en pantallas estrechas y rompe línea antes que desbordar la tarjeta.
 */
const StatCard = ({
  label,
  value,
  hint,
  tone = "neutral",
  icon: Icon,
  bare = false,
  isText = false,
}: Props) => {
  const Wrapper = bare ? "div" : Card;
  return (
    <Wrapper
      className={`h-full min-w-0 px-4 py-3.5 sm:px-[18px] sm:py-4 ${bare ? "bg-superficie" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] leading-snug font-[660] tracking-[0.04em] text-tenue uppercase">
          {label}
        </p>
        {Icon ? (
          <Icon
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-tenue"
          />
        ) : null}
      </div>

      {/* Un valor de texto ("Diciembre 2026") es más ancho que una cifra: a
          tamaño de cifra no entra en una celda de cuatro y parte la palabra. */}
      <p className={`mt-2 leading-tight font-[660] text-texto ${
          isText
            ? "text-[17px] tracking-[-0.02em] [overflow-wrap:break-word] sm:text-[20px]"
            : "text-[19px] tracking-[-0.034em] [overflow-wrap:anywhere] font-mono tabular-nums sm:text-[27px]"
        }`}>
        {value}
      </p>

      {hint ? (
        <p className={`mt-2 text-[11.8px] font-medium ${TONE[tone]}`}>{hint}</p>
      ) : null}
    </Wrapper>
  );
};

export default StatCard;
