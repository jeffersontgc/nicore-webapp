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
}

const TONE: Record<StatTone, string> = {
  neutral: "text-tenue",
  success: "text-exito",
  warning: "text-aviso",
  danger: "text-error",
};

/**
 * Una cifra con su etiqueta.
 *
 * El valor llega formateado desde fuera para que no haya dos criterios de
 * redondeo —uno aquí y otro en las tablas— sobre el mismo número.
 */
const StatCard = ({ label, value, hint, tone = "neutral", icon: Icon }: Props) => {
  return (
    <Card className="h-full px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-tenue uppercase">
          {label}
        </p>
        {Icon ? (
          <Icon
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="shrink-0 text-tenue"
          />
        ) : null}
      </div>

      <p className="mt-1.5 text-2xl font-bold tracking-tight text-texto">
        {value}
      </p>

      {hint ? (
        <p className={`mt-1 text-xs font-medium ${TONE[tone]}`}>{hint}</p>
      ) : null}
    </Card>
  );
};

export default StatCard;
