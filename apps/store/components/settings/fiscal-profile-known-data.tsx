import type { StoreFiscalProfile } from "@nicore/data";
import { Lock } from "lucide-react";

import { describePmd } from "@/components/settings/fiscal-profile-view.helpers";
import Section from "@/components/ui/section";

interface FiscalProfileKnownDataProps {
  profile: StoreFiscalProfile;
}

/** Lo que ya consta y se cambia en otro lado (RUC, razón social, IVA). */
const FiscalProfileKnownData = ({ profile }: FiscalProfileKnownDataProps) => {
  const items = [
    { label: "Razón social", value: profile.legalName ?? "—" },
    { label: "RUC o cédula", value: profile.taxId ?? "—" },
    { label: "Cobra IVA", value: profile.taxEnabled ? "Sí" : "No" },
    { label: "Pago mínimo (PMD) hoy", value: describePmd(profile) },
  ];

  return (
    <Section
      title="Lo que ya consta"
      description="Se ve acá, se cambia donde se indica."
    >
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-campo border border-borde px-3.5 py-3"
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-tenue">
              <Lock size={11} aria-hidden="true" />
              {item.label}
            </dt>
            <dd className="mt-1 text-[15px] font-medium text-texto">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
};

export default FiscalProfileKnownData;
