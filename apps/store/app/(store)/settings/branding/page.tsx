import type { Metadata } from "next";

import BrandingView from "@/components/settings/branding-view";

export const metadata: Metadata = { title: "Personalización · Nicore" };

const PersonalizacionPage = () => {
  return <BrandingView />;
};

export default PersonalizacionPage;
