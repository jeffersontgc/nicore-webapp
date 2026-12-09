import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import AccountingView from "@/components/accounting/accounting-view";

export const metadata: Metadata = { title: "Contabilidad · Nicore" };

const AccountingPage = () => {
  return (
    <StoreTodayGate>
      <AccountingView />
    </StoreTodayGate>
  );
};

export default AccountingPage;
