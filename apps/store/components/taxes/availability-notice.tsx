import Link from "next/link";
import type { FiscalReturnAvailability } from "@nicore/data";

import TaxNotice from "@/components/taxes/tax-notice";
import { RETURN_AVAILABILITY_NOTICE } from "@/lib/fiscal-labels";

export const FISCAL_SETTINGS_HREF = "/settings/fiscal-profile";

export const SettingsLink = () => (
  <Link
    href={FISCAL_SETTINGS_HREF}
    className="font-semibold text-violeta-texto underline underline-offset-2"
  >
    Ir al perfil fiscal
  </Link>
);

interface Props {
  availability: Exclude<FiscalReturnAvailability, "AVAILABLE">;
}

/** Por qué no hay cifras: falta el régimen o es cuota fija. */
const AvailabilityNotice = ({ availability }: Props) => {
  const notice = RETURN_AVAILABILITY_NOTICE[availability];
  return (
    <TaxNotice title={notice.title}>
      {notice.description} <SettingsLink />
    </TaxNotice>
  );
};

export default AvailabilityNotice;
