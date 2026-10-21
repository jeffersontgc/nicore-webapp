import type { Metadata } from "next";

import CashShiftDetailView from "@/components/cash/cash-shift-detail-view";

export const metadata: Metadata = { title: "Detalle de Caja · Nicore" };

interface Props {
  params: Promise<{
    uuid: string;
  }>;
}

const CashShiftDetailPage = async ({ params }: Props) => {
  const { uuid } = await params;
  return <CashShiftDetailView uuid={uuid} />;
};

export default CashShiftDetailPage;
