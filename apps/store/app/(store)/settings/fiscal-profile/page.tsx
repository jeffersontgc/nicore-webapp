import type { Metadata } from "next";

import FiscalProfileView from "@/components/settings/fiscal-profile-view";

export const metadata: Metadata = { title: "Perfil fiscal · Nicore" };

const FiscalProfilePage = () => {
  return <FiscalProfileView />;
};

export default FiscalProfilePage;
