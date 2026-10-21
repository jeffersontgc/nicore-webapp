import type { Metadata } from "next";

import AuditView from "@/components/audit/audit-view";

export const metadata: Metadata = { title: "Auditoría · Nicore" };

const AuditPage = () => {
  return <AuditView />;
};

export default AuditPage;
