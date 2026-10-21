import type { Metadata } from "next";

import CustomersView from "@/components/customers/customers-view";

export const metadata: Metadata = { title: "Clientes · Nicore" };

const CustomersPage = () => {
  return <CustomersView />;
};

export default CustomersPage;
