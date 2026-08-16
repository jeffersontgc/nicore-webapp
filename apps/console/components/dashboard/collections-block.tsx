import Money from "@/components/ui/money";
import Section from "@/components/ui/section";
import type { CollectionsSummary } from "@/types/dashboard";

interface Props {
  collections: CollectionsSummary;
}

/**
 * Cobranza del mes.
 *
 * Muestra emitido y cobrado por separado, nunca uno solo: no tienen por qué
 * coincidir —se cobra en agosto lo emitido en julio— y con un número el dueño
 * cree que falta plata cuando lo que hay es desfase.
 */
const CollectionsBlock = ({ collections }: Props) => {
  const { charged, collected, pending, chargeCount } = collections;
  const progress: number = charged > 0 ? Math.min(collected / charged, 1) : 0;

  return (
    <Section
      title="Cobranza del mes"
      description={`${chargeCount} ${chargeCount === 1 ? "cargo emitido" : "cargos emitidos"}`}
      href="/cobranza"
    >
      <dl className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-sm text-tenue">Emitido</dt>
          <dd className="text-sm font-semibold text-texto">
            <Money amount={charged} />
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-sm text-tenue">Cobrado</dt>
          <dd className="text-sm font-semibold text-exito">
            <Money amount={collected} />
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4 border-t border-borde pt-3">
          <dt className="text-sm font-medium text-texto">Pendiente</dt>
          <dd
            className={`text-base font-bold ${pending > 0 ? "text-aviso" : "text-exito"}`}
          >
            <Money amount={pending} />
          </dd>
        </div>
      </dl>

      <div
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-superficie-2"
        role="img"
        aria-label={`Cobrado ${Math.round(progress * 100)}% de lo emitido`}
      >
        <div
          className="h-full rounded-full bg-exito transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </Section>
  );
};

export default CollectionsBlock;
