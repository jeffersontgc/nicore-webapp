import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import ExpensesView from "@/components/expenses/expenses-view";

export const metadata: Metadata = { title: "Gastos · Nicore" };

const GastosPage = () => {
  return (
    <StoreTodayGate>
      <ExpensesView />
    </StoreTodayGate>
  );
};

export default GastosPage;
