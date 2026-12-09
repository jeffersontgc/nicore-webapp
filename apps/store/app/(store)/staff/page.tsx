import type { Metadata } from "next";

import StoreTodayGate from "@/components/layout/store-today-gate";
import StaffView from "@/components/staff/staff-view";

export const metadata: Metadata = { title: "Personal · Nicore" };

const EmployeesPage = () => {
  return (
    <StoreTodayGate>
      <StaffView />
    </StoreTodayGate>
  );
};

export default EmployeesPage;
