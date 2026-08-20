import type { Metadata } from "next";

import CustomersView from "@/components/clientes/customers-view";

export const metadata: Metadata = { title: "Clientes · Nicore" };

const ClientesPage = () => {
  return <CustomersView />;
};

export default ClientesPage;
