import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import CustomerDetailView from "@/components/customers/customer-detail-view";

export const metadata: Metadata = { title: "Cliente · Nicore" };

interface Props {
  params: Promise<{ uuid: string }>;
}

/** En Next 16 los `params` llegan como promesa y hay que esperarlos. */
const CustomerDetailPage = async ({ params }: Props) => {
  const { uuid } = await params;

  return (
    <div className="space-y-5">
      <Link
        href="/customers"
        className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-tenue max-sm:min-h-11 transition-colors hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Clientes
      </Link>

      <CustomerDetailView uuid={uuid} />
    </div>
  );
};

export default CustomerDetailPage;
