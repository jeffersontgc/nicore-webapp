import type { Metadata } from "next";

import ModuleStub from "@/components/layout/module-stub";

export const metadata: Metadata = { title: "Mi plan · Nicore" };

const Page = () => {
  return (
    <ModuleStub
      title="Mi plan"
      description="El plan contratado, los límites que trae y los módulos habilitados."
      available={[
        "mySubscription — plan y estado",
        "myLimits — límites del plan",
        "myEnabledModules — módulos habilitados",
        "plans — planes disponibles",
      ]}
    />
  );
};

export default Page;
