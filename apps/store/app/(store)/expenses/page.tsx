import type { Metadata } from "next";

import ExpensesView from "@/components/expenses/expenses-view";

export const metadata: Metadata = { title: "Gastos · Nicore" };

const GastosPage = () => {
  return <ExpensesView />;
};

export default GastosPage;
