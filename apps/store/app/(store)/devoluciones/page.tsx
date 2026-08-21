import type { Metadata } from "next";

import ReturnsView from "@/components/devoluciones/returns-view";

export const metadata: Metadata = { title: "Devoluciones · Nicore" };

const ReturnsPage = () => {
  return <ReturnsView />;
};

export default ReturnsPage;
