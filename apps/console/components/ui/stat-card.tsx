import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import Card from "@/components/ui/card";

/** Tono del pie. Es color de estado, nunca de marca. Ver docs/brand.md. */
export type StatTone = "neutral" | "success" | "warning" | "danger";

interface Props {
  label: string;
  /** Ya formateado: el componente no decide si es dinero o cuenta. */
  value: React.ReactNode;
  hint?: string;
  tone?: StatTone;
  icon?: LucideIcon;
  href?: string;
}

const TONE: Record<StatTone, string> = {
  neutral: "text-tenue",
  success: "text-exito",
  warning: "text-aviso",
  danger: "text-error",
};

const StatCard = ({
  label,
  value,
  hint,
  tone = "neutral",
  icon: Icon,
  href,
}: Props) => {
  const body = (
    <Card
      className={`h-full px-5 py-4 transition-colors ${
        href ? "hover:border-violeta/40" : ""
      }`}
    >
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

      <p className="mt-2 text-2xl font-bold tracking-tight text-texto">
        {value}
      </p>

      {hint ? (
        <p className={`mt-1 text-xs font-medium ${TONE[tone]}`}>{hint}</p>
      ) : null}
    </Card>
  );

  if (!href) return body;

  return (
    <Link
      href={href}
      className="block rounded-tarjeta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
    >
      {body}
    </Link>
  );
};

export default StatCard;
