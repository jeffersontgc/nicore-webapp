import type { Metadata } from "next";

import StaffView from "@/components/empleados/staff-view";

export const metadata: Metadata = { title: "Personal · Nicore" };

const EmployeesPage = () => {
  return <StaffView />;
};

export default EmployeesPage;
